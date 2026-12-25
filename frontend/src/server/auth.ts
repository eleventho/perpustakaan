import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "./prisma";
import { KodePeran } from "@prisma/client";

export const SESSION_COOKIE_NAME = "bilik_session";

export async function buatSesi(pengguna_id: string, konteks: KodePeran = "warga") {
  const token = crypto.randomBytes(32).toString("hex");
  const kedaluwarsa_pada = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await prisma.sesi.create({
    data: {
      token,
      pengguna_id,
      konteks_peran_aktif: konteks,
      kedaluwarsa_pada,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: kedaluwarsa_pada,
  });

  return token;
}

export async function ambilSesiAktif(
  opsi: { izinkanWajibGantiPassword?: boolean } = {}
) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const sesi = await prisma.sesi.findUnique({
    where: { token },
    include: { pengguna: true },
  });

  if (!sesi || sesi.kedaluwarsa_pada < new Date() || sesi.pengguna.deleted_at) {
    return null;
  }

  if (
    sesi.pengguna.wajib_ganti_password &&
    !opsi.izinkanWajibGantiPassword
  ) {
    return null;
  }

  return sesi;
}

export async function hapusSesiAktif() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await prisma.sesi.deleteMany({ where: { token } });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export function punyaPeran(peranList: KodePeran[], target: KodePeran): boolean {
  return peranList.includes(target);
}

export function adalahAdminMaster(pengguna: {
  is_admin_master: boolean;
  peran: KodePeran[];
}): boolean {
  return pengguna.is_admin_master || pengguna.peran.includes("admin_master");
}

export type AdminGuardResult =
  | { error: { status: number; code: string; title: string; detail: string } }
  | {
      sesi: NonNullable<Awaited<ReturnType<typeof ambilSesiAktif>>>;
      pengguna: NonNullable<Awaited<ReturnType<typeof ambilSesiAktif>>>["pengguna"];
    };

export async function requireAdmin(): Promise<AdminGuardResult> {
  const sesi = await ambilSesiAktif();
  if (!sesi) {
    return { error: { status: 401, code: "UNAUTHORIZED", title: "Belum Masuk", detail: "Silakan masuk terlebih dahulu." } };
  }
  const u = sesi.pengguna;
  if (!adalahAdminMaster(u) && !u.peran.includes("admin")) {
    return { error: { status: 403, code: "FORBIDDEN", title: "Akses Ditolak", detail: "Fitur ini hanya dapat diakses oleh Admin." } };
  }
  if (
    sesi.konteks_peran_aktif !== "admin" &&
    sesi.konteks_peran_aktif !== "admin_master"
  ) {
    return {
      error: {
        status: 403,
        code: "KONTEKS_ADMIN_DIPERLUKAN",
        title: "Workspace Admin Tidak Aktif",
        detail: "Beralih ke Workspace Admin untuk menggunakan fitur ini.",
      },
    };
  }
  return { sesi, pengguna: u };
}

export async function requireAdminMaster(): Promise<AdminGuardResult> {
  const sesi = await ambilSesiAktif();
  if (!sesi) {
    return { error: { status: 401, code: "UNAUTHORIZED", title: "Belum Masuk", detail: "Silakan masuk terlebih dahulu." } };
  }
  const u = sesi.pengguna;
  if (
    !adalahAdminMaster(u) ||
    sesi.konteks_peran_aktif !== "admin_master"
  ) {
    return { error: { status: 403, code: "FORBIDDEN", title: "Akses Ditolak", detail: "Fitur ini hanya dapat diakses oleh Admin Master." } };
  }
  return { sesi, pengguna: u };
}
