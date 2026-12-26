import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  kunciTanggalDatabase,
  perluPenandaHariTanpaKunjungan,
  tanggalDatabase,
  tanggalWibDariWaktu,
  TANGGAL_MULAI_BUKU_TAMU,
} from "@/lib/kalender-operasional";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { catatAuditCommit } from "@/server/audit";
import { problemResponse } from "@/server/errors";
import { emitRealtimeEvent } from "@/server/realtime";

const hapusKunjunganSchema = z.object({
  kunjungan_ids: z.array(z.string().uuid()).min(1).max(100).refine(
    (ids) => new Set(ids).size === ids.length
  ),
});

class KunjunganBerubahError extends Error {}

export async function DELETE(request: NextRequest) {
  const mulai = performance.now();
  let outcome = "error";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      outcome = "tidak_berwenang";
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      outcome = "json_tidak_valid";
      return problemResponse(
        400,
        "INVALID_JSON",
        "Format Tidak Valid",
        "Isi permintaan penghapusan harus berupa JSON yang valid."
      );
    }

    const parsed = hapusKunjunganSchema.safeParse(body);
    if (!parsed.success) {
      outcome = "validasi_gagal";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        "Pilih 1 sampai 100 catatan kunjungan yang berbeda."
      );
    }

    const waktuHapus = new Date();
    const hariIni = tanggalWibDariWaktu(waktuHapus);
    const hasil = await prisma.$transaction(
      async (tx) => {
        const kunjungan = await tx.kunjunganTamu.findMany({
          where: {
            id: { in: parsed.data.kunjungan_ids },
            dibatalkan_pada: null,
          },
          select: {
            id: true,
            pengguna_id: true,
            tanggal_operasional: true,
            metode: true,
            sesi_kunjungan: true,
            waktu_kunjungan: true,
            pengguna: {
              select: { nama_lengkap: true, nomor_induk: true },
            },
            admin: { select: { nama_lengkap: true } },
          },
        });

        if (kunjungan.length !== parsed.data.kunjungan_ids.length) {
          throw new KunjunganBerubahError(
            "Sebagian catatan sudah dihapus atau tidak lagi aktif."
          );
        }

        const penghapusan = await tx.kunjunganTamu.deleteMany({
          where: {
            id: { in: parsed.data.kunjungan_ids },
            dibatalkan_pada: null,
          },
        });
        if (penghapusan.count !== parsed.data.kunjungan_ids.length) {
          throw new KunjunganBerubahError(
            "Sebagian catatan sudah berubah. Muat ulang daftar kunjungan."
          );
        }

        const tanggalTerpilih = Array.from(
          new Set(
            kunjungan.map((item) =>
              kunciTanggalDatabase(item.tanggal_operasional)
            )
          )
        );
        const tanggalLampau = tanggalTerpilih.filter(
          (tanggal) =>
            tanggal >= TANGGAL_MULAI_BUKU_TAMU && tanggal < hariIni
        );

        if (tanggalLampau.length > 0) {
          const jumlahTersisa = await tx.kunjunganTamu.groupBy({
            by: ["tanggal_operasional"],
            where: {
              tanggal_operasional: {
                in: tanggalLampau.map(tanggalDatabase),
              },
              dibatalkan_pada: null,
            },
            _count: { _all: true },
          });
          const tanggalMasihAdaKunjungan = new Set(
            jumlahTersisa.map((item) =>
              kunciTanggalDatabase(item.tanggal_operasional)
            )
          );

          for (const tanggal of tanggalLampau) {
            const jumlah = tanggalMasihAdaKunjungan.has(tanggal) ? 1 : 0;
            if (perluPenandaHariTanpaKunjungan(tanggal, hariIni, jumlah)) {
              await tx.hariTanpaKunjungan.upsert({
                where: { tanggal: tanggalDatabase(tanggal) },
                create: { tanggal: tanggalDatabase(tanggal) },
                update: {},
              });
            } else {
              await tx.hariTanpaKunjungan.deleteMany({
                where: { tanggal: tanggalDatabase(tanggal) },
              });
            }
          }
        }

        const konteksPeran =
          auth.pengguna.is_admin_master ||
          auth.pengguna.peran.includes("admin_master")
            ? "admin_master"
            : "admin";
        for (const item of kunjungan) {
          const tanggal = kunciTanggalDatabase(item.tanggal_operasional);
          await catatAuditCommit(tx, {
            pengguna_id: auth.pengguna.id,
            konteks_peran: konteksPeran,
            aksi: "hapus_kunjungan_buku_tamu",
            pesan_commit: `Menghapus kunjungan ${item.pengguna.nama_lengkap} (${item.pengguna.nomor_induk}) pada ${tanggal}`,
            tabel: "kunjungan_tamu",
            entitas_id: item.id,
            data_lama: {
              pengguna_id: item.pengguna_id,
              nama_lengkap: item.pengguna.nama_lengkap,
              nomor_induk: item.pengguna.nomor_induk,
              tanggal_operasional: tanggal,
              metode: item.metode,
              sesi_kunjungan: item.sesi_kunjungan,
              waktu_kunjungan: item.waktu_kunjungan.toISOString(),
              admin_nama: item.admin.nama_lengkap,
            },
            data_baru: { dihapus_permanen: true },
          });
        }

        return {
          jumlah: penghapusan.count,
        };
      },
      { isolationLevel: "Serializable" }
    );

    emitRealtimeEvent({ topic: "buku_tamu", action: "deleted" });
    emitRealtimeEvent({ topic: "kalender_operasional", action: "updated" });
    outcome = "success";
    return NextResponse.json({
      ok: true,
      kunjungan_dihapus: hasil.jumlah,
    });
  } catch (error) {
    if (error instanceof KunjunganBerubahError) {
      outcome = "data_berubah";
      return problemResponse(
        409,
        "VISITS_CHANGED",
        "Daftar Kunjungan Berubah",
        error.message
      );
    }

    console.error("Admin Buku Tamu DELETE error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal menghapus catatan kunjungan."
    );
  } finally {
    metric("kalender_operasional.kunjungan.hapus_batch", 1, { outcome });
    metric(
      "kalender_operasional.kunjungan.hapus_batch.durasi_ms",
      performance.now() - mulai,
      { outcome }
    );
  }
}
