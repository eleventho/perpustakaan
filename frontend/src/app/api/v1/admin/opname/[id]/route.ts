import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { getOpnameSesiDetail } from "@/server/opname/repository";
import { punyaAksesSesi } from "@/server/akses-sesi";
import { normalizeOpnameStatus } from "@/lib/opname-validation";
import { prisma } from "@/server/prisma";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    const { id } = await context.params;
    const sesi = await prisma.opnameSesi.findUnique({
      where: { id },
      select: { status: true, kode_akses_hash: true },
    });
    if (!sesi) {
      hasil = "tidak_ditemukan";
      return problemResponse(
        404,
        "SESI_OPNAME_TIDAK_DITEMUKAN",
        "Sesi Tidak Ditemukan",
        "Sesi stock opname tidak ditemukan."
      );
    }

    if (
      normalizeOpnameStatus(sesi.status) === "berlangsung" &&
      sesi.kode_akses_hash &&
      !punyaAksesSesi(request, auth, "opname", id)
    ) {
      hasil = "kode_diperlukan";
      return problemResponse(
        403,
        "KODE_AKSES_DIPERLUKAN",
        "Kode Akses Diperlukan",
        "Masukkan kode akses sesi untuk membuka sesi stock opname yang sedang berlangsung."
      );
    }

    const detail = await getOpnameSesiDetail(id);
    if (!detail) {
      hasil = "tidak_ditemukan";
      return problemResponse(
        404,
        "SESI_OPNAME_TIDAK_DITEMUKAN",
        "Sesi Tidak Ditemukan",
        "Sesi stock opname tidak ditemukan."
      );
    }

    hasil = "berhasil";
    return NextResponse.json({ data: detail });
  } catch (err) {
    console.error("Admin opname detail GET error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal memuat detail sesi stock opname."
    );
  } finally {
    metric("opname.sesi.detail_dibaca", 1, { hasil });
    metric("opname.sesi.detail_dibaca_durasi_ms", performance.now() - mulai, { hasil });
  }
}
