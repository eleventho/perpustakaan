import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { catatAuditCommit } from "@/server/audit";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";
import {
  prosesPengajuanKedaluwarsaMenjelangAksi,
  terbitkanKedaluwarsaBatch,
  type HasilKedaluwarsa,
} from "@/server/pengingat-pengajuan";
import { metric } from "@vercel/functions";

const batalSchema = z.object({
  status: z.enum(["batal", "ditolak"]).default("ditolak"),
  alasan: z.string().trim().min(3, "Alasan wajib diisi"),
  eksemplar_rusak: z.boolean().default(false),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = performance.now();
  let outcome = "error";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      outcome = "unauthorized";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = batalSchema.safeParse(body);
    if (!parsed.success) {
      outcome = "invalid_input";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Alasan wajib diisi."
      );
    }

    const { status, alasan, eksemplar_rusak } = parsed.data;

    let kedaluwarsaDiproses: HasilKedaluwarsa[] = [];
    const hasil = await prisma.$transaction(async (tx) => {
      const awal = await tx.reservasi.findUnique({ where: { id } });
      if (!awal) {
        return { error: { status: 404, code: "NOT_FOUND", title: "Reservasi Tidak Aktif", detail: "Reservasi tidak ditemukan atau sudah selesai." } };
      }

      kedaluwarsaDiproses = await prosesPengajuanKedaluwarsaMenjelangAksi(
        tx,
        { pengguna_id: awal.pengguna_id, buku_id: awal.buku_id }
      );

      await kunciBukuSirkulasi(tx, awal.buku_id);
      const reservasi = await tx.reservasi.findUnique({
        where: { id },
        include: { buku: true },
      });
      if (!reservasi || !["menunggu", "siap_diambil"].includes(reservasi.status)) {
        return { error: { status: 404, code: "NOT_FOUND", title: "Reservasi Tidak Aktif", detail: "Reservasi tidak ditemukan atau sudah selesai." } };
      }

      await tx.reservasi.update({
        where: { id: reservasi.id },
        data: { status, alasan_batal: alasan },
      });

      let promoted = null;
      if (reservasi.status === "siap_diambil" && reservasi.eksemplar_id) {
        if (eksemplar_rusak) {
          await tx.eksemplar.update({
            where: { id: reservasi.eksemplar_id },
            data: { status: "rusak" },
          });
        } else {
          promoted = await promosikanAntreanFIFO(tx, reservasi.buku_id, reservasi.eksemplar_id);
        }
      }

      await tx.notifikasi.create({
        data: {
          pengguna_id: reservasi.pengguna_id,
          target_peran: "warga",
          judul:
            reservasi.jenis === "antre"
              ? status === "ditolak" ? "Antrean Ditolak" : "Antrean Dibatalkan"
              : status === "ditolak" ? "Pengajuan Ditolak" : "Pengajuan Dibatalkan",
          pesan: `${reservasi.jenis === "antre" ? "Antrean" : "Pengajuan"} "${reservasi.buku.judul}" (${reservasi.kode_reservasi}) ${status}. Alasan: ${alasan}.`,
          tautan:
            reservasi.jenis === "antre"
              ? "/profil?tab=antrean"
              : "/profil?tab=peminjaman&subtab=pengajuan",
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
      return { reservasi, promoted };
    }, { isolationLevel: "Serializable" });

    terbitkanKedaluwarsaBatch(kedaluwarsaDiproses);

    if ("error" in hasil && hasil.error) {
      outcome = hasil.error.status === 404 ? "not_found" : "rejected";
      return problemResponse(hasil.error.status, hasil.error.code, hasil.error.title, hasil.error.detail);
    }

    if (hasil.promoted) {
      emitPromosiAntrean(hasil.promoted.pengguna_id, hasil.promoted.id, hasil.promoted.eksemplar_id);
    }
    emitRealtimeEvent({ topic: "reservasi", action: "updated", pengguna_id: hasil.reservasi.pengguna_id, entity_id: hasil.reservasi.id });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: hasil.reservasi.pengguna_id, target_peran: "warga" });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "admin" });
    if (hasil.reservasi.eksemplar_id) {
      emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: hasil.reservasi.eksemplar_id });
    }
    invalidateCatalogCache();

    outcome = "success";
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (isTransactionConflict(err)) {
      outcome = "conflict";
      return problemResponse(409, "CONCURRENT_REQUEST", "Reservasi Berubah", "Status reservasi berubah. Muat ulang halaman dan coba kembali.");
    }
    outcome = "error";
    console.error("Batal/tolak reservasi error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses pembatalan reservasi.");
  } finally {
    metric("admin.reservasi.rejection", 1, { outcome });
    metric("admin.reservasi.rejection.duration_ms", performance.now() - startedAt, { outcome });
  }
}
