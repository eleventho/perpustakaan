import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { ambilSesiAktif, hapusSesiAktif } from "@/server/auth";
import { prisma } from "@/server/prisma";
import { problemResponse } from "@/server/errors";
import { validatePasswordPolicy } from "@/server/password-policy";
import { catatAuditCommit } from "@/server/audit";

const changePasswordSchema = z.object({
  password_lama: z.string().min(1, "Kata sandi saat ini wajib diisi."),
  password_baru: z.string().min(8, "Kata sandi baru minimal 8 karakter."),
});

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  let outcome: "success" | "failure" = "failure";

  try {
    const sesi = await ambilSesiAktif({
      izinkanWajibGantiPassword: true,
    });
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Data kata sandi tidak valid."
      );
    }

    const { password_lama, password_baru } = parsed.data;

    const validLama = await bcrypt.compare(password_lama, sesi.pengguna.password_hash);
    if (!validLama) {
      return problemResponse(400, "INVALID_PASSWORD", "Kata Sandi Salah", "Kata sandi saat ini tidak sesuai.");
    }

    if (password_lama === password_baru) {
      return problemResponse(
        400,
        "SAME_PASSWORD",
        "Kata Sandi Tidak Berubah",
        "Kata sandi baru harus berbeda dari kata sandi sebelumnya."
      );
    }

    const policy = validatePasswordPolicy(password_baru);
    if (!policy.valid) {
      return problemResponse(
        422,
        "WEAK_PASSWORD",
        "Kebijakan Kata Sandi",
        policy.message || "Kata sandi belum memenuhi syarat keamanan."
      );
    }

    const newHash = await bcrypt.hash(password_baru, 10);

    await prisma.$transaction(async (tx) => {
      await tx.pengguna.update({
        where: { id: sesi.pengguna.id },
        data: {
          password_hash: newHash,
          wajib_ganti_password: false,
        },
      });
      await tx.sesi.deleteMany({
        where: { pengguna_id: sesi.pengguna.id },
      });

      await catatAuditCommit(tx, {
        pengguna_id: sesi.pengguna.id,
        konteks_peran: sesi.pengguna.is_admin_master
          ? "admin_master"
          : sesi.pengguna.peran.includes("admin")
            ? "admin"
            : "warga",
        aksi: "ganti_password",
        pesan_commit: `Pengguna ${sesi.pengguna.nomor_induk} memperbarui kata sandi`,
        tabel: "pengguna",
        entitas_id: sesi.pengguna.id,
      });
    });

    await hapusSesiAktif();
    outcome = "success";
    return NextResponse.json({ ok: true, wajib_ganti_password: false });
  } catch (err) {
    console.error("Change password error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui kata sandi.");
  } finally {
    metric("auth.password.change", 1, { outcome });
    metric("auth.password.change.duration_ms", performance.now() - startedAt, {
      outcome,
    });
  }
}
