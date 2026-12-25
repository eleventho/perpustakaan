import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ambilSesiAktif, hapusSesiAktif } from "@/server/auth";
import { alamatEndpointPushValid } from "@/server/notifikasi-perangkat";
import { prisma } from "@/server/prisma";
import { problemResponse } from "@/server/errors";
import { verifikasiAksesSesiUntukKeluar } from "@/server/akses-sesi-keluar";
import { hapusCookieAksesSesi } from "@/server/akses-sesi";

const keluarSchema = z
  .object({
    alamat_endpoint: z.string().max(2048).optional(),
    kode_akses: z.string().trim().min(4).max(32).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const sesi = await ambilSesiAktif({
      izinkanWajibGantiPassword: true,
    });
    const body = await request.json().catch(() => ({}));
    const parsed = keluarSchema.safeParse(body);
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Data Keluar Tidak Valid",
        parsed.error.issues[0]?.message ?? "Periksa kembali data permintaan."
      );
    }

    const konteks = sesi ? { sesi, pengguna: sesi.pengguna } : null;
    const verifikasi = konteks
      ? await verifikasiAksesSesiUntukKeluar(
          konteks,
          parsed.data.kode_akses
        )
      : { ok: true as const, cakupan: null };
    if (!verifikasi.ok) {
      hasil = verifikasi.error.code.toLowerCase();
      return problemResponse(
        verifikasi.error.status,
        verifikasi.error.code,
        verifikasi.error.title,
        verifikasi.error.detail
      );
    }

    const alamat = parsed.data.alamat_endpoint;
    if (
      sesi &&
      typeof alamat === "string" &&
      alamatEndpointPushValid(alamat)
    ) {
      try {
        await prisma.notifikasiPerangkat.deleteMany({
          where: {
            pengguna_id: sesi.pengguna.id,
            alamat_endpoint: alamat,
          },
        });
      } catch (error) {
        console.error(
          "Langganan push gagal dilepas saat keluar.",
          error instanceof Error ? error.name : "Kesalahan tidak dikenal"
        );
      }
    }
    await hapusSesiAktif();
    let response: NextResponse = NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "private, no-store" } }
    );
    if (sesi && verifikasi.cakupan) {
      response = await hapusCookieAksesSesi(
        response,
        request,
        { sesi, pengguna: sesi.pengguna },
        verifikasi.cakupan.jenis,
        verifikasi.cakupan.id
      );
    }
    hasil = "berhasil";
    return response;
  } catch (err) {
    console.error(
      "Logout gagal.",
      err instanceof Error ? err.name : "Kesalahan tidak dikenal"
    );
    hasil = "kesalahan_internal";
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Sesi tidak dapat ditutup."
    );
  } finally {
    metric("auth.sesi.ditutup", 1, { outcome: hasil });
    metric("auth.sesi.ditutup.duration_ms", performance.now() - mulai, {
      outcome: hasil,
    });
  }
}
