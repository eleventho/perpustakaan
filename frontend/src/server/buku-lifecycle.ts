import { Prisma } from "@prisma/client";
import { prisma } from "@/server/prisma";
import { catatAuditCommit } from "@/server/audit";
import { kunciBukuSirkulasi } from "@/server/fifo";
import { invalidateCatalogCache } from "@/server/catalog";
import { emitRealtimeEvent } from "@/server/realtime";

export type ArsipBukuResult =
  | { ok: true; jumlahReservasiDibatalkan: number; penggunaIds: string[] }
  | { ok: false; reason: "not_found" | "already_archived" | "active_loan" };

export async function arsipkanBuku(
  bukuId: string,
  adminId: string,
  adminMaster: boolean,
  alasanInput?: string
): Promise<ArsipBukuResult> {
  const alasan = alasanInput?.trim() || "Judul ditarik dari koleksi aktif.";
  const result = await prisma.$transaction(
    async (tx): Promise<ArsipBukuResult> => {
      await kunciBukuSirkulasi(tx, bukuId);
      const buku = await tx.buku.findUnique({
        where: { id: bukuId },
        select: { id: true, judul: true, archived_at: true },
      });
      if (!buku) return { ok: false, reason: "not_found" };
      if (buku.archived_at) return { ok: false, reason: "already_archived" };

      const activeLoan = await tx.pinjaman.findFirst({
        where: {
          eksemplar: { buku_id: bukuId },
          status: { in: ["aktif", "terlambat"] },
        },
        select: { id: true },
      });
      if (activeLoan) return { ok: false, reason: "active_loan" };

      const reservations = await tx.reservasi.findMany({
        where: {
          buku_id: bukuId,
          status: { in: ["menunggu", "siap_diambil"] },
        },
        select: { id: true, pengguna_id: true },
      });
      const archivedAt = new Date();

      await tx.buku.update({
        where: { id: bukuId },
        data: { archived_at: archivedAt },
      });
      if (reservations.length > 0) {
        await tx.reservasi.updateMany({
          where: { id: { in: reservations.map((reservation) => reservation.id) } },
          data: { status: "batal", alasan_batal: alasan },
        });
        await tx.notifikasi.createMany({
          data: reservations.map((reservation) => ({
            pengguna_id: reservation.pengguna_id,
            target_peran: "warga",
            judul: "Reservasi Buku Dibatalkan",
            pesan: `Reservasi untuk "${buku.judul}" dibatalkan karena ${alasan} Jika judul dipulihkan, silakan ajukan kembali.`,
            tautan: "/pencarian",
          })),
        });
      }
      await tx.eksemplar.updateMany({
        where: {
          buku_id: bukuId,
          deleted_at: null,
          status: "direservasi",
        },
        data: { status: "tersedia" },
      });

      await catatAuditCommit(tx, {
        pengguna_id: adminId,
        konteks_peran: adminMaster ? "admin_master" : "admin",
        aksi: "arsip_buku",
        pesan_commit: `Mengarsipkan buku "${buku.judul}"`,
        tabel: "buku",
        entitas_id: bukuId,
        data_baru: {
          archived_at: archivedAt.toISOString(),
          alasan,
          jumlah_reservasi_dibatalkan: reservations.length,
        },
      });

      return {
        ok: true,
        jumlahReservasiDibatalkan: reservations.length,
        penggunaIds: [...new Set(reservations.map((reservation) => reservation.pengguna_id))],
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );

  if (result.ok) {
    invalidateCatalogCache();
    emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: bukuId });
    emitRealtimeEvent({ topic: "reservasi", action: "updated", entity_id: bukuId });
    for (const penggunaId of result.penggunaIds) {
      emitRealtimeEvent({
        topic: "notifikasi",
        action: "created",
        pengguna_id: penggunaId,
        target_peran: "warga",
      });
    }
  }
  return result;
}

export type PulihkanBukuResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "not_archived" };

export async function pulihkanBuku(
  bukuId: string,
  adminId: string,
  adminMaster: boolean
): Promise<PulihkanBukuResult> {
  const result = await prisma.$transaction(
    async (tx): Promise<PulihkanBukuResult> => {
      await kunciBukuSirkulasi(tx, bukuId);
      const buku = await tx.buku.findUnique({
        where: { id: bukuId },
        select: { id: true, judul: true, archived_at: true },
      });
      if (!buku) return { ok: false, reason: "not_found" };
      if (!buku.archived_at) return { ok: false, reason: "not_archived" };

      await tx.buku.update({
        where: { id: bukuId },
        data: { archived_at: null },
      });
      await catatAuditCommit(tx, {
        pengguna_id: adminId,
        konteks_peran: adminMaster ? "admin_master" : "admin",
        aksi: "pulihkan_buku",
        pesan_commit: `Memulihkan buku "${buku.judul}"`,
        tabel: "buku",
        entitas_id: bukuId,
        data_lama: { archived_at: buku.archived_at.toISOString() },
        data_baru: { archived_at: null },
      });
      return { ok: true };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );

  if (result.ok) {
    invalidateCatalogCache();
    emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: bukuId });
  }
  return result;
}

export type HapusPermanenBukuResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "not_archived" | "active_loan" | "history"; blockers?: string[] };

export async function hapusPermanenBuku(
  bukuId: string,
  adminId: string,
  adminMaster: boolean
): Promise<HapusPermanenBukuResult> {
  const result = await prisma.$transaction(
    async (tx): Promise<HapusPermanenBukuResult> => {
      await kunciBukuSirkulasi(tx, bukuId);
      const buku = await tx.buku.findUnique({
        where: { id: bukuId },
        select: { id: true, judul: true, archived_at: true },
      });
      if (!buku) return { ok: false, reason: "not_found" };
      if (!buku.archived_at) return { ok: false, reason: "not_archived" };

      const activeLoan = await tx.pinjaman.findFirst({
        where: {
          eksemplar: { buku_id: bukuId },
          status: { in: ["aktif", "terlambat"] },
        },
        select: { id: true },
      });
      if (activeLoan) return { ok: false, reason: "active_loan" };

      const copies = await tx.eksemplar.findMany({
        where: { buku_id: bukuId },
        select: { id: true },
      });
      const copyIds = copies.map((copy) => copy.id);
      const [
        reservationCount,
        loanCount,
        fineCount,
        reviewCount,
        favoriteCount,
        literacyCount,
        inventoryCount,
        auditCount,
      ] = await Promise.all([
        tx.reservasi.count({ where: { buku_id: bukuId } }),
        tx.pinjaman.count({ where: { eksemplar: { buku_id: bukuId } } }),
        tx.denda.count({ where: { pinjaman: { eksemplar: { buku_id: bukuId } } } }),
        tx.ulasan.count({ where: { buku_id: bukuId } }),
        tx.favorit.count({ where: { buku_id: bukuId } }),
        tx.pesertaLiterasi.count({ where: { buku_id: bukuId } }),
        tx.opnameDetail.count({ where: { eksemplar: { buku_id: bukuId } } }),
        tx.logAudit.count({
          where: {
            OR: [
              { tabel: "buku", entitas_id: bukuId },
              ...(copyIds.length > 0
                ? [{ tabel: "eksemplar", entitas_id: { in: copyIds } }]
                : []),
            ],
          },
        }),
      ]);
      const blockers = [
        reservationCount > 0 ? "reservasi atau riwayat reservasi" : null,
        loanCount > 0 ? "riwayat pinjaman" : null,
        fineCount > 0 ? "riwayat denda" : null,
        reviewCount > 0 ? "ulasan" : null,
        favoriteCount > 0 ? "favorit" : null,
        literacyCount > 0 ? "tautan literasi" : null,
        inventoryCount > 0 ? "riwayat stock opname" : null,
        auditCount > 0 ? "log audit" : null,
      ].filter((blocker): blocker is string => blocker !== null);
      if (blockers.length > 0) return { ok: false, reason: "history", blockers };

      await catatAuditCommit(tx, {
        pengguna_id: adminId,
        konteks_peran: adminMaster ? "admin_master" : "admin",
        aksi: "hapus_permanen_buku",
        pesan_commit: `Menghapus permanen buku "${buku.judul}" tanpa relasi atau riwayat`,
        tabel: "buku",
        entitas_id: bukuId,
      });
      await tx.eksemplar.deleteMany({ where: { buku_id: bukuId } });
      await tx.buku.delete({ where: { id: bukuId } });
      return { ok: true };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );

  if (result.ok) {
    invalidateCatalogCache();
    emitRealtimeEvent({ topic: "eksemplar", action: "deleted", entity_id: bukuId });
  }
  return result;
}
