import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ambilSesiAktif } from "@/server/auth";
import { verifikasiAksesSesiUntukKeluar } from "@/server/akses-sesi-keluar";
import {
  hapusCookieAksesSesi,
  type CakupanAksesSesi,
} from "@/server/akses-sesi";
import { problemResponse } from "@/server/errors";
import { prisma } from "@/server/prisma";

const konteksSchema = z
  .object({
    konteks_peran_aktif: z.enum(["warga", "admin", "admin_master"]),
    kode_akses: z.string().trim().min(4).max(32).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      hasil = "tidak_berwenang";
      return problemResponse(
        401,
        "UNAUTHORIZED",
        "Belum Masuk",
        "Silakan masuk terlebih dahulu."
      );
    }

    const parsed = konteksSchema.safeParse(
      await request.json().catch(() => null)
    );
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Konteks Tidak Valid",
        parsed.error.issues[0]?.message ?? "Pilih workspace yang tersedia."
      );
    }

    const { konteks_peran_aktif, kode_akses } = parsed.data;
    const pengguna = sesi.pengguna;
    const isAdminMaster =
      pengguna.is_admin_master || pengguna.peran.includes("admin_master");
    const isAdmin =
      isAdminMaster || pengguna.peran.includes("admin");

    if (
      (konteks_peran_aktif === "admin" && !isAdmin) ||
      (konteks_peran_aktif === "admin_master" && !isAdminMaster)
    ) {
      hasil = "tidak_berwenang";
      return problemResponse(
        403,
        "FORBIDDEN",
        "Akses Ditolak",
        "Akun ini tidak memiliki akses ke workspace yang dipilih."
      );
    }

    let cakupanAkses: CakupanAksesSesi | null = null;
    if (konteks_peran_aktif === "warga") {
      const verifikasi = await verifikasiAksesSesiUntukKeluar(
        request,
        { sesi, pengguna },
        kode_akses
      );
      if (!verifikasi.ok) {
        hasil = verifikasi.error.code.toLowerCase();
        return problemResponse(
          verifikasi.error.status,
          verifikasi.error.code,
          verifikasi.error.title,
          verifikasi.error.detail
        );
      }
      cakupanAkses = verifikasi.cakupan;
    }

    await prisma.sesi.update({
      where: { token: sesi.token },
      data: {
        konteks_peran_aktif,
        ...(konteks_peran_aktif === "warga" ? { akses_sesi_aktif: null } : {}),
      },
    });

    let response: NextResponse = NextResponse.json(
      { ok: true, konteks_peran_aktif },
      { headers: { "Cache-Control": "private, no-store" } }
    );
    if (cakupanAkses) {
      response = await hapusCookieAksesSesi(
        response,
        request,
        { sesi, pengguna },
        cakupanAkses.jenis,
        cakupanAkses.id
      );
    }
    hasil = "berhasil";
    return response;
  } catch (error) {
    console.error("Perubahan konteks sesi gagal.", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Workspace tidak dapat diubah."
    );
  } finally {
    metric("auth.konteks.diubah", 1, { outcome: hasil });
    metric("auth.konteks.diubah.duration_ms", performance.now() - mulai, {
      outcome: hasil,
    });
  }
}
