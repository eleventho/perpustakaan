import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import {
  ambilAksesSesiAktif,
  berikanCookieAksesSesi,
  daftarkanAksesSesiAktif,
  hapusCookieAksesSesi,
} from "@/server/akses-sesi";

type RouteContext = { params: Promise<{ slug: string }> };
const pinSchema = z.object({
  pin: z.string().regex(/^\d{4,12}$/),
  aksi: z.enum(["buka", "keluar"]).default("buka"),
});

export async function POST(request: NextRequest, context: RouteContext) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }
    const parsed = pinSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(422, "VALIDATION_ERROR", "PIN Tidak Valid", "Masukkan PIN sesi.");
    }
    const { slug } = await context.params;
    const aksesAktif = ambilAksesSesiAktif(request, auth, "admin");
    if (
      parsed.data.aksi === "buka" &&
      aksesAktif &&
      (aksesAktif.jenis !== "literasi" || aksesAktif.id !== slug)
    ) {
      hasil = "akses_sesi_lain_aktif";
      return problemResponse(
        409,
        "SESI_AKSES_LAIN_MASIH_AKTIF",
        "Akses Sesi Belum Ditutup",
        "Tutup akses sesi yang sedang dibuka sebelum membuka sesi lain."
      );
    }
    const sesi = await prisma.sesiLiterasi.findFirst({
      where: { slug, deleted_at: null },
      select: { id: true, pin_hash: true, status: true },
    });
    if (!sesi) {
      hasil = "tidak_ditemukan";
      return problemResponse(404, "NOT_FOUND", "Sesi Tidak Ditemukan", "Sesi Pekan Literasi tidak ditemukan.");
    }
    if (!(await bcrypt.compare(parsed.data.pin, sesi.pin_hash))) {
      hasil = "pin_salah";
      return problemResponse(403, "INVALID_PIN", "PIN Tidak Cocok", "Periksa kembali kode keamanan sesi.");
    }
    hasil = "berhasil";
    const response = NextResponse.json({
      data: { valid: true, status: sesi.status },
    });
    if (parsed.data.aksi === "keluar" || sesi.status !== "aktif") {
      return await hapusCookieAksesSesi(
        response,
        request,
        auth,
        "literasi",
        slug
      );
    }
    if (!(await daftarkanAksesSesiAktif(auth, "literasi", slug))) {
      hasil = "akses_sesi_lain_aktif";
      return problemResponse(
        409,
        "SESI_AKSES_LAIN_MASIH_AKTIF",
        "Akses Sesi Belum Ditutup",
        "Tutup akses sesi yang sedang dibuka sebelum membuka sesi lain."
      );
    }
    return berikanCookieAksesSesi(response, auth, "literasi", slug);
  } catch (error) {
    console.error("Admin Pekan Literasi PIN POST error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memverifikasi PIN.");
  } finally {
    metric("literasi.pin.diperiksa", 1, { outcome: hasil });
    metric("literasi.pin.diperiksa.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
