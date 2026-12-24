import bcrypt from "bcryptjs";
import type { NextRequest } from "next/server";
import { normalizeOpnameStatus } from "@/lib/opname-validation";
import { prisma } from "@/server/prisma";
import {
  ambilAksesSesiAktif,
  type CakupanAksesSesi,
} from "@/server/akses-sesi";

type KonteksAksesSesi = {
  sesi: { token: string; akses_sesi_aktif?: string | null };
  pengguna: { id: string };
};

type HasilVerifikasi =
  | { ok: true; cakupan: CakupanAksesSesi | null }
  | {
      ok: false;
      cakupan: CakupanAksesSesi;
      error: {
        status: number;
        code: string;
        title: string;
        detail: string;
      };
    };

function hasilKodeDiperlukan(cakupan: CakupanAksesSesi): HasilVerifikasi {
  return {
    ok: false,
    cakupan,
    error: {
      status: 403,
      code: "KODE_AKSES_DIPERLUKAN",
      title: "Kode Akses Diperlukan",
      detail: "Masukkan kode sesi yang sedang dibuka sebelum melanjutkan.",
    },
  };
}

function hasilKodeSalah(cakupan: CakupanAksesSesi): HasilVerifikasi {
  return {
    ok: false,
    cakupan,
    error: {
      status: 403,
      code: "KODE_AKSES_TIDAK_COCOK",
      title: "Kode Akses Tidak Cocok",
      detail: "Periksa kembali kode sesi yang sedang dibuka.",
    },
  };
}

export async function verifikasiAksesSesiUntukKeluar(
  request: NextRequest,
  konteks: KonteksAksesSesi,
  kodeAkses?: string
): Promise<HasilVerifikasi> {
  const cakupan = ambilAksesSesiAktif(request, konteks, "auth");
  if (!cakupan) return { ok: true, cakupan: null };

  let kodeHash: string | null = null;
  let sesiAktif = false;

  if (cakupan.jenis === "opname") {
    const sesi = await prisma.opnameSesi.findUnique({
      where: { id: cakupan.id },
      select: { status: true, kode_akses_hash: true },
    });
    sesiAktif =
      sesi !== null &&
      normalizeOpnameStatus(sesi.status) === "berlangsung";
    kodeHash = sesi?.kode_akses_hash ?? null;
  } else {
    const sesi = await prisma.sesiLiterasi.findFirst({
      where: { slug: cakupan.id, deleted_at: null },
      select: { status: true, pin_hash: true },
    });
    sesiAktif = sesi?.status === "aktif";
    kodeHash = sesi?.pin_hash ?? null;
  }

  if (!sesiAktif) return { ok: true, cakupan };
  if (!kodeHash) {
    return {
      ok: false,
      cakupan,
      error: {
        status: 409,
        code: "KODE_AKSES_TIDAK_TERSEDIA",
        title: "Kode Akses Belum Tersedia",
        detail:
          "Sesi aktif ini belum memiliki kode akses. Tutup sesi dari Workspace Admin sebelum melanjutkan.",
      },
    };
  }
  if (!kodeAkses) return hasilKodeDiperlukan(cakupan);
  if (!(await bcrypt.compare(kodeAkses, kodeHash))) {
    return hasilKodeSalah(cakupan);
  }

  return { ok: true, cakupan };
}
