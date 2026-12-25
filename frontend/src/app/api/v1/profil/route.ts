import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";

const updateProfilSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Format email tidak valid.")
      .nullable()
      .or(z.literal(""))
      .optional(),
    nomor_telepon: z
      .string()
      .trim()
      .max(30, "Nomor telepon terlalu panjang.")
      .refine(
        (value) =>
          value === "" || /^\+?\d{9,15}$/.test(value.replace(/[^\d+]/g, "")),
        "Nomor telepon harus berisi 9 sampai 15 digit."
      )
      .nullable()
      .or(z.literal(""))
      .optional(),
  })
  .refine(
    (data) => data.email !== undefined || data.nomor_telepon !== undefined,
    "Tidak ada data profil yang diperbarui."
  );

export async function PATCH(request: NextRequest) {
  const mulai = performance.now();
  let hasil: "berhasil" | "validasi" | "tidak_berwenang" | "konflik" | "gagal" = "gagal";

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      hasil = "tidak_berwenang";
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const body = await request.json();
    const parsed = updateProfilSchema.safeParse(body);
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Data profil tidak valid."
      );
    }

    const data: {
      email?: string | null;
      email_terverifikasi_pada?: Date | null;
      nomor_telepon?: string | null;
    } = {};
    if (parsed.data.email !== undefined) {
      const email = parsed.data.email?.trim() || null;
      data.email = email;
      if (email !== sesi.pengguna.email) data.email_terverifikasi_pada = null;
    }
    if (parsed.data.nomor_telepon !== undefined) {
      data.nomor_telepon =
        parsed.data.nomor_telepon?.replace(/[^\d+]/g, "") || null;
    }

    const updated = await prisma.pengguna.update({
      where: { id: sesi.pengguna.id },
      data,
      select: {
        id: true,
        email: true,
        email_terverifikasi_pada: true,
        nomor_telepon: true,
      },
    });

    hasil = "berhasil";
    return NextResponse.json({
      data: {
        ...updated,
        email_terverifikasi_pada: updated.email_terverifikasi_pada?.toISOString() ?? null,
      },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      hasil = "konflik";
      return problemResponse(
        409,
        "EMAIL_SUDAH_DIGUNAKAN",
        "Email Tidak Tersedia",
        "Alamat email tersebut sudah digunakan oleh akun lain."
      );
    }
    console.error("Profil PATCH error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui profil.");
  } finally {
    metric("profil.pembaruan", 1, { outcome: hasil });
    metric("profil.pembaruan.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
