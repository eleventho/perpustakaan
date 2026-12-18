import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";

const bulkSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  keputusan: z.enum(["disetujui", "ditolak"]),
  durasi_hari_disetujui: z.number().int().min(1).max(30).optional(),
  catatan_admin: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const parsed = bulkSchema.safeParse(await request.json());
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Data keputusan massal tidak valid.");
    }

    const rows = await prisma.ajuanPerpanjangan.findMany({
      where: { id: { in: parsed.data.ids }, status: "menunggu" },
      include: { pinjaman: true },
    });
    const kebijakan = await prisma.kebijakanSistem.findUnique({ where: { id: "default" } });
    const maksDurasi = kebijakan?.maks_durasi_perpanjangan_hari ?? 14;
    if (parsed.data.keputusan === "disetujui" && parsed.data.durasi_hari_disetujui && parsed.data.durasi_hari_disetujui > maksDurasi) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", `Durasi perpanjangan maksimal ${maksDurasi} hari.`);
    }

    let diproses = 0;
    for (const row of rows) {
      const finalHari = parsed.data.durasi_hari_disetujui ?? row.durasi_hari_diminta;
      await prisma.$transaction(async (tx) => {
        await tx.ajuanPerpanjangan.update({
          where: { id: row.id },
          data: {
            status: parsed.data.keputusan,
            durasi_hari_disetujui: parsed.data.keputusan === "disetujui" ? finalHari : null,
            catatan_admin: parsed.data.catatan_admin || null,
            diproses_oleh: auth.pengguna.id,
            diproses_pada: new Date(),
          },
        });

        if (parsed.data.keputusan === "disetujui") {
          await tx.pinjaman.update({
            where: { id: row.pinjaman_id },
            data: {
              tanggal_jatuh_tempo: new Date(
                row.pinjaman.tanggal_jatuh_tempo.getTime() + finalHari * 24 * 60 * 60 * 1000
              ),
            },
          });
        }

        await tx.notifikasi.create({
          data: {
            pengguna_id: row.pengguna_id,
            target_peran: "warga",
            judul: parsed.data.keputusan === "disetujui" ? "Perpanjangan Disetujui" : "Perpanjangan Ditolak",
            pesan:
              parsed.data.keputusan === "disetujui"
                ? `Pengajuan perpanjangan disetujui (+${finalHari} hari).`
                : `Pengajuan perpanjangan ditolak.${parsed.data.catatan_admin ? ` Alasan: ${parsed.data.catatan_admin}` : ""}`,
            tautan: "/profil?tab=peminjaman",
          },
        });

        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: `perpanjangan_massal_${parsed.data.keputusan}`,
          pesan_commit: `Admin memproses massal pengajuan perpanjangan ${row.id}`,
          tabel: "ajuan_perpanjangan",
          entitas_id: row.id,
        });
      });
      diproses += 1;
      emitRealtimeEvent({ topic: "perpanjangan", action: "updated", pengguna_id: row.pengguna_id, entity_id: row.id });
      emitRealtimeEvent({ topic: "pinjaman", action: "updated", pengguna_id: row.pengguna_id, entity_id: row.pinjaman_id });
    }

    return NextResponse.json({ ok: true, diproses });
  } catch (error) {
    console.error("Bulk perpanjangan POST error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses pengajuan perpanjangan massal.");
  }
}
