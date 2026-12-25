import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { ambilSesiAktif } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { prisma } from "@/server/prisma";
import { prosesKedaluwarsaPengajuan } from "@/server/pengingat-pengajuan";

export const dynamic = "force-dynamic";

function responsStatus(status: string, waktu_tenggat: Date | null) {
  return NextResponse.json({
    data: {
      status,
      waktu_tenggat: waktu_tenggat?.toISOString() ?? null,
      waktu_server: new Date().toISOString(),
    },
  });
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const mulai = performance.now();
  let outcome = "error";

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      outcome = "unauthorized";
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const { id } = await context.params;
    const awal = await prisma.reservasi.findFirst({
      where: { id, pengguna_id: sesi.pengguna.id },
      select: { status: true, waktu_tenggat: true },
    });
    if (!awal) {
      outcome = "not_found";
      return problemResponse(404, "NOT_FOUND", "Tidak Ditemukan", "Pengajuan tidak ditemukan.");
    }
    if (awal.status !== "siap_diambil") {
      outcome = "not_active";
      return responsStatus(awal.status, awal.waktu_tenggat);
    }

    const hasil = await prosesKedaluwarsaPengajuan(id, sesi.pengguna.id);
    const terbaru = await prisma.reservasi.findFirst({
      where: { id, pengguna_id: sesi.pengguna.id },
      select: { status: true, waktu_tenggat: true },
    });
    if (!terbaru) {
      outcome = "not_found";
      return problemResponse(404, "NOT_FOUND", "Tidak Ditemukan", "Pengajuan tidak ditemukan.");
    }

    outcome = hasil ? "expired" : terbaru.status === "siap_diambil" ? "not_due" : "not_active";
    return responsStatus(terbaru.status, terbaru.waktu_tenggat);
  } catch (error) {
    if (isTransactionConflict(error)) {
      outcome = "conflict";
      return problemResponse(
        409,
        "CONCURRENT_REQUEST",
        "Pengajuan Berubah",
        "Status pengajuan berubah. Data sedang diperbarui, coba muat ulang."
      );
    }

    console.error("Pemrosesan kedaluwarsa pengajuan gagal:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memproses pengajuan yang melewati batas pengambilan."
    );
  } finally {
    metric("reservasi.kedaluwarsa.on_demand", 1, { outcome });
    metric("reservasi.kedaluwarsa.on_demand.duration_ms", performance.now() - mulai, {
      outcome,
    });
  }
}
