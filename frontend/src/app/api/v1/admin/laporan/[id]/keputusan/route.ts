import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { formatKodeLaporan } from "@/lib/review-report";
import { invalidateCatalogCache } from "@/server/catalog";

const keputusanSchema = z.object({
  aksi: z.enum(["tolak", "sembunyikan", "hapus"]),
  catatan_admin: z.string().trim().max(500).optional(),
  kirim_peringatan: z.boolean().optional().default(false),
  nonaktifkan_ulasan_7_hari: z.boolean().optional().default(false),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth && auth.error) {
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }
    if (!("pengguna" in auth)) {
      return problemResponse(403, "FORBIDDEN", "Akses Ditolak", "Hanya admin yang dapat memproses laporan.");
    }
    const adminUser = auth.pengguna;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = keputusanSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Payload keputusan moderasi tidak valid."
      );
    }

    const { aksi, catatan_admin, kirim_peringatan, nonaktifkan_ulasan_7_hari } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const laporan = await tx.laporanUlasan.findUnique({
        where: { id },
        include: {
          ulasan: {
            include: {
              buku: { select: { id: true, slug: true, judul: true } },
              pengguna: { select: { id: true, nama_lengkap: true } },
              laporan: { select: { id: true } },
            },
          },
        },
      });

      if (!laporan) {
        return {
          error: problemResponse(
            404,
            "REPORT_NOT_FOUND",
            "Laporan Tidak Ditemukan",
            "Laporan ulasan tidak ditemukan atau sudah dihapus."
          ),
        };
      }

      const kodeLaporan = formatKodeLaporan(laporan.id, laporan.created_at);
      const relatedLinks = laporan.ulasan.laporan.map(
        (item) => `/admin/notifikasi/laporan/${item.id}`
      );

      if (aksi === "tolak") {
        await tx.laporanUlasan.updateMany({
          where: {
            ulasan_id: laporan.ulasan_id,
            status: "menunggu",
          },
          data: {
            status: "ditolak",
            catatan_admin: catatan_admin || "Laporan ditolak oleh admin.",
            diproses_oleh: adminUser.id,
          },
        });
      } else if (aksi === "sembunyikan") {
        await tx.ulasan.update({
          where: { id: laporan.ulasan_id },
          data: { disembunyikan: true },
        });
        await tx.laporanUlasan.updateMany({
          where: {
            ulasan_id: laporan.ulasan_id,
            status: "menunggu",
          },
          data: {
            status: "selesai",
            catatan_admin: catatan_admin || "Ulasan disembunyikan oleh admin.",
            diproses_oleh: adminUser.id,
          },
        });
      } else {
        await tx.ulasan.delete({
          where: { id: laporan.ulasan_id },
        });
      }

      if (aksi !== "tolak" && (kirim_peringatan || nonaktifkan_ulasan_7_hari)) {
        if (nonaktifkan_ulasan_7_hari) {
          const until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
          await tx.pengguna.update({
            where: { id: laporan.ulasan.pengguna_id },
            data: { blokir_ulasan_hingga: until },
          });
        }

        if (kirim_peringatan || nonaktifkan_ulasan_7_hari) {
          await tx.notifikasi.create({
            data: {
              pengguna_id: laporan.ulasan.pengguna_id,
              target_peran: "warga",
              judul: "Peringatan Moderasi Ulasan",
              pesan: nonaktifkan_ulasan_7_hari
                ? `Ulasan Anda pada buku "${laporan.ulasan.buku.judul}" melanggar pedoman komunitas. Akses menulis ulasan dinonaktifkan selama 7 hari.`
                : `Ulasan Anda pada buku "${laporan.ulasan.buku.judul}" telah ditinjau oleh Admin karena melanggar pedoman komunitas.`,
              tautan: `/buku/${laporan.ulasan.buku.slug}`,
            },
          });
        }
      }

      if (relatedLinks.length > 0) {
        await tx.notifikasi.updateMany({
          where: {
            target_peran: { in: ["admin", "admin_master"] },
            tautan: { in: relatedLinks },
            sudah_dibaca: false,
          },
          data: { sudah_dibaca: true },
        });
      }

      const aksiLabel =
        aksi === "tolak"
          ? "menolak laporan"
          : aksi === "sembunyikan"
            ? "menyembunyikan ulasan"
            : "menghapus ulasan secara permanen";

      await catatAuditCommit(tx, {
        pengguna_id: adminUser.id,
        konteks_peran: adminUser.is_admin_master ? "admin_master" : "admin",
        aksi: `moderasi_ulasan_${aksi}`,
        pesan_commit: `Admin ${adminUser.nama_lengkap} ${aksiLabel} pada buku "${laporan.ulasan.buku.judul}" (${kodeLaporan})`,
        tabel: aksi === "hapus" ? "ulasan" : "laporan_ulasan",
        entitas_id: aksi === "hapus" ? laporan.ulasan_id : laporan.id,
      });

      return {
        ok: true,
        status: aksi === "tolak" ? "ditolak" : "selesai",
      };
    });

    if ("error" in result && result.error) {
      return result.error;
    }

    if (aksi !== "tolak") invalidateCatalogCache();
    emitRealtimeEvent({
      topic: "notifikasi",
      action: "updated",
      target_peran: "all",
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("Admin laporan keputusan POST error:", err);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memproses keputusan moderasi ulasan."
    );
  }
}
