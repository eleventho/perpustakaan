import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { promosikanAntreanFIFO } from "@/server/fifo";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const { id } = await context.params;
    const reservasi = await prisma.reservasi.findUnique({
      where: { id },
      include: { buku: true },
    });

    if (!reservasi || reservasi.pengguna_id !== sesi.pengguna.id) {
      return problemResponse(404, "NOT_FOUND", "Tidak Ditemukan", "Reservasi tidak ditemukan.");
    }

    if (!["menunggu", "siap_diambil"].includes(reservasi.status)) {
      return problemResponse(409, "INVALID_STATE", "Tidak Dapat Dibatalkan", "Status reservasi sudah selesai atau dibatalkan.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.reservasi.update({
        where: { id: reservasi.id },
        data: { status: "batal", alasan_batal: "Dibatalkan oleh warga" },
      });

      if (reservasi.status === "siap_diambil" && reservasi.eksemplar_id) {
        await promosikanAntreanFIFO(tx, reservasi.buku_id, reservasi.eksemplar_id);
      }

      await catatAuditCommit(tx, {
        pengguna_id: sesi.pengguna.id,
        konteks_peran: "warga",
        aksi: "batal_reservasi",
        pesan_commit: `${sesi.pengguna.nomor_induk} membatalkan ${reservasi.kode_reservasi}`,
        tabel: "reservasi",
        entitas_id: reservasi.id,
      });
    });

    emitRealtimeEvent({ topic: "reservasi", action: "updated", pengguna_id: sesi.pengguna.id, entity_id: reservasi.id });
    if (reservasi.eksemplar_id) {
      emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: reservasi.eksemplar_id });
    }
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "all" });
    invalidateCatalogCache();

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Batal reservasi error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal membatalkan reservasi.");
  }
}
