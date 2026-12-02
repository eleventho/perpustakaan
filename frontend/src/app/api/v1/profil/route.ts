import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";

const updateProfilSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").nullable().or(z.literal("")),
});

export async function PATCH(request: NextRequest) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const body = await request.json();
    const parsed = updateProfilSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Format email tidak valid."
      );
    }

    const emailNormalized = parsed.data.email ? parsed.data.email.trim() : null;

    const updated = await prisma.pengguna.update({
      where: { id: sesi.pengguna.id },
      data: { email: emailNormalized },
      select: { id: true, email: true },
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("Profil PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui profil (email mungkin sudah digunakan).");
  }
}
