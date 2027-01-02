import bcrypt from "bcryptjs";
import crypto from "crypto";
import { StatusEksemplar } from "@prisma/client";
import { metric } from "@vercel/functions";
import { prisma } from "@/server/prisma";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";
import {
  KONDISI_ITEM_LABEL,
  isBilikInventoryBarcode,
  isLikelyIsbn,
  normalizeOpnameStatus,
} from "@/lib/opname-validation";
import {
  hitungPeminjamanAktif,
  hitungRingkasanDetail,
  mapTemuanToHasil,
} from "@/server/opname/repository";
import {
  cariSesiOpnameBelumTuntas,
  kunciTransaksiOpname,
} from "@/server/opname/lock";
import type { OpnameKondisiScan, OpnameLastScan, OpnamePrasyaratResult } from "@/types/opname";

export interface OpnameAdminActor {
  id: string;
  nama_lengkap: string;
  is_admin_master: boolean;
}

export interface OpnameServiceError {
  status: number;
  code: string;
  title: string;
  detail: string;
  data?: {
    kode_barcode: string;
    kondisi_sebelumnya: OpnameKondisiScan;
    kondisi_baru: OpnameKondisiScan;
  };
}

export type OpnameServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: OpnameServiceError };

function konteksPeran(actor: OpnameAdminActor) {
  return actor.is_admin_master ? "admin_master" : "admin";
}

class OpnameVerificationConflictError extends Error {}

function catatPenolakanKodeAkses(
  aksi: "selesai" | "konfirmasi" | "batal",
  kodeAlasan: string,
  mulai: number
) {
  metric("opname.kode_akses.ditolak", 1, {
    aksi,
    alasan: kodeAlasan,
  });
  metric("opname.kode_akses.ditolak_durasi_ms", performance.now() - mulai, {
    aksi,
  });
}

function generateKodeSesi(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `OPN-${year}-${suffix}`;
}

export async function cekPrasyaratOpname(): Promise<OpnamePrasyaratResult> {
  const jumlah = await hitungPeminjamanAktif(prisma);
  return {
    dapat_dimulai: jumlah === 0,
    jumlah_peminjaman_aktif: jumlah,
  };
}

export async function buatSesiOpname(
  input: { judul: string; kode_akses: string },
  actor: OpnameAdminActor
): Promise<
  OpnameServiceResult<{
    id: string;
    kode_sesi: string;
    judul: string;
    jumlah_pengajuan_dibatalkan: number;
    jumlah_antrean_dibatalkan: number;
    warga_terdampak: string[];
  }>
> {
  const mulai = performance.now();
  const kode_akses_hash = await bcrypt.hash(input.kode_akses, 10);

  const txResult = await prisma.$transaction(
    async (tx) => {
      await kunciTransaksiOpname(tx);

      const jumlahPeminjamanAktif = await hitungPeminjamanAktif(tx);
      if (jumlahPeminjamanAktif > 0) {
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "PINJAMAN_AKTIF_MENGHALANGI_OPNAME",
            title: "Stock Opname Belum Dapat Dimulai",
            detail: `Masih terdapat ${jumlahPeminjamanAktif} peminjaman aktif yang belum diselesaikan. Silakan selesaikan seluruh proses pengembalian dan verifikasi kondisi buku terlebih dahulu.`,
          },
        };
      }

      const existingActive = await cariSesiOpnameBelumTuntas(tx);
      if (existingActive) {
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "SESI_OPNAME_MASIH_BERLANGSUNG",
            title: "Sesi Stock Opname Masih Berlangsung",
            detail: `Sesi "${existingActive.judul}" (${existingActive.kode_sesi}) belum dituntaskan. Konfirmasi atau batalkan sesi tersebut sebelum membuat sesi baru.`,
          },
        };
      }

      const reservasiAktif = await tx.reservasi.findMany({
        where: { status: { in: ["menunggu", "siap_diambil"] } },
        select: {
          id: true,
          kode_reservasi: true,
          pengguna_id: true,
          buku_id: true,
          eksemplar_id: true,
          jenis: true,
          status: true,
          pengguna: {
            select: {
              nama_lengkap: true,
              nomor_induk: true,
              deleted_at: true,
            },
          },
          buku: { select: { judul: true } },
        },
      });

      const alasanPembatalan = `Dibatalkan karena sesi stock opname "${input.judul}" dimulai. Anda dapat mengajukan peminjaman atau masuk antrean kembali setelah sesi selesai.`;
      const wargaTerdampak = Array.from(
        new Set(
          reservasiAktif
            .filter((reservasi) => !reservasi.pengguna.deleted_at)
            .map((reservasi) => reservasi.pengguna_id)
        )
      );
      const jumlahPengajuanDibatalkan = reservasiAktif.filter(
        (reservasi) => reservasi.jenis === "pengajuan"
      ).length;
      const jumlahAntreanDibatalkan = reservasiAktif.filter(
        (reservasi) => reservasi.jenis === "antre"
      ).length;

      if (reservasiAktif.length > 0) {
        await tx.reservasi.updateMany({
          where: {
            id: { in: reservasiAktif.map((reservasi) => reservasi.id) },
            status: { in: ["menunggu", "siap_diambil"] },
          },
          data: {
            status: "batal",
            alasan_batal: alasanPembatalan,
          },
        });

        const eksemplarDireservasi = reservasiAktif.flatMap((reservasi) =>
          reservasi.eksemplar_id ? [reservasi.eksemplar_id] : []
        );
        if (eksemplarDireservasi.length > 0) {
          await tx.eksemplar.updateMany({
            where: {
              id: { in: eksemplarDireservasi },
              status: "direservasi",
            },
            data: { status: "tersedia" },
          });
        }

        await tx.notifikasi.createMany({
          data: reservasiAktif
            .filter((reservasi) => !reservasi.pengguna.deleted_at)
            .map((reservasi) => ({
              pengguna_id: reservasi.pengguna_id,
              target_peran: "warga" as const,
              judul:
                reservasi.jenis === "antre"
                  ? "Antrean Buku Dibatalkan"
                  : "Pengajuan Peminjaman Dibatalkan",
              pesan: `${reservasi.jenis === "antre" ? "Antrean" : "Pengajuan peminjaman"} buku "${reservasi.buku.judul}" (${reservasi.kode_reservasi}) dibatalkan karena sesi stock opname "${input.judul}" dimulai. Anda dapat mengajukan kembali setelah sesi selesai.`,
              tautan:
                reservasi.jenis === "antre"
                  ? "/profil?tab=antrean"
                  : "/profil?tab=peminjaman&subtab=pengajuan",
            })),
        });

        for (const reservasi of reservasiAktif) {
          await catatAuditCommit(tx, {
            pengguna_id: actor.id,
            konteks_peran: konteksPeran(actor),
            aksi: "opname_pembatalan_reservasi",
            pesan_commit: `[${reservasi.kode_reservasi}] ${alasanPembatalan}`,
            tabel: "reservasi",
            entitas_id: reservasi.id,
            data_lama: { status: reservasi.status },
            data_baru: {
              status: "batal",
              alasan_batal: alasanPembatalan,
            },
          });
        }
      }

      const semuaEksemplar = await tx.eksemplar.findMany({
        where: { deleted_at: null },
        include: {
          buku: {
            select: { id: true, judul: true, penulis: true, cover_url: true },
          },
        },
        orderBy: { kode_barcode: "asc" },
      });

      const now = new Date();
      const sesi = await tx.opnameSesi.create({
        data: {
          kode_sesi: generateKodeSesi(),
          judul: input.judul,
          cakupan: "semua",
          kode_akses_hash,
          status: "berlangsung",
          petugas_id: actor.id,
          dimulai_pada: now,
        },
      });

      if (semuaEksemplar.length > 0) {
        await tx.opnameDetail.createMany({
          data: semuaEksemplar.map((e) => ({
            sesi_id: sesi.id,
            eksemplar_id: e.id,
            kode_barcode_snapshot: e.kode_barcode,
            buku_id_snapshot: e.buku.id,
            judul_buku_snapshot: e.buku.judul,
            penulis_buku_snapshot: e.buku.penulis,
            cover_url_snapshot: e.buku.cover_url ?? "",
            lokasi_rak_snapshot: e.lokasi_rak,
            status_sistem_awal: e.status,
            sudah_dipindai: false,
          })),
        });
      }

      await catatAuditCommit(tx, {
        pengguna_id: actor.id,
        konteks_peran: konteksPeran(actor),
        aksi: "opname_mulai",
        pesan_commit: `Memulai sesi stock opname "${sesi.judul}" (${sesi.kode_sesi}) dengan ${semuaEksemplar.length} eksemplar snapshot`,
        tabel: "opname_sesi",
        entitas_id: sesi.id,
        data_baru: {
          kode_sesi: sesi.kode_sesi,
          judul: sesi.judul,
          total_snapshot: semuaEksemplar.length,
        },
      });

      return {
        ok: true as const,
        data: {
          id: sesi.id,
          kode_sesi: sesi.kode_sesi,
          judul: sesi.judul,
          jumlah_pengajuan_dibatalkan: jumlahPengajuanDibatalkan,
          jumlah_antrean_dibatalkan: jumlahAntreanDibatalkan,
          warga_terdampak: wargaTerdampak,
        },
      };
    },
    { isolationLevel: "Serializable" }
  );

  metric("opname.sesi.dibuat", 1, {
    hasil: txResult.ok ? "berhasil" : "ditolak",
  });
  metric("opname.sesi.dibuat_durasi_ms", performance.now() - mulai);

  if (txResult.ok) {
    for (const pengguna_id of txResult.data.warga_terdampak) {
      emitRealtimeEvent({
        topic: "reservasi",
        action: "updated",
        pengguna_id,
      });
      emitRealtimeEvent({
        topic: "notifikasi",
        action: "created",
        pengguna_id,
        target_peran: "warga",
      });
    }
    if (
      txResult.data.jumlah_pengajuan_dibatalkan > 0 ||
      txResult.data.jumlah_antrean_dibatalkan > 0
    ) {
      invalidateCatalogCache();
      emitRealtimeEvent({
        topic: "eksemplar",
        action: "updated",
        target_peran: "all",
      });
    }
    emitRealtimeEvent({
      topic: "opname",
      action: "created",
      target_peran: "admin",
      entity_id: txResult.data.id,
    });
  }

  return txResult;
}

export async function verifikasiKodeAksesSesi(
  sesiId: string,
  kodeAkses: string
): Promise<OpnameServiceResult<{ valid: true; status: string }>> {
  const sesi = await prisma.opnameSesi.findUnique({
    where: { id: sesiId },
    select: { id: true, status: true, kode_akses_hash: true },
  });

  if (!sesi) {
    return {
      ok: false,
      error: {
        status: 404,
        code: "SESI_OPNAME_TIDAK_DITEMUKAN",
        title: "Sesi Tidak Ditemukan",
        detail: "Sesi stock opname tidak ditemukan.",
      },
    };
  }

  if (!sesi.kode_akses_hash) {
    return { ok: true, data: { valid: true, status: sesi.status } };
  }

  const match = await bcrypt.compare(kodeAkses, sesi.kode_akses_hash);
  if (!match) {
    return {
      ok: false,
      error: {
        status: 403,
        code: "KODE_AKSES_TIDAK_VALID",
        title: "Kode Akses Salah",
        detail: "Kode akses sesi stock opname tidak sesuai.",
      },
    };
  }

  return { ok: true, data: { valid: true, status: sesi.status } };
}

export async function pindaiEksemplarOpname(
  input: {
    sesi_id: string;
    kode_barcode: string;
    kondisi: OpnameKondisiScan;
    konfirmasi_perubahan?: boolean;
    kondisi_sebelumnya?: OpnameKondisiScan;
  },
  actor: OpnameAdminActor
): Promise<OpnameServiceResult<OpnameLastScan>> {
  const mulai = performance.now();
  const kodeBarcode = input.kode_barcode;

  if (isLikelyIsbn(kodeBarcode) || !isBilikInventoryBarcode(kodeBarcode)) {
    return {
      ok: false,
      error: {
        status: 422,
        code: "FORMAT_BARCODE_TIDAK_VALID",
        title: "QR Tidak Dikenali",
        detail:
          "Kode yang dipindai bukan QR Code eksemplar BILIK. Pastikan kamu memindai QR Code inventaris eksemplar, bukan ISBN buku.",
      },
    };
  }

  const sesiCheck = await prisma.opnameSesi.findUnique({
    where: { id: input.sesi_id },
    select: { id: true, status: true, kode_sesi: true },
  });

  if (!sesiCheck) {
    return {
      ok: false,
      error: {
        status: 404,
        code: "SESI_OPNAME_TIDAK_DITEMUKAN",
        title: "Sesi Tidak Ditemukan",
        detail: "Sesi stock opname tidak ditemukan.",
      },
    };
  }

  if (normalizeOpnameStatus(sesiCheck.status) !== "berlangsung") {
    return {
      ok: false,
      error: {
        status: 409,
        code: "SESI_OPNAME_TIDAK_BERLANGSUNG",
        title: "Sesi Tidak Aktif",
        detail: "Sesi stock opname ini sudah tidak menerima pemindaian baru.",
      },
    };
  }

  const txResult = await prisma.$transaction(async (tx) => {
    const sesiDalamTransaksi = await tx.opnameSesi.findUnique({
      where: { id: input.sesi_id },
      select: { status: true },
    });
    if (
      !sesiDalamTransaksi ||
      !["berlangsung", "berjalan"].includes(sesiDalamTransaksi.status)
    ) {
      return {
        ok: false as const,
        error: {
          status: 409,
          code: "SESI_OPNAME_TIDAK_BERLANGSUNG",
          title: "Sesi Tidak Aktif",
          detail: "Sesi stock opname ini sudah tidak menerima pemindaian baru.",
        },
      };
    }

    const detail = await tx.opnameDetail.findFirst({
      where: {
        sesi_id: input.sesi_id,
        OR: [
          { kode_barcode_snapshot: { equals: kodeBarcode } },
          { eksemplar: { kode_barcode: { equals: kodeBarcode } } },
        ],
      },
      include: {
        dipindai_oleh: { select: { nama_lengkap: true } },
        eksemplar: {
          select: {
            kode_barcode: true,
            buku: { select: { judul: true, penulis: true, cover_url: true } },
          },
        },
      },
    });

    if (!detail) {
      return {
        ok: false as const,
        error: {
          status: 404,
          code: "EKSEMPLAR_TIDAK_ADA_DI_SNAPSHOT",
          title: "QR Tidak Dikenali",
          detail:
            "Kode yang dipindai bukan QR Code eksemplar BILIK yang termasuk dalam sesi ini. Pastikan kamu memindai QR Code inventaris eksemplar, bukan ISBN buku.",
        },
      };
    }

    if (detail.sudah_dipindai) {
      const kodeBarcodeFinal =
        detail.kode_barcode_snapshot || detail.eksemplar.kode_barcode;
      const kondisiLama = detail.status_fisik_temuan;
      const kondisiLamaValid =
        kondisiLama === "tersedia" || kondisiLama === "rusak";

      if (!input.konfirmasi_perubahan) {
        if (
          kondisiLamaValid &&
          kondisiLama !== input.kondisi
        ) {
          return {
            ok: false as const,
            error: {
              status: 409,
              code: "KONDISI_TEMUAN_BERBEDA",
              title: "Konfirmasi Perubahan Kondisi",
              detail: `QR Code ${kodeBarcodeFinal} sudah terverifikasi ${kondisiLama}. Konfirmasi untuk mengubahnya menjadi ${input.kondisi}.`,
              data: {
                kode_barcode: kodeBarcodeFinal,
                kondisi_sebelumnya: kondisiLama,
                kondisi_baru: input.kondisi,
              },
            },
          };
        }

        const oleh = detail.dipindai_oleh?.nama_lengkap ?? "Admin lain";
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "EKSEMPLAR_SUDAH_DIVERIFIKASI",
            title: "Eksemplar Sudah Terverifikasi",
            detail: `QR Code ${kodeBarcodeFinal} sudah diverifikasi oleh ${oleh}.`,
          },
        };
      }

      if (!kondisiLamaValid) {
        const oleh = detail.dipindai_oleh?.nama_lengkap ?? "Admin lain";
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "EKSEMPLAR_SUDAH_DIVERIFIKASI",
            title: "Eksemplar Sudah Terverifikasi",
            detail: `QR Code ${kodeBarcodeFinal} sudah diverifikasi oleh ${oleh}.`,
          },
        };
      }

      if (input.kondisi_sebelumnya !== kondisiLama) {
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "HASIL_VERIFIKASI_BERUBAH",
            title: "Hasil Verifikasi Berubah",
            detail:
              "Kondisi eksemplar telah diubah Admin lain. Muat ulang sesi sebelum mengoreksi kembali.",
          },
        };
      }

      if (kondisiLama === input.kondisi) {
        const oleh = detail.dipindai_oleh?.nama_lengkap ?? "Admin lain";
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "EKSEMPLAR_SUDAH_DIVERIFIKASI",
            title: "Eksemplar Sudah Terverifikasi",
            detail: `QR Code ${kodeBarcodeFinal} sudah diverifikasi oleh ${oleh}.`,
          },
        };
      }

      const now = new Date();
      const updated = await tx.opnameDetail.updateMany({
        where: {
          id: detail.id,
          sudah_dipindai: true,
          status_fisik_temuan: input.kondisi_sebelumnya,
        },
        data: {
          status_fisik_temuan: input.kondisi,
          dipindai_oleh_id: actor.id,
          dipindai_pada: now,
        },
      });

      if (updated.count === 0) {
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "HASIL_VERIFIKASI_BERUBAH",
            title: "Hasil Verifikasi Berubah",
            detail:
              "Kondisi eksemplar telah diubah Admin lain. Muat ulang sesi sebelum mengoreksi kembali.",
          },
        };
      }

      const totalTerverifikasi = await tx.opnameDetail.count({
        where: { sesi_id: input.sesi_id, sudah_dipindai: true },
      });

      await catatAuditCommit(tx, {
        pengguna_id: actor.id,
        konteks_peran: konteksPeran(actor),
        aksi: "opname_koreksi_temuan",
        pesan_commit: `[${sesiCheck.kode_sesi}] Mengubah temuan ${kodeBarcodeFinal} dari ${KONDISI_ITEM_LABEL[kondisiLama]} menjadi ${KONDISI_ITEM_LABEL[input.kondisi]}`,
        tabel: "opname_detail",
        entitas_id: detail.id,
        data_lama: {
          kode_barcode: kodeBarcodeFinal,
          kondisi: kondisiLama,
          admin_id: detail.dipindai_oleh_id,
          dipindai_pada: detail.dipindai_pada?.toISOString() ?? null,
        },
        data_baru: {
          kode_barcode: kodeBarcodeFinal,
          kondisi: input.kondisi,
          admin_id: actor.id,
          admin: actor.nama_lengkap,
          dipindai_pada: now.toISOString(),
        },
      });

      return {
        ok: true as const,
        data: {
          id: detail.id,
          kode_barcode: kodeBarcodeFinal,
          judul_buku:
            detail.judul_buku_snapshot || detail.eksemplar.buku.judul,
          penulis_buku:
            detail.penulis_buku_snapshot || detail.eksemplar.buku.penulis,
          cover_url:
            detail.cover_url_snapshot || detail.eksemplar.buku.cover_url,
          kondisi: input.kondisi,
          admin_nama: actor.nama_lengkap,
          dipindai_pada: now.toISOString(),
          total_terverifikasi: totalTerverifikasi,
        },
      };
    }

    const now = new Date();
    const updated = await tx.opnameDetail.updateMany({
      where: {
        id: detail.id,
        sudah_dipindai: false,
      },
      data: {
        sudah_dipindai: true,
        status_fisik_temuan: input.kondisi,
        dipindai_oleh_id: actor.id,
        dipindai_pada: now,
      },
    });

    if (updated.count === 0) {
      return {
        ok: false as const,
        error: {
          status: 409,
          code: "EKSEMPLAR_SUDAH_DIVERIFIKASI",
          title: "Eksemplar Sudah Terverifikasi",
          detail: `QR Code ${detail.kode_barcode_snapshot || detail.eksemplar.kode_barcode} baru saja diverifikasi oleh Admin lain.`,
        },
      };
    }

    const kodeBarcodeFinal = detail.kode_barcode_snapshot || detail.eksemplar.kode_barcode;
    const judulFinal = detail.judul_buku_snapshot || detail.eksemplar.buku.judul;
    const totalTerverifikasi = await tx.opnameDetail.count({
      where: { sesi_id: input.sesi_id, sudah_dipindai: true },
    });

    await catatAuditCommit(tx, {
      pengguna_id: actor.id,
      konteks_peran: konteksPeran(actor),
      aksi: "opname_pindai",
      pesan_commit: `[${sesiCheck.kode_sesi}] Verifikasi ${kodeBarcodeFinal} sebagai ${input.kondisi}`,
      tabel: "opname_detail",
      entitas_id: detail.id,
      data_baru: {
        kode_barcode: kodeBarcodeFinal,
        kondisi: input.kondisi,
        admin: actor.nama_lengkap,
      },
    });

    return {
      ok: true as const,
      data: {
        id: detail.id,
        kode_barcode: kodeBarcodeFinal,
        judul_buku: judulFinal,
        penulis_buku:
          detail.penulis_buku_snapshot || detail.eksemplar.buku.penulis,
        cover_url:
          detail.cover_url_snapshot || detail.eksemplar.buku.cover_url,
        kondisi: input.kondisi,
        admin_nama: actor.nama_lengkap,
        dipindai_pada: now.toISOString(),
        total_terverifikasi: totalTerverifikasi,
      },
    };
  }, { isolationLevel: "Serializable" });

  metric("opname.eksemplar.dipindai", 1, {
    hasil: txResult.ok ? "berhasil" : "ditolak",
  });
  metric("opname.eksemplar.dipindai_durasi_ms", performance.now() - mulai);

  if (txResult.ok) {
    emitRealtimeEvent({
      topic: "opname",
      action: "updated",
      target_peran: "admin",
      entity_id: input.sesi_id,
    });
  }

  return txResult;
}

export async function batalkanVerifikasiOpname(
  input: { sesi_id: string; detail_ids: string[] },
  actor: OpnameAdminActor
): Promise<OpnameServiceResult<{ jumlah_dibatalkan: number }>> {
  const mulai = performance.now();
  let txResult: OpnameServiceResult<{ jumlah_dibatalkan: number }>;
  try {
    txResult = await prisma.$transaction(async (tx) => {
      const sesi = await tx.opnameSesi.findUnique({
        where: { id: input.sesi_id },
        select: { id: true, kode_sesi: true, status: true },
      });

      if (!sesi) {
        return {
          ok: false as const,
          error: {
            status: 404,
            code: "SESI_OPNAME_TIDAK_DITEMUKAN",
            title: "Sesi Tidak Ditemukan",
            detail: "Sesi stock opname tidak ditemukan.",
          },
        };
      }

      const statusSesi = normalizeOpnameStatus(sesi.status);
      if (
        statusSesi !== "berlangsung" &&
        statusSesi !== "menunggu_konfirmasi"
      ) {
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "SESI_OPNAME_TIDAK_DAPAT_DIUBAH",
            title: "Hasil Tidak Dapat Diubah",
            detail:
              "Verifikasi hanya dapat dibatalkan sebelum hasil sesi diterapkan ke inventaris.",
          },
        };
      }

      const detail = await tx.opnameDetail.findMany({
        where: {
          id: { in: input.detail_ids },
          sesi_id: input.sesi_id,
          sudah_dipindai: true,
        },
        select: {
          id: true,
          kode_barcode_snapshot: true,
          status_fisik_temuan: true,
          dipindai_oleh_id: true,
          dipindai_pada: true,
        },
      });

      if (detail.length !== input.detail_ids.length) {
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "STATUS_VERIFIKASI_BERUBAH",
            title: "Status Verifikasi Berubah",
            detail:
              "Sebagian eksemplar tidak lagi terverifikasi. Muat ulang daftar lalu coba lagi.",
          },
        };
      }

      const diperbarui = await tx.opnameDetail.updateMany({
        where: {
          id: { in: input.detail_ids },
          sesi_id: input.sesi_id,
          sudah_dipindai: true,
        },
        data: {
          sudah_dipindai: false,
          status_fisik_temuan: null,
          dipindai_oleh_id: null,
          dipindai_pada: null,
        },
      });

      if (diperbarui.count !== input.detail_ids.length) {
        throw new OpnameVerificationConflictError(
          "Status verifikasi opname berubah saat pembatalan."
        );
      }

      for (const item of detail) {
        await catatAuditCommit(tx, {
          pengguna_id: actor.id,
          konteks_peran: konteksPeran(actor),
          aksi: "opname_batal_verifikasi",
          pesan_commit: `[${sesi.kode_sesi}] Membatalkan verifikasi ${item.kode_barcode_snapshot}`,
          tabel: "opname_detail",
          entitas_id: item.id,
          data_lama: {
            sudah_dipindai: true,
            kondisi: item.status_fisik_temuan,
            dipindai_oleh_id: item.dipindai_oleh_id,
            dipindai_pada: item.dipindai_pada?.toISOString() ?? null,
          },
          data_baru: {
            sudah_dipindai: false,
            kondisi: null,
            dipindai_oleh_id: null,
            dipindai_pada: null,
          },
        });
      }

      return {
        ok: true as const,
        data: { jumlah_dibatalkan: diperbarui.count },
      };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (!(error instanceof OpnameVerificationConflictError)) throw error;
    txResult = {
      ok: false,
      error: {
        status: 409,
        code: "STATUS_VERIFIKASI_BERUBAH",
        title: "Status Verifikasi Berubah",
        detail:
          "Sebagian eksemplar baru saja berubah. Muat ulang daftar lalu coba lagi.",
      },
    };
  }

  metric("opname.verifikasi.dibatalkan", 1, {
    hasil: txResult.ok ? "berhasil" : "ditolak",
  });
  metric(
    "opname.verifikasi.dibatalkan_jumlah",
    txResult.ok ? txResult.data.jumlah_dibatalkan : 0
  );
  metric(
    "opname.verifikasi.dibatalkan_durasi_ms",
    performance.now() - mulai
  );

  if (txResult.ok) {
    emitRealtimeEvent({
      topic: "opname",
      action: "updated",
      target_peran: "admin",
      entity_id: input.sesi_id,
    });
  }

  return txResult;
}

export async function selesaikanSesiOpname(
  sesiId: string,
  kodeAkses: string,
  actor: OpnameAdminActor
): Promise<OpnameServiceResult<{ id: string; status: "menunggu_konfirmasi" }>> {
  const mulai = performance.now();
  const verifikasi = await verifikasiKodeAksesSesi(sesiId, kodeAkses);
  if (!verifikasi.ok) {
    catatPenolakanKodeAkses("selesai", verifikasi.error.code, mulai);
    return verifikasi;
  }

  const txResult = await prisma.$transaction(async (tx) => {
    const sesi = await tx.opnameSesi.findUnique({
      where: { id: sesiId },
      include: {
        detail: {
          select: {
            id: true,
            status_sistem_awal: true,
            status_fisik_temuan: true,
            sudah_dipindai: true,
          },
        },
      },
    });

    if (!sesi) {
      return {
        ok: false as const,
        error: {
          status: 404,
          code: "SESI_OPNAME_TIDAK_DITEMUKAN",
          title: "Sesi Tidak Ditemukan",
          detail: "Sesi stock opname tidak ditemukan.",
        },
      };
    }

    if (normalizeOpnameStatus(sesi.status) !== "berlangsung") {
      return {
        ok: false as const,
        error: {
          status: 409,
          code: "STATUS_SESI_OPNAME_TIDAK_VALID",
          title: "Sesi Sudah Selesai",
          detail: "Hanya sesi yang sedang berlangsung yang dapat diselesaikan.",
        },
      };
    }

    const updated = await tx.opnameSesi.updateMany({
      where: {
        id: sesiId,
        status: { in: ["berlangsung", "berjalan"] },
      },
      data: {
        status: "menunggu_konfirmasi",
        diselesaikan_pada: new Date(),
      },
    });

    if (updated.count === 0) {
      return {
        ok: false as const,
        error: {
          status: 409,
          code: "STATUS_SESI_OPNAME_TIDAK_VALID",
          title: "Status Sesi Berubah",
          detail: "Sesi baru saja diselesaikan atau dibatalkan oleh Admin lain.",
        },
      };
    }

    // Tandai eksemplar yang belum terverifikasi sebagai hilang dalam hasil sesi (belum mengubah inventaris utama)
    await tx.opnameDetail.updateMany({
      where: {
        sesi_id: sesiId,
        sudah_dipindai: false,
      },
      data: {
        status_fisik_temuan: "hilang",
      },
    });

    const ringkasan = hitungRingkasanDetail(sesi.detail, true);

    await catatAuditCommit(tx, {
      pengguna_id: actor.id,
      konteks_peran: konteksPeran(actor),
      aksi: "opname_selesai",
      pesan_commit: `[${sesi.kode_sesi}] Sesi diselesaikan (menunggu konfirmasi): ${ringkasan.total_tersedia} tersedia, ${ringkasan.total_rusak} rusak, ${ringkasan.total_hilang} hilang (${ringkasan.total_belum_terverifikasi} belum terverifikasi)`,
      tabel: "opname_sesi",
      entitas_id: sesi.id,
      data_baru: { ...ringkasan },
    });

    return {
      ok: true as const,
      data: {
        id: sesi.id,
        status: "menunggu_konfirmasi" as const,
      },
    };
  }, { isolationLevel: "Serializable" });

  metric("opname.sesi.diselesaikan", 1, {
    hasil: txResult.ok ? "berhasil" : "ditolak",
  });
  metric("opname.sesi.diselesaikan_durasi_ms", performance.now() - mulai);

  if (txResult.ok) {
    emitRealtimeEvent({
      topic: "opname",
      action: "updated",
      target_peran: "admin",
      entity_id: sesiId,
    });
  }

  return txResult;
}

export async function konfirmasiSesiOpname(
  input: { sesi_id: string; kode_akses: string; pesan_commit?: string },
  actor: OpnameAdminActor
): Promise<OpnameServiceResult<{ id: string; status: "dikonfirmasi"; jumlah_perubahan: number }>> {
  const mulai = performance.now();
  const verifikasi = await verifikasiKodeAksesSesi(
    input.sesi_id,
    input.kode_akses
  );
  if (!verifikasi.ok) {
    catatPenolakanKodeAkses("konfirmasi", verifikasi.error.code, mulai);
    return verifikasi;
  }

  const txResult = await prisma.$transaction(
    async (tx) => {
      const sesi = await tx.opnameSesi.findUnique({
        where: { id: input.sesi_id },
        include: {
          detail: {
            select: {
              id: true,
              eksemplar_id: true,
              status_sistem_awal: true,
              status_fisik_temuan: true,
              sudah_dipindai: true,
            },
          },
        },
      });

      if (!sesi) {
        return {
          ok: false as const,
          error: {
            status: 404,
            code: "SESI_OPNAME_TIDAK_DITEMUKAN",
            title: "Sesi Tidak Ditemukan",
            detail: "Sesi stock opname tidak ditemukan.",
          },
        };
      }

      if (sesi.status !== "menunggu_konfirmasi") {
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "SESI_OPNAME_TIDAK_MENUNGGU_KONFIRMASI",
            title: "Tidak Dapat Dikonfirmasi",
            detail:
              sesi.status === "dikonfirmasi" || sesi.status === "selesai_commit"
                ? "Sesi stock opname ini sudah dikonfirmasi sebelumnya."
                : "Hanya sesi berstatus menunggu konfirmasi yang dapat diterapkan ke inventaris.",
          },
        };
      }

      const eksemplarSaatIni = await tx.eksemplar.findMany({
        where: {
          id: { in: sesi.detail.map((detail) => detail.eksemplar_id) },
        },
        select: { id: true, status: true, deleted_at: true },
      });
      const statusSaatIni = new Map(
        eksemplarSaatIni.map((eksemplar) => [
          eksemplar.id,
          { status: eksemplar.status, deleted_at: eksemplar.deleted_at },
        ])
      );
      if (
        sesi.detail.some((detail) => {
          const eksemplar = statusSaatIni.get(detail.eksemplar_id);
          return (
            !eksemplar ||
            eksemplar.deleted_at !== null ||
            eksemplar.status !== detail.status_sistem_awal
          );
        })
      ) {
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "EKSEMPLAR_BERUBAH_SEJAK_SNAPSHOT",
            title: "Status Inventaris Berubah",
            detail:
              "Status atau data eksemplar berubah sejak sesi dimulai. Hasil belum diterapkan. Batalkan sesi ini dan mulai opname baru setelah perubahan inventaris diperiksa.",
          },
        };
      }

      const lockUpdate = await tx.opnameSesi.updateMany({
        where: {
          id: sesi.id,
          status: "menunggu_konfirmasi",
        },
        data: {
          status: "dikonfirmasi",
          dikonfirmasi_oleh_id: actor.id,
          dikonfirmasi_pada: new Date(),
          disahkan_pada: new Date(),
          pesan_commit:
            input.pesan_commit ||
            `Hasil stock opname ${sesi.kode_sesi} dikonfirmasi dan diterapkan ke inventaris.`,
        },
      });

      if (lockUpdate.count === 0) {
        return {
          ok: false as const,
          error: {
            status: 409,
            code: "SESI_OPNAME_SUDAH_DIKONFIRMASI",
            title: "Sudah Dikonfirmasi",
            detail: "Konfirmasi sesi ini baru saja diproses oleh Admin lain.",
          },
        };
      }

      const availableIds: string[] = [];
      const damagedIds: string[] = [];
      const lostIds: string[] = [];
      let jumlahPerubahan = 0;

      for (const d of sesi.detail) {
        const hasil = mapTemuanToHasil(
          d.status_fisik_temuan,
          d.sudah_dipindai,
          true
        );
        const targetStatus: StatusEksemplar =
          hasil === "rusak"
            ? "rusak"
            : hasil === "hilang"
              ? "hilang"
              : d.status_sistem_awal === "direservasi"
                ? "direservasi"
                : "tersedia";

        if (d.status_sistem_awal !== targetStatus) {
          jumlahPerubahan += 1;
        }
        if (targetStatus === "tersedia") availableIds.push(d.eksemplar_id);
        else if (targetStatus === "rusak") damagedIds.push(d.eksemplar_id);
        else lostIds.push(d.eksemplar_id);
      }

      if (availableIds.length > 0) {
        await tx.eksemplar.updateMany({
          where: { id: { in: availableIds } },
          data: { status: "tersedia" },
        });
      }
      if (damagedIds.length > 0) {
        await tx.eksemplar.updateMany({
          where: { id: { in: damagedIds } },
          data: { status: "rusak" },
        });
      }
      if (lostIds.length > 0) {
        await tx.eksemplar.updateMany({
          where: { id: { in: lostIds } },
          data: { status: "hilang" },
        });
      }

      const ringkasan = hitungRingkasanDetail(sesi.detail, true);

      await catatAuditCommit(tx, {
        pengguna_id: actor.id,
        konteks_peran: konteksPeran(actor),
        aksi: "opname_konfirmasi",
        pesan_commit: `[${sesi.kode_sesi}] Konfirmasi hasil opname: ${ringkasan.total_tersedia} tersedia, ${ringkasan.total_rusak} rusak, ${ringkasan.total_hilang} hilang (${jumlahPerubahan} perubahan status)`,
        tabel: "opname_sesi",
        entitas_id: sesi.id,
        data_baru: {
          ...ringkasan,
          jumlah_perubahan: jumlahPerubahan,
        },
      });

      return {
        ok: true as const,
        data: {
          id: sesi.id,
          status: "dikonfirmasi" as const,
          jumlah_perubahan: jumlahPerubahan,
        },
      };
    },
    { isolationLevel: "Serializable" }
  );

  metric("opname.sesi.dikonfirmasi", 1, {
    hasil: txResult.ok ? "berhasil" : "ditolak",
  });
  metric("opname.sesi.dikonfirmasi_durasi_ms", performance.now() - mulai);

  if (txResult.ok) {
    invalidateCatalogCache();
    emitRealtimeEvent({
      topic: "opname",
      action: "updated",
      target_peran: "admin",
      entity_id: input.sesi_id,
    });
    emitRealtimeEvent({
      topic: "eksemplar",
      action: "updated",
      target_peran: "all",
    });
  }

  return txResult;
}

export async function batalkanSesiOpname(
  input: { sesi_id: string; kode_akses: string; alasan_batal?: string },
  actor: OpnameAdminActor
): Promise<OpnameServiceResult<{ id: string; status: "dibatalkan" }>> {
  const mulai = performance.now();
  const verifikasi = await verifikasiKodeAksesSesi(
    input.sesi_id,
    input.kode_akses
  );
  if (!verifikasi.ok) {
    catatPenolakanKodeAkses("batal", verifikasi.error.code, mulai);
    return verifikasi;
  }

  const txResult = await prisma.$transaction(async (tx) => {
    const sesi = await tx.opnameSesi.findUnique({
      where: { id: input.sesi_id },
      select: { id: true, kode_sesi: true, status: true },
    });

    if (!sesi) {
      return {
        ok: false as const,
        error: {
          status: 404,
          code: "SESI_OPNAME_TIDAK_DITEMUKAN",
          title: "Sesi Tidak Ditemukan",
          detail: "Sesi stock opname tidak ditemukan.",
        },
      };
    }

    const normalized = normalizeOpnameStatus(sesi.status);
    if (normalized === "dikonfirmasi") {
      return {
        ok: false as const,
        error: {
          status: 409,
          code: "SESI_OPNAME_SUDAH_DIKONFIRMASI",
          title: "Tidak Dapat Dibatalkan",
          detail: "Sesi yang sudah dikonfirmasi tidak dapat dibatalkan.",
        },
      };
    }

    if (normalized === "dibatalkan") {
      return {
        ok: false as const,
        error: {
          status: 409,
          code: "SESI_OPNAME_SUDAH_DIBATALKAN",
          title: "Sudah Dibatalkan",
          detail: "Sesi ini sudah dibatalkan sebelumnya.",
        },
      };
    }

    const updated = await tx.opnameSesi.updateMany({
      where: {
        id: sesi.id,
        status: {
          in: [
            "draf",
            "berjalan",
            "berlangsung",
            "menunggu_konfirmasi",
          ],
        },
      },
      data: {
        status: "dibatalkan",
        dibatalkan_oleh_id: actor.id,
        dibatalkan_pada: new Date(),
        alasan_batal: input.alasan_batal || "Dibatalkan oleh Admin.",
      },
    });
    if (updated.count === 0) {
      return {
        ok: false as const,
        error: {
          status: 409,
          code: "STATUS_SESI_OPNAME_TIDAK_VALID",
          title: "Status Sesi Berubah",
          detail: "Sesi baru saja dituntaskan oleh Admin lain.",
        },
      };
    }

    await catatAuditCommit(tx, {
      pengguna_id: actor.id,
      konteks_peran: konteksPeran(actor),
      aksi: "opname_batal",
      pesan_commit: `[${sesi.kode_sesi}] Sesi dibatalkan tanpa mengubah inventaris utama${input.alasan_batal ? `: ${input.alasan_batal}` : ""}`,
      tabel: "opname_sesi",
      entitas_id: sesi.id,
    });

    return {
      ok: true as const,
      data: {
        id: sesi.id,
        status: "dibatalkan" as const,
      },
    };
  }, { isolationLevel: "Serializable" });

  metric("opname.sesi.dibatalkan", 1, {
    hasil: txResult.ok ? "berhasil" : "ditolak",
  });
  metric("opname.sesi.dibatalkan_durasi_ms", performance.now() - mulai);

  if (txResult.ok) {
    emitRealtimeEvent({
      topic: "opname",
      action: "updated",
      target_peran: "admin",
      entity_id: input.sesi_id,
    });
  }

  return txResult;
}
