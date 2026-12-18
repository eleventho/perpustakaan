import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { hitungHariTerlambatKalenderWIB } from "@/server/denda-keterlambatan";

const prosesSchema = z.object({
  keputusan: z.enum(["disetujui", "ditolak"]),
  durasi_hari_disetujui: z.number().int().min(1).max(30).optional(),
  catatan_admin: z.string().trim().optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = prosesSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Data keputusan tidak valid.");
    }

    const ajuan = await prisma.ajuanPerpanjangan.findUnique({
      where: { id },
      include: { pinjaman: { include: { eksemplar: { include: { buku: true } } } } },
    });

    if (!ajuan || ajuan.status !== "menunggu") {
      return problemResponse(404, "NOT_FOUND", "Ajuan Tidak Ditemukan", "Ajuan tidak ditemukan atau sudah diproses.");
    }

    const { keputusan, durasi_hari_disetujui, catatan_admin } = parsed.data;
    if (
      keputusan === "disetujui" &&
      (ajuan.pinjaman.status === "selesai" ||
        hitungHariTerlambatKalenderWIB(
          ajuan.pinjaman.tanggal_jatuh_tempo
        ) > 0)
    ) {
      return problemResponse(
        409,
        "INVALID_STATE",
        "Pinjaman Sudah Terlambat",
        "Pinjaman yang telah melewati tanggal jatuh tempo tidak dapat diperpanjang."
      );
    }

    const kebijakan = await prisma.kebijakanSistem.findUnique({ where: { id: "default" } });
    const maksDurasi = kebijakan?.maks_durasi_perpanjangan_hari ?? 14;
    if (keputusan === "disetujui" && durasi_hari_disetujui && durasi_hari_disetujui > maksDurasi) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", `Durasi perpanjangan maksimal ${maksDurasi} hari.`);
    }
    const finalHari = durasi_hari_disetujui ?? ajuan.durasi_hari_diminta;

    const diproses = await prisma.$transaction(async (tx) => {
      if (keputusan === "disetujui") {
        const pinjamanTerkini = await tx.pinjaman.findUnique({
          where: { id: ajuan.pinjaman_id },
          select: { status: true, tanggal_jatuh_tempo: true },
        });
        if (
          !pinjamanTerkini ||
          pinjamanTerkini.status === "selesai" ||
          hitungHariTerlambatKalenderWIB(
            pinjamanTerkini.tanggal_jatuh_tempo
          ) > 0
        ) {
          return false;
        }
      }

      await tx.ajuanPerpanjangan.update({
        where: { id: ajuan.id },
        data: {
          status: keputusan,
          durasi_hari_disetujui: keputusan === "disetujui" ? finalHari : null,
          catatan_admin: catatan_admin || null,
          diproses_oleh: auth.pengguna.id,
          diproses_pada: new Date(),
        },
      });

      if (keputusan === "disetujui") {
        const newDue = new Date(
          ajuan.pinjaman.tanggal_jatuh_tempo.getTime() + finalHari * 24 * 60 * 60 * 1000
        );
        await tx.pinjaman.update({
          where: { id: ajuan.pinjaman_id },
          data: { tanggal_jatuh_tempo: newDue },
        });
      }

      await tx.notifikasi.create({
        data: {
          pengguna_id: ajuan.pengguna_id,
          target_peran: "warga",
          judul: keputusan === "disetujui" ? "Perpanjangan Disetujui" : "Perpanjangan Ditolak",
          pesan:
            keputusan === "disetujui"
              ? `Perpanjangan "${ajuan.pinjaman.eksemplar.buku.judul}" disetujui (+${finalHari} hari).`
              : `Pengajuan perpanjangan "${ajuan.pinjaman.eksemplar.buku.judul}" ditolak.${catatan_admin ? ` Alasan: ${catatan_admin}` : ""}`,
          tautan: "/profil?tab=peminjaman",
        },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: `perpanjangan_${keputusan}`,
        pesan_commit: `Admin ${keputusan} perpanjangan ${ajuan.pinjaman.eksemplar.kode_barcode}`,
        tabel: "ajuan_perpanjangan",
        entitas_id: ajuan.id,
      });
      return true;
    }, { isolationLevel: "Serializable" });

    if (!diproses) {
      return problemResponse(
        409,
        "INVALID_STATE",
        "Pinjaman Sudah Terlambat",
        "Pinjaman yang telah melewati tanggal jatuh tempo tidak dapat diperpanjang."
      );
    }

    emitRealtimeEvent({ topic: "perpanjangan", action: "updated", pengguna_id: ajuan.pengguna_id, entity_id: ajuan.id });
    emitRealtimeEvent({ topic: "pinjaman", action: "updated", pengguna_id: ajuan.pengguna_id, entity_id: ajuan.pinjaman_id });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: ajuan.pengguna_id, target_peran: "warga" });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Proses perpanjangan error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses perpanjangan.");
  }
}
