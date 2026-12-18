import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { buatSesi } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { KodePeran } from "@prisma/client";

const loginSchema = z.object({
  nomor_induk: z.string().trim().min(1, "Nomor Induk wajib diisi."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Data Login Tidak Valid",
        parsed.error.issues[0]?.message || "Periksa kembali nomor induk dan kata sandi."
      );
    }

    const { nomor_induk, password } = parsed.data;

    const pengguna = await prisma.pengguna.findFirst({
      where: {
        nomor_induk: { equals: nomor_induk, mode: "insensitive" },
        deleted_at: null,
      },
    });

    if (!pengguna) {
      return problemResponse(
        401,
        "INVALID_CREDENTIALS",
        "Gagal Masuk",
        "Nomor Induk atau kata sandi tidak sesuai."
      );
    }

    const passwordMatch = await bcrypt.compare(password, pengguna.password_hash);
    if (!passwordMatch) {
      return problemResponse(
        401,
        "INVALID_CREDENTIALS",
        "Gagal Masuk",
        "Nomor Induk atau kata sandi tidak sesuai."
      );
    }

    const konteksAwal: KodePeran = pengguna.is_admin_master
      ? "admin_master"
      : pengguna.peran.includes("admin")
        ? "admin"
        : "warga";

    await buatSesi(pengguna.id, konteksAwal);

    return NextResponse.json({
      pengguna: {
        id: pengguna.id,
        nomor_induk: pengguna.nomor_induk,
        nama_lengkap: pengguna.nama_lengkap,
        email: pengguna.email,
        jabatan: pengguna.jabatan,
        kelas: pengguna.kelas,
        jurusan: pengguna.jurusan,
        peran: pengguna.peran,
        is_admin_master: pengguna.is_admin_master,
        status_blokir: pengguna.status_blokir,
        wajib_ganti_password: pengguna.wajib_ganti_password,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Terjadi kesalahan saat memproses permintaan masuk."
    );
  }
}
