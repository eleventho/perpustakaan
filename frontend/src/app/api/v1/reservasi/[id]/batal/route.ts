import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { catatAuditCommit } from "@/server/audit";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";
import { metric } from "@vercel/functions";
import {
  prosesPengajuanKedaluwarsaMenjelangAksi,
  terbitkanKedaluwarsaBatch,
  type HasilKedaluwarsa,
} from "@/server/pengingat-pengajuan";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = performance.now();

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const { id } = await context.params;
    let kedaluwarsaDiproses: HasilKedaluwarsa[] = [];
    const hasil = await prisma.$transaction(async (tx) => {
      const awal = await tx.reservasi.findUnique({ where: { id } });
      if (!awal || awal.pengguna_id !== sesi.pengguna.id) {
        return { error: { status: 404, code: "NOT_FOUND", title: "Tidak Ditemukan", detail: "Reservasi tidak ditemukan." } };
      }

      kedaluwarsaDiproses = await prosesPengajuanKedaluwarsaMenjelangAksi(
        tx,
        { pengguna_id: sesi.pengguna.id, buku_id: awal.buku_id }
      );

      await kunciBukuSirkulasi(tx, awal.buku_id);
      const reservasi = await tx.reservasi.findUnique({
        where: { id },
        include: { buku: true },
      });
      if (!reservasi || reservasi.pengguna_id !== sesi.pengguna.id) {
        return { error: { status: 404, code: "NOT_FOUND", title: "Tidak Ditemukan", detail: "Reservasi tidak ditemukan." } };
      }
      if (!["menunggu", "siap_diambil"].includes(reservasi.status)) {
        return { error: { status: 409, code: "INVALID_STATE", title: "Tidak Dapat Dibatalkan", detail: "Status reservasi sudah selesai atau dibatalkan." } };
      }

      await tx.reservasi.update({
        where: { id: reservasi.id },
        data: { status: "batal", alasan_batal: "Dibatalkan oleh warga" },
      });

      let promoted = null;
      if (reservasi.status === "siap_diambil" && reservasi.eksemplar_id) {
        promoted = await promosikanAntreanFIFO(tx, reservasi.buku_id, reservasi.eksemplar_id);
      }

      await catatAuditCommit(tx, {
        pengguna_id: sesi.pengguna.id,
        konteks_peran: "warga",
        aksi: "batal_reservasi",
        pesan_commit: `${sesi.pengguna.nomor_induk} membatalkan ${reservasi.kode_reservasi}`,
        tabel: "reservasi",
        entitas_id: reservasi.id,
      });
      return { reservasi, promoted };
    }, { isolationLevel: "Serializable", timeout: 15_000 });

    terbitkanKedaluwarsaBatch(kedaluwarsaDiproses);

    if ("error" in hasil && hasil.error) {
      return problemResponse(hasil.error.status, hasil.error.code, hasil.error.title, hasil.error.detail);
    }

    metric("sirkulasi.reservasi.dibatalkan", 1, { outcome: "success" });
    if (hasil.promoted) {
      emitPromosiAntrean(hasil.promoted.pengguna_id, hasil.promoted.id, hasil.promoted.eksemplar_id);
    }

    emitRealtimeEvent({ topic: "reservasi", action: "updated", pengguna_id: sesi.pengguna.id, entity_id: hasil.reservasi.id });
    if (hasil.reservasi.eksemplar_id) {
      emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: hasil.reservasi.eksemplar_id });
    }
    emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: sesi.pengguna.id, target_peran: "warga" });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "admin" });
    invalidateCatalogCache();

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (isTransactionConflict(err)) {
      metric("sirkulasi.reservasi.dibatalkan", 1, { outcome: "conflict" });
      return problemResponse(409, "CONCURRENT_REQUEST", "Reservasi Berubah", "Status reservasi berubah. Muat ulang halaman dan coba kembali.");
    }
    metric("sirkulasi.reservasi.dibatalkan", 1, { outcome: "error" });
    console.error("Batal reservasi error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal membatalkan reservasi.");
  } finally {
    metric("sirkulasi.reservasi.pembatalan.duration_ms", performance.now() - startedAt);
  }
}
