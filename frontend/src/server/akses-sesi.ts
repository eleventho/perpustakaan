import { createHash, createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";

export type JenisAksesSesi = "opname" | "literasi";

type KonteksAksesSesi = {
  sesi: { token: string };
  pengguna: { id: string };
};

const MASA_AKSES_DETIK = 8 * 60 * 60;

function cakupanAkses(jenis: JenisAksesSesi, id: string) {
  return `${jenis}:${id}`;
}

function namaCookieAkses(jenis: JenisAksesSesi, id: string) {
  const ringkas = createHash("sha256")
    .update(cakupanAkses(jenis, id))
    .digest("hex")
    .slice(0, 20);
  const awalanAman = process.env.NODE_ENV === "production" ? "__Secure-" : "";
  return `${awalanAman}bilik_akses_${ringkas}`;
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
  if (!token) return false;
  const [isi, tandaTangan, ...sisa] = token.split(".");
  if (!isi || !tandaTangan || sisa.length > 0) return false;

  const tandaTanganDiharapkan = tandaTanganAkses(isi, konteks.sesi.token);
  const tandaTanganDiterima = Buffer.from(tandaTangan);
  const tandaTanganBenar = Buffer.from(tandaTanganDiharapkan);
  if (
    tandaTanganDiterima.length !== tandaTanganBenar.length ||
    !timingSafeEqual(tandaTanganDiterima, tandaTanganBenar)
  ) {
    return false;
  }

  try {
    const data = JSON.parse(
      Buffer.from(isi, "base64url").toString("utf8")
    ) as {
      pengguna_id?: unknown;
      cakupan?: unknown;
      kedaluwarsa?: unknown;
    };

    return (
      data.pengguna_id === konteks.pengguna.id &&
      data.cakupan === cakupanAkses(jenis, id) &&
      typeof data.kedaluwarsa === "number" &&
      data.kedaluwarsa > sekarang
    );
  } catch {
    return false;
  }
}

export function punyaAksesSesi(
  request: NextRequest,
  konteks: KonteksAksesSesi,
  jenis: JenisAksesSesi,
  id: string
) {
  return validasiTokenAksesSesi(
    request.cookies.get(namaCookieAkses(jenis, id))?.value,
    konteks,
    jenis,
    id
  );
}

export function berikanCookieAksesSesi(
  response: NextResponse,
  konteks: KonteksAksesSesi,
  jenis: JenisAksesSesi,
  id: string
) {
  response.cookies.set(
    namaCookieAkses(jenis, id),
    buatTokenAksesSesi(konteks, jenis, id),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: jalurCookieAkses(jenis, id),
      maxAge: MASA_AKSES_DETIK,
    }
  );
  return response;
}

export function hapusCookieAksesSesi(
  response: NextResponse,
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
  return response;
}
