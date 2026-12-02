import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { promosikanAntreanFIFO } from "@/server/fifo";
import { catatAuditCommit } from "@/server/audit";

const batalSchema = z.object({
  status: z.enum(["batal", "ditolak"]).default("ditolak"),
  alasan: z.string().trim().min(3, "Alasan wajib diisi"),
  eksemplar_rusak: z.boolean().default(false),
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
    const parsed = batalSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Alasan wajib diisi."
      );
    }

    const reservasi = await prisma.reservasi.findUnique({
      where: { id },
      include: { buku: true },
    });

    if (!reservasi || !["menunggu", "siap_diambil"].includes(reservasi.status)) {
      return problemResponse(404, "NOT_FOUND", "Reservasi Tidak Aktif", "Reservasi tidak ditemukan atau sudah selesai.");
    }

    const { status, alasan, eksemplar_rusak } = parsed.data;

    await prisma.$transaction(async (tx) => {
      await tx.reservasi.update({
        where: { id: reservasi.id },
        data: { status, alasan_batal: alasan },
      });

      if (reservasi.status === "siap_diambil" && reservasi.eksemplar_id) {
        if (eksemplar_rusak) {
          await tx.eksemplar.update({
            where: { id: reservasi.eksemplar_id },
            data: { status: "rusak" },
          });
        } else {
          await promosikanAntreanFIFO(tx, reservasi.buku_id, reservasi.eksemplar_id);
        }
      }

      await tx.notifikasi.create({
        data: {
          pengguna_id: reservasi.pengguna_id,
          target_peran: "warga",
          judul: status === "ditolak" ? "Pengajuan Ditolak" : "Pengajuan Dibatalkan",
          pesan: `Pengajuan "${reservasi.buku.judul}" (${reservasi.kode_reservasi}) ${status}. Alasan: ${alasan}.`,
          tautan: "/profil?tab=antrean",
        },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: `reservasi_${status}`,
        pesan_commit: `Admin mengubah ${reservasi.kode_reservasi} menjadi ${status}: ${alasan}`,
        tabel: "reservasi",
        entitas_id: reservasi.id,
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Batal/tolak reservasi error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses pembatalan reservasi.");
  }
}
