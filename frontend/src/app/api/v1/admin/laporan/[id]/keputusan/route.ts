import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { formatKodeLaporan } from "@/lib/review-report";
import { invalidateCatalogCache } from "@/server/catalog";
import { bacaSnapshotUlasan } from "@/server/ulasan-snapshot";

const keputusanSchema = z.object({
  aksi: z.enum(["tolak", "sembunyikan", "hapus"]),
  catatan_admin: z.string().trim().max(500).optional(),
  kirim_peringatan: z.boolean().optional().default(false),
  nonaktifkan_ulasan_7_hari: z.boolean().optional().default(false),
  tindakan_pelapor: z.enum(["tidak_ada", "peringatan", "pembatasan_7_hari"]).default("tidak_ada"),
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

    const {
      aksi,
      catatan_admin,
      kirim_peringatan,
      nonaktifkan_ulasan_7_hari,
      tindakan_pelapor,
    } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const laporan = await tx.laporanUlasan.findUnique({
        where: { id },
        include: {
          pelapor: {
            select: {
              id: true,
              nama_lengkap: true,
              blokir_laporan_ulasan_hingga: true,
            },
          },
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
      if (laporan.status !== "menunggu") {
        return {
          error: problemResponse(
            409,
            "REPORT_ALREADY_PROCESSED",
            "Laporan Sudah Diproses",
            "Keputusan pada laporan ini sudah tercatat."
          ),
        };
      }
      if (aksi !== "tolak" && tindakan_pelapor !== "tidak_ada") {
        return {
          error: problemResponse(
            422,
            "REPORTER_ACTION_REQUIRES_REJECTION",
            "Tindakan Pelapor Tidak Sesuai",
            "Peringatan pelapor hanya dapat diberikan ketika laporan ditolak dan penyalahgunaan dikonfirmasi."
          ),
        };
      }
      const jumlahTindakanSebelumnya =
        tindakan_pelapor === "tidak_ada"
          ? 0
          : await tx.logAudit.count({
              where: {
                tabel: "pengguna",
                entitas_id: laporan.pelapor_id,
                aksi: { in: ["peringatan_pelapor_ulasan", "pembatasan_pelaporan_ulasan"] },
              },
            });
      if (tindakan_pelapor === "pembatasan_7_hari" && jumlahTindakanSebelumnya < 1) {
        return {
          error: problemResponse(
            409,
            "REPORTER_RESTRICTION_REQUIRES_PRIOR_WARNING",
            "Peringatan Awal Diperlukan",
            "Pembatasan pelaporan hanya dapat diberikan setelah pelapor pernah menerima peringatan penyalahgunaan yang dikonfirmasi."
          ),
        };
      }

      const kodeLaporan = formatKodeLaporan(laporan.id, laporan.created_at);
      const ulasan = laporan.ulasan;
      const snapshot = bacaSnapshotUlasan(laporan.ulasan_snapshot);
      const judulBuku = ulasan?.buku.judul ?? snapshot?.buku.judul ?? "buku yang sudah dihapus";
      const relatedLinks = ulasan
        ? ulasan.laporan.map((item) => `/admin/notifikasi/laporan/${item.id}`)
        : [`/admin/notifikasi/laporan/${laporan.id}`];

      if (!ulasan) {
        await tx.laporanUlasan.update({
          where: { id: laporan.id },
          data: {
            status: aksi === "tolak" ? "ditolak" : "selesai",
            catatan_admin: catatan_admin || "Ulasan telah dihapus sebelumnya.",
            diproses_oleh: adminUser.id,
          },
        });
      } else if (aksi === "tolak") {
        await tx.laporanUlasan.updateMany({
          where: {
            ulasan_id: ulasan.id,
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
          where: { id: ulasan.id },
          data: { disembunyikan: true },
        });
        await tx.laporanUlasan.updateMany({
          where: {
            ulasan_id: ulasan.id,
            status: "menunggu",
          },
          data: {
            status: "selesai",
            catatan_admin: catatan_admin || "Ulasan disembunyikan oleh admin.",
            diproses_oleh: adminUser.id,
          },
        });
      } else {
        await tx.laporanUlasan.updateMany({
          where: { ulasan_id: ulasan.id },
          data: { ulasan_id: null },
        });
        await tx.ulasan.delete({
          where: { id: ulasan.id },
        });
      }

      if (ulasan && aksi !== "tolak" && (kirim_peringatan || nonaktifkan_ulasan_7_hari)) {
        if (nonaktifkan_ulasan_7_hari) {
          const until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
          await tx.pengguna.update({
            where: { id: ulasan.pengguna_id },
            data: { blokir_ulasan_hingga: until },
          });
        }

        if (kirim_peringatan || nonaktifkan_ulasan_7_hari) {
          await tx.notifikasi.create({
            data: {
              pengguna_id: ulasan.pengguna_id,
              target_peran: "warga",
              judul: "Peringatan Moderasi Ulasan",
              pesan: nonaktifkan_ulasan_7_hari
                ? `Ulasan Anda pada buku "${ulasan.buku.judul}" melanggar pedoman komunitas. Akses menulis ulasan dinonaktifkan selama 7 hari.`
                : `Ulasan Anda pada buku "${ulasan.buku.judul}" telah ditinjau oleh Admin karena melanggar pedoman komunitas.`,
              tautan: `/buku/${ulasan.buku.slug}`,
            },
          });
        }
      }

      if (aksi === "tolak" && tindakan_pelapor !== "tidak_ada") {
        const dibatasiHingga =
          tindakan_pelapor === "pembatasan_7_hari"
            ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            : null;
        if (dibatasiHingga) {
          await tx.pengguna.update({
            where: { id: laporan.pelapor_id },
            data: { blokir_laporan_ulasan_hingga: dibatasiHingga },
          });
        }
        await tx.notifikasi.create({
          data: {
            pengguna_id: laporan.pelapor_id,
            target_peran: "warga",
            judul:
              tindakan_pelapor === "peringatan"
                ? "Peringatan Penggunaan Fitur Laporan"
                : "Fitur Pelaporan Dibatasi",
            pesan:
              tindakan_pelapor === "peringatan"
                ? `Admin mengonfirmasi penyalahgunaan fitur laporan pada buku "${judulBuku}". Laporan berikutnya harus disampaikan dengan itikad baik.`
                : `Karena penyalahgunaan fitur laporan yang berulang dan telah dikonfirmasi Admin, Anda tidak dapat mengirim laporan ulasan sampai ${dibatasiHingga?.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}.`,
            tautan: "/profil",
          },
        });
        await catatAuditCommit(tx, {
          pengguna_id: adminUser.id,
          konteks_peran: adminUser.is_admin_master ? "admin_master" : "admin",
          aksi:
            tindakan_pelapor === "peringatan"
              ? "peringatan_pelapor_ulasan"
              : "pembatasan_pelaporan_ulasan",
          pesan_commit:
            tindakan_pelapor === "peringatan"
              ? `Admin ${adminUser.nama_lengkap} memberi peringatan penyalahgunaan pelaporan kepada ${laporan.pelapor.nama_lengkap} (${kodeLaporan}).`
              : `Admin ${adminUser.nama_lengkap} membatasi pelaporan ${laporan.pelapor.nama_lengkap} selama 7 hari (${kodeLaporan}).`,
          tabel: "pengguna",
          entitas_id: laporan.pelapor_id,
          data_lama: {
            blokir_laporan_ulasan_hingga:
              laporan.pelapor.blokir_laporan_ulasan_hingga?.toISOString() ?? "",
            jumlah_tindakan_sebelumnya: jumlahTindakanSebelumnya,
          },
          data_baru: {
            jenis: tindakan_pelapor,
            laporan_id: laporan.id,
            ulasan_id: laporan.ulasan_id ?? "",
            alasan: catatan_admin ?? "",
            blokir_laporan_ulasan_hingga: dibatasiHingga?.toISOString() ?? "",
          },
        });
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
        pesan_commit: `Admin ${adminUser.nama_lengkap} ${aksiLabel} pada buku "${judulBuku}" (${kodeLaporan})`,
        tabel: aksi === "hapus" && ulasan ? "ulasan" : "laporan_ulasan",
        entitas_id: aksi === "hapus" && ulasan ? ulasan.id : laporan.id,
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
