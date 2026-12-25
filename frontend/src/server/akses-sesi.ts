import { createHash, createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";

export type JenisAksesSesi = "opname" | "literasi";

type KonteksAksesSesi = {
  sesi: { token: string; akses_sesi_aktif?: string | null };
  pengguna: { id: string };
};

export type CakupanAksesSesi = {
  jenis: JenisAksesSesi;
  id: string;
};

const MASA_AKSES_DETIK = 8 * 60 * 60;
const JALUR_COOKIE_AKSES_ADMIN = "/api/v1/admin";
const JALUR_COOKIE_AKSES_AUTH = "/api/v1/auth";

function cakupanAkses(jenis: JenisAksesSesi, id: string) {
  return `${jenis}:${id}`;
}

function namaCookieAktif(area: "admin" | "auth") {
  const awalanAman = process.env.NODE_ENV === "production" ? "__Secure-" : "";
  return `${awalanAman}bilik_akses_sesi_${area}`;
}

function namaCookieAkses(jenis: JenisAksesSesi, id: string) {
  const ringkas = createHash("sha256")
    .update(cakupanAkses(jenis, id))
    .digest("hex")
    .slice(0, 20);
  const awalanAman = process.env.NODE_ENV === "production" ? "__Secure-" : "";
  return `${awalanAman}bilik_akses_${ringkas}`;
}

function bacaTokenAksesSesi(
  token: string | undefined,
  konteks: KonteksAksesSesi,
  sekarang = Date.now()
) {
  if (!token) return null;
  const [isi, tandaTangan, ...sisa] = token.split(".");
  if (!isi || !tandaTangan || sisa.length > 0) return null;

  const tandaTanganDiharapkan = tandaTanganAkses(isi, konteks.sesi.token);
  const tandaTanganDiterima = Buffer.from(tandaTangan);
  const tandaTanganBenar = Buffer.from(tandaTanganDiharapkan);
  if (
    tandaTanganDiterima.length !== tandaTanganBenar.length ||
    !timingSafeEqual(tandaTanganDiterima, tandaTanganBenar)
  ) {
    return null;
  }

  try {
    const data: unknown = JSON.parse(
      Buffer.from(isi, "base64url").toString("utf8")
    );
    if (typeof data !== "object" || data === null) return null;

    const isiToken = data as {
      pengguna_id?: unknown;
      cakupan?: unknown;
      kedaluwarsa?: unknown;
    };
    if (
      isiToken.pengguna_id !== konteks.pengguna.id ||
      typeof isiToken.cakupan !== "string" ||
      typeof isiToken.kedaluwarsa !== "number" ||
      isiToken.kedaluwarsa <= sekarang
    ) {
      return null;
    }

    return {
      cakupan: isiToken.cakupan,
    };
  } catch {
    return null;
  }
}

function jalurCookieAkses(jenis: JenisAksesSesi, id: string) {
  return `/api/v1/admin/${jenis}/${encodeURIComponent(id)}`;
}

function tandaTanganAkses(payload: string, tokenSesi: string) {
  return createHmac("sha256", tokenSesi)
    .update(`bilik-akses-sesi:v1:${payload}`)
    .digest("base64url");
}

export function buatTokenAksesSesi(
  konteks: KonteksAksesSesi,
  jenis: JenisAksesSesi,
  id: string,
  sekarang = Date.now()
) {
  const isi = Buffer.from(
    JSON.stringify({
      pengguna_id: konteks.pengguna.id,
      cakupan: cakupanAkses(jenis, id),
      kedaluwarsa: sekarang + MASA_AKSES_DETIK * 1000,
    })
  ).toString("base64url");

  return `${isi}.${tandaTanganAkses(isi, konteks.sesi.token)}`;
}

export function validasiTokenAksesSesi(
  token: string | undefined,
  konteks: KonteksAksesSesi,
  jenis: JenisAksesSesi,
  id: string,
  sekarang = Date.now()
) {
  return (
    bacaTokenAksesSesi(token, konteks, sekarang)?.cakupan ===
    cakupanAkses(jenis, id)
  );
}

export function ambilAksesSesiAktif(
  request: NextRequest,
  konteks: KonteksAksesSesi,
  area: "admin" | "auth"
): CakupanAksesSesi | null {
  const cakupanTersimpan = konteks.sesi.akses_sesi_aktif;
  const tokenCookie = request.cookies.get(namaCookieAktif(area))?.value;
  const cakupanCookie = bacaTokenAksesSesi(tokenCookie, konteks)?.cakupan;
  const [jenis, ...bagianId] = (
    cakupanTersimpan ?? cakupanCookie ?? ""
  ).split(":");
  const id = bagianId.join(":");
  if ((jenis !== "opname" && jenis !== "literasi") || !id) return null;

  return { jenis, id };
}

export async function daftarkanAksesSesiAktif(
  konteks: KonteksAksesSesi,
  jenis: JenisAksesSesi,
  id: string
) {
  const cakupan = cakupanAkses(jenis, id);
  const hasil = await prisma.sesi.updateMany({
    where: {
      token: konteks.sesi.token,
      OR: [
        { akses_sesi_aktif: null },
        { akses_sesi_aktif: cakupan },
      ],
    },
    data: { akses_sesi_aktif: cakupan },
  });
  return hasil.count === 1;
}

export function punyaAksesSesi(
  request: NextRequest,
  konteks: KonteksAksesSesi,
  jenis: JenisAksesSesi,
  id: string
) {
  const tokenAkses = request.cookies.get(namaCookieAkses(jenis, id))?.value;
  const tokenAktif = request.cookies.get(namaCookieAktif("admin"))?.value;
  return (
    validasiTokenAksesSesi(tokenAkses, konteks, jenis, id) &&
    validasiTokenAksesSesi(tokenAktif, konteks, jenis, id)
  );
}

export function berikanCookieAksesSesi(
  response: NextResponse,
  konteks: KonteksAksesSesi,
  jenis: JenisAksesSesi,
  id: string
) {
  const token = buatTokenAksesSesi(konteks, jenis, id);
  response.cookies.set(
    namaCookieAkses(jenis, id),
    token,
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: jalurCookieAkses(jenis, id),
      maxAge: MASA_AKSES_DETIK,
    }
  );
  for (const area of ["admin", "auth"] as const) {
    response.cookies.set(namaCookieAktif(area), token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path:
        area === "admin"
          ? JALUR_COOKIE_AKSES_ADMIN
          : JALUR_COOKIE_AKSES_AUTH,
      maxAge: MASA_AKSES_DETIK,
    });
  }
  return response;
}

export async function hapusCookieAksesSesi(
  response: NextResponse,
  request: NextRequest,
  konteks: KonteksAksesSesi,
  jenis: JenisAksesSesi,
  id: string
) {
  response.cookies.set(namaCookieAkses(jenis, id), "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: jalurCookieAkses(jenis, id),
    maxAge: 0,
  });

  const tokenAktif =
    request.cookies.get(namaCookieAktif("admin"))?.value ??
    request.cookies.get(namaCookieAktif("auth"))?.value;
  if (konteks.sesi.akses_sesi_aktif === cakupanAkses(jenis, id)) {
    await prisma.sesi.updateMany({
      where: {
        token: konteks.sesi.token,
        akses_sesi_aktif: cakupanAkses(jenis, id),
      },
      data: { akses_sesi_aktif: null },
    });
    for (const area of ["admin", "auth"] as const) {
      response.cookies.set(namaCookieAktif(area), "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path:
          area === "admin"
            ? JALUR_COOKIE_AKSES_ADMIN
            : JALUR_COOKIE_AKSES_AUTH,
        maxAge: 0,
      });
    }
  } else if (validasiTokenAksesSesi(tokenAktif, konteks, jenis, id)) {
    for (const area of ["admin", "auth"] as const) {
      response.cookies.set(namaCookieAktif(area), "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path:
          area === "admin"
            ? JALUR_COOKIE_AKSES_ADMIN
            : JALUR_COOKIE_AKSES_AUTH,
        maxAge: 0,
      });
    }
  }
  return response;
}
