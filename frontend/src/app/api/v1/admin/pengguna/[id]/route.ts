import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { validatePasswordPolicy } from "@/server/password-policy";
import { catatAuditCommit } from "@/server/audit";
import { KodePeran } from "@prisma/client";

const updateUserSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_blokir"),
  }),
  z.object({
    action: z.literal("reset_password"),
    password_baru: z.string().min(8),
  }),
  z.object({
    action: z.literal("ubah_peran"),
    peran: z.enum(["warga", "admin"]),
  }),
]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Aksi pengelolaan akun tidak valid.");
    }

    const target = await prisma.pengguna.findUnique({ where: { id } });
    if (!target || target.deleted_at) {
      return problemResponse(404, "USER_NOT_FOUND", "Pengguna Tidak Ditemukan", "Akun tidak ditemukan.");
    }

    if (target.is_admin_master && parsed.data.action !== "reset_password") {
      return problemResponse(403, "IMMUTABLE_MASTER", "Akun Terlindungi", "Akun Admin Master tidak dapat diblokir atau diturunkan perannya.");
    }

    if (parsed.data.action === "toggle_blokir") {
      const nextStatus = target.status_blokir === "normal" ? "blokir_sementara" : "normal";
      await prisma.$transaction(async (tx) => {
        await tx.pengguna.update({
          where: { id: target.id },
          data: { status_blokir: nextStatus },
        });
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: nextStatus === "normal" ? "buka_blokir" : "blokir_akun",
          pesan_commit: `Mengubah status blokir ${target.nomor_induk} menjadi ${nextStatus}`,
          tabel: "pengguna",
          entitas_id: target.id,
        });
      });
      return NextResponse.json({ ok: true, status_blokir: nextStatus });
    }

    if (parsed.data.action === "reset_password") {
      const policy = validatePasswordPolicy(parsed.data.password_baru);
      if (!policy.valid) {
        return problemResponse(422, "WEAK_PASSWORD", "Kebijakan Kata Sandi", policy.message || "Kata sandi terlalu lemah.");
      }
      const hash = await bcrypt.hash(parsed.data.password_baru, 10);
      await prisma.$transaction(async (tx) => {
        await tx.pengguna.update({
          where: { id: target.id },
          data: { password_hash: hash, wajib_ganti_password: true },
        });
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: "reset_password",
          pesan_commit: `Mereset kata sandi ${target.nomor_induk} (wajib ganti saat login berikutnya)`,
          tabel: "pengguna",
          entitas_id: target.id,
        });
      });
      return NextResponse.json({ ok: true });
    }

    if (parsed.data.action === "ubah_peran") {
      if (!auth.pengguna.is_admin_master) {
        return problemResponse(403, "FORBIDDEN", "Hanya Admin Master", "Hanya Admin Master yang berwenang mengubah peran Admin.");
      }
      const nextRoles: KodePeran[] = parsed.data.peran === "admin" ? ["warga", "admin"] : ["warga"];
      await prisma.$transaction(async (tx) => {
        await tx.pengguna.update({
          where: { id: target.id },
          data: { peran: nextRoles },
        });
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: "admin_master",
          aksi: "ubah_peran",
          pesan_commit: `Mengubah peran ${target.nomor_induk} menjadi [${nextRoles.join(", ")}]`,
          tabel: "pengguna",
          entitas_id: target.id,
        });
      });
      return NextResponse.json({ ok: true, peran: nextRoles });
    }

    return NextResponse.json({ ok: false }, { status: 400 });
  } catch (err) {
    console.error("Admin pengguna PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui akun pengguna.");
  }
}
