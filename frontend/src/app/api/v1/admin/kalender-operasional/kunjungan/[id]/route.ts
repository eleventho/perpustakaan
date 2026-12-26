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

const aksiKunjunganSchema = z.object({
  action: z.literal("batalkan"),
});

type KunjunganContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: KunjunganContext) {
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
        "Isi permintaan pembatalan harus berupa JSON yang valid."
      );
    }
    if (!aksiKunjunganSchema.safeParse(body).success) {
      outcome = "validasi_gagal";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        "Aksi pembatalan kunjungan tidak valid."
      );
    }

    const { id } = await context.params;
    const dibatalkanPada = new Date();
    const hariIni = tanggalWibDariWaktu(dibatalkanPada);
    const hasil = await prisma.$transaction(async (tx) => {
      const sebelum = await tx.kunjunganTamu.findUnique({
        where: { id },
        select: {
          id: true,
          pengguna_id: true,
          tanggal_operasional: true,
          metode: true,
          sesi_kunjungan: true,
          waktu_kunjungan: true,
          dibatalkan_pada: true,
          pengguna: {
            select: { nama_lengkap: true, nomor_induk: true },
          },
        },
      });
      if (!sebelum) return { jenis: "tidak_ditemukan" as const };
      if (sebelum.dibatalkan_pada) {
        return {
          jenis: "sudah_dibatalkan" as const,
          tanggal: kunciTanggalDatabase(sebelum.tanggal_operasional),
        };
      }

      const perubahan = await tx.kunjunganTamu.updateMany({
        where: { id, dibatalkan_pada: null },
        data: {
          dibatalkan_pada: dibatalkanPada,
          dibatalkan_oleh_id: auth.pengguna.id,
        },
      });
      if (perubahan.count === 0) {
        return {
          jenis: "sudah_dibatalkan" as const,
          tanggal: kunciTanggalDatabase(sebelum.tanggal_operasional),
        };
      }
      const tanggal = kunciTanggalDatabase(sebelum.tanggal_operasional);
      let penandaTanpaKunjunganDibuat = false;

      if (
        tanggal >= TANGGAL_MULAI_BUKU_TAMU &&
        tanggal < hariIni
      ) {
        const kunjunganTersisa = await tx.kunjunganTamu.count({
          where: {
            tanggal_operasional: tanggalDatabase(tanggal),
            dibatalkan_pada: null,
          },
        });
        if (
          perluPenandaHariTanpaKunjungan(
            tanggal,
            hariIni,
            kunjunganTersisa
          )
        ) {
          await tx.hariTanpaKunjungan.upsert({
            where: { tanggal: tanggalDatabase(tanggal) },
            create: { tanggal: tanggalDatabase(tanggal) },
            update: {},
          });
          penandaTanpaKunjunganDibuat = true;
        } else {
          await tx.hariTanpaKunjungan.deleteMany({
            where: { tanggal: tanggalDatabase(tanggal) },
          });
        }
      }

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran:
          auth.pengguna.is_admin_master ||
          auth.pengguna.peran.includes("admin_master")
            ? "admin_master"
            : "admin",
        aksi: "batalkan_kunjungan_buku_tamu",
        pesan_commit: `Membatalkan kunjungan ${sebelum.pengguna.nama_lengkap} (${sebelum.pengguna.nomor_induk}) pada ${tanggal}`,
        tabel: "kunjungan_tamu",
        entitas_id: id,
        data_lama: {
          tanggal_operasional: tanggal,
          metode: sebelum.metode,
          sesi_kunjungan: sebelum.sesi_kunjungan,
          waktu_kunjungan: sebelum.waktu_kunjungan.toISOString(),
          dibatalkan_pada: null,
        },
        data_baru: {
          dibatalkan_pada: dibatalkanPada.toISOString(),
          dibatalkan_oleh_id: auth.pengguna.id,
          penanda_tanpa_kunjungan: penandaTanpaKunjunganDibuat,
        },
      });

      return { jenis: "dibatalkan" as const, tanggal };
    });

    if (hasil.jenis === "tidak_ditemukan") {
      outcome = "tidak_ditemukan";
      return problemResponse(
        404,
        "VISIT_NOT_FOUND",
        "Kunjungan Tidak Ditemukan",
        "Catatan kunjungan tidak ditemukan."
      );
    }

    if (hasil.jenis === "sudah_dibatalkan") {
      outcome = "sudah_dibatalkan";
      return NextResponse.json({
        ok: true,
        dibatalkan: true,
        deduplicated: true,
        tanggal: hasil.tanggal,
      });
    }

    emitRealtimeEvent({
      topic: "buku_tamu",
      action: "updated",
      entity_id: id,
    });
    emitRealtimeEvent({
      topic: "kalender_operasional",
      action: "updated",
      entity_id: id,
    });
    outcome = "success";
    return NextResponse.json({
      ok: true,
      dibatalkan: true,
      tanggal: hasil.tanggal,
    });
  } catch (error) {
    console.error("Admin kalender operasional kunjungan PATCH error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal membatalkan catatan kunjungan."
    );
  } finally {
    metric("kalender_operasional.kunjungan.dibatalkan", 1, { outcome });
    metric(
      "kalender_operasional.kunjungan.durasi_ms",
      performance.now() - mulai,
      { outcome }
    );
  }
}
