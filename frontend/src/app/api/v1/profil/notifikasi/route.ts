import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { prisma } from "@/server/prisma";
import {
  PREFERENSI_NOTIFIKASI_DEFAULT,
  type PreferensiNotifikasi,
} from "@/types/profile";

const preferensiSchema = z.object({
  email_pengajuan_antrean: z.boolean(),
  email_peminjaman_pengembalian: z.boolean(),
  email_denda_pelanggaran: z.boolean(),
  email_pengumuman: z.boolean(),
  email_koleksi_baru: z.boolean(),
  email_aktivitas_literasi: z.boolean(),
});

const kolomPreferensi = {
  email_pengajuan_antrean: true,
  email_peminjaman_pengembalian: true,
  email_denda_pelanggaran: true,
  email_pengumuman: true,
  email_koleksi_baru: true,
  email_aktivitas_literasi: true,
} as const;

export async function GET() {
  const mulai = performance.now();
  let hasil: "berhasil" | "tidak_berwenang" | "gagal" = "gagal";

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      hasil = "tidak_berwenang";
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const data = await prisma.preferensiNotifikasi.findUnique({
      where: { pengguna_id: sesi.pengguna.id },
      select: kolomPreferensi,
    });

    hasil = "berhasil";
    return NextResponse.json({
      data: data ?? PREFERENSI_NOTIFIKASI_DEFAULT,
    });
  } catch (error) {
    console.error("Preferensi notifikasi GET error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memuat preferensi notifikasi."
    );
  } finally {
    metric("profil.preferensi_notifikasi.dibaca", 1, { outcome: hasil });
    metric("profil.preferensi_notifikasi.dibaca.duration_ms", performance.now() - mulai, {
      outcome: hasil,
    });
  }
}

export async function PATCH(request: NextRequest) {
  const mulai = performance.now();
  let hasil: "berhasil" | "validasi" | "tidak_berwenang" | "gagal" = "gagal";

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      hasil = "tidak_berwenang";
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const parsed = preferensiSchema.safeParse(await request.json());
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Preferensi notifikasi tidak valid."
      );
    }

    const data: PreferensiNotifikasi = parsed.data;
    await prisma.preferensiNotifikasi.upsert({
      where: { pengguna_id: sesi.pengguna.id },
      create: { pengguna_id: sesi.pengguna.id, ...data },
      update: data,
    });

    hasil = "berhasil";
    return NextResponse.json({ data });
  } catch (error) {
    console.error("Preferensi notifikasi PATCH error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal menyimpan preferensi notifikasi."
    );
  } finally {
    metric("profil.preferensi_notifikasi.disimpan", 1, { outcome: hasil });
    metric("profil.preferensi_notifikasi.disimpan.duration_ms", performance.now() - mulai, {
      outcome: hasil,
    });
  }
}
