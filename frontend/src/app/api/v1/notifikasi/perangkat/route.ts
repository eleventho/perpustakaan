import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import {
  alamatEndpointPushValid,
  kunciPublikVapid,
  vapidSiap,
} from "@/server/notifikasi-perangkat";
import { prisma } from "@/server/prisma";

const langgananSchema = z.object({
  alamat_endpoint: z.string().url().max(2048),
  kunci_p256dh: z.string().min(32).max(256),
  kunci_auth: z.string().min(16).max(128),
});

function catatMetrik(
  tindakan: "dibaca" | "didaftarkan" | "dihapus",
  hasil: "berhasil" | "tidak_berwenang" | "tidak_valid" | "belum_dikonfigurasi" | "gagal",
  mulai: number
) {
  metric(`notifikasi.perangkat.${tindakan}`, 1, { hasil });
  metric(
    `notifikasi.perangkat.${tindakan}.durasi_ms`,
    performance.now() - mulai,
    { hasil }
  );
}

export async function GET() {
  const mulai = performance.now();
  let hasil: Parameters<typeof catatMetrik>[1] = "gagal";

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      hasil = "tidak_berwenang";
      return problemResponse(
        401,
        "BELUM_MASUK",
        "Belum Masuk",
        "Silakan masuk terlebih dahulu."
      );
    }

    const kunci_publik = kunciPublikVapid();
    hasil = vapidSiap() ? "berhasil" : "belum_dikonfigurasi";
    return NextResponse.json({
      data: {
        tersedia: Boolean(kunci_publik),
        kunci_publik,
      },
    });
  } catch (error) {
    console.error(
      "Notifikasi perangkat GET gagal.",
      error instanceof Error ? error.name : "Kesalahan tidak dikenal"
    );
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal memeriksa dukungan notifikasi perangkat."
    );
  } finally {
    catatMetrik("dibaca", hasil, mulai);
  }
}

export async function POST(request: NextRequest) {
  const mulai = performance.now();
  let hasil: Parameters<typeof catatMetrik>[1] = "gagal";

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      hasil = "tidak_berwenang";
      return problemResponse(
        401,
        "BELUM_MASUK",
        "Belum Masuk",
        "Silakan masuk terlebih dahulu."
      );
    }

    if (!kunciPublikVapid()) {
      hasil = "belum_dikonfigurasi";
      return problemResponse(
        503,
        "NOTIFIKASI_PERANGKAT_BELUM_DIKONFIGURASI",
        "Notifikasi Belum Siap",
        "Notifikasi perangkat belum dikonfigurasi oleh pengelola."
      );
    }

    const parsed = langgananSchema.safeParse(
      await request.json().catch(() => null)
    );
    if (!parsed.success) {
      hasil = "tidak_valid";
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Data Tidak Valid",
        "Langganan notifikasi perangkat tidak valid."
      );
    }
    if (!alamatEndpointPushValid(parsed.data.alamat_endpoint)) {
      hasil = "tidak_valid";
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Data Tidak Valid",
        "Langganan notifikasi perangkat tidak valid."
      );
    }

    await prisma.notifikasiPerangkat.upsert({
      where: { alamat_endpoint: parsed.data.alamat_endpoint },
      create: {
        pengguna_id: sesi.pengguna.id,
        ...parsed.data,
      },
      update: {
        pengguna_id: sesi.pengguna.id,
        kunci_p256dh: parsed.data.kunci_p256dh,
        kunci_auth: parsed.data.kunci_auth,
      },
    });

    hasil = "berhasil";
    return NextResponse.json({ data: { tersimpan: true } }, { status: 201 });
  } catch (error) {
    console.error(
      "Notifikasi perangkat POST gagal.",
      error instanceof Error ? error.name : "Kesalahan tidak dikenal"
    );
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal menyimpan langganan notifikasi perangkat."
    );
  } finally {
    catatMetrik("didaftarkan", hasil, mulai);
  }
}

export async function DELETE(request: NextRequest) {
  const mulai = performance.now();
  let hasil: Parameters<typeof catatMetrik>[1] = "gagal";

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      hasil = "tidak_berwenang";
      return problemResponse(
        401,
        "BELUM_MASUK",
        "Belum Masuk",
        "Silakan masuk terlebih dahulu."
      );
    }

    const parsed = z
      .object({ alamat_endpoint: z.string().url().max(2048) })
      .safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      hasil = "tidak_valid";
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Data Tidak Valid",
        "Alamat langganan notifikasi perangkat tidak valid."
      );
    }
    if (!alamatEndpointPushValid(parsed.data.alamat_endpoint)) {
      hasil = "tidak_valid";
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Data Tidak Valid",
        "Alamat langganan notifikasi perangkat tidak valid."
      );
    }

    await prisma.notifikasiPerangkat.deleteMany({
      where: {
        pengguna_id: sesi.pengguna.id,
        alamat_endpoint: parsed.data.alamat_endpoint,
      },
    });

    hasil = "berhasil";
    return NextResponse.json({ data: { dihapus: true } });
  } catch (error) {
    console.error(
      "Notifikasi perangkat DELETE gagal.",
      error instanceof Error ? error.name : "Kesalahan tidak dikenal"
    );
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal menghapus langganan notifikasi perangkat."
    );
  } finally {
    catatMetrik("dihapus", hasil, mulai);
  }
}
