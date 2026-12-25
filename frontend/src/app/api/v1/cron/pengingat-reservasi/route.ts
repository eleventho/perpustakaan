import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { authorizeCronOrMaster } from "@/server/cron-auth";
import { problemResponse } from "@/server/errors";
import { prosesPengingatPengajuan } from "@/server/pengingat-pengajuan";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const mulai = performance.now();
  let hasil: "berhasil" | "gagal" = "gagal";

  try {
    const authCheck = await authorizeCronOrMaster(request);
    if (!authCheck.authorized) {
      return authCheck.response;
    }

    const ringkasan = await prosesPengingatPengajuan();
    metric("reservasi.pengingat.notifications", ringkasan.pengingat_terkirim, {
      channel: "in_app",
    });
    metric("reservasi.pengingat.expired", ringkasan.reservasi_kedaluwarsa, {
      outcome: "success",
    });
    metric(
      "sirkulasi.pelanggaran_pengajuan.tercatat",
      ringkasan.pelanggaran_pengajuan_tercatat,
      { outcome: "success" }
    );
    metric(
      "sirkulasi.pelanggaran_pengajuan.blokir_sementara",
      ringkasan.blokir_sementara_diterapkan,
      { outcome: "success" }
    );
    metric("sirkulasi.blokir.berakhir", ringkasan.blokir_berakhir, {
      outcome: "success",
    });
    metric("sirkulasi.blokir.permanen", ringkasan.blokir_permanen, {
      outcome: "success",
    });
    console.info("Pengingat reservasi selesai", ringkasan);
    hasil = "berhasil";
    return NextResponse.json({ ok: true, ringkasan });
  } catch (error) {
    console.error("Cron pengingat reservasi error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal menjalankan pengingat pengajuan."
    );
  } finally {
    metric("reservasi.pengingat.runs", 1, {
      outcome: hasil === "berhasil" ? "success" : "error",
    });
    metric("reservasi.pengingat.duration_ms", performance.now() - mulai, {
      outcome: hasil,
    });
  }
}
