import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { prisma } from "@/server/prisma";

const preferensiSchema = z.object({
  animasi_ascii_beranda: z.boolean(),
});

export async function PATCH(request: NextRequest) {
  const mulai = performance.now();
  let hasil: "berhasil" | "validasi" | "tidak_berwenang" | "gagal" = "gagal";

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      hasil = "tidak_berwenang";
      return problemResponse(
        401,
        "UNAUTHORIZED",
        "Belum Masuk",
        "Silakan masuk untuk menyimpan preferensi animasi."
      );
    }

    const parsed = preferensiSchema.safeParse(await request.json());
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        "animasi_ascii_beranda harus berupa nilai boolean."
      );
    }

    const data = await prisma.pengguna.update({
      where: { id: sesi.pengguna.id },
      data: parsed.data,
      select: { animasi_ascii_beranda: true },
    });

    hasil = "berhasil";
    return NextResponse.json({ data });
  } catch (error) {
    console.error("Preferensi Animasi ASCII PATCH error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal menyimpan pengaturan animasi."
    );
  } finally {
    metric("profil.preferensi_animasi_ascii.disimpan", 1, { outcome: hasil });
    metric(
      "profil.preferensi_animasi_ascii.disimpan.duration_ms",
      performance.now() - mulai,
      { outcome: hasil }
    );
  }
}
