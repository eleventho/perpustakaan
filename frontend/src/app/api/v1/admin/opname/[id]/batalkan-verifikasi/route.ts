import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { batalkanVerifikasiOpnameSchema } from "@/lib/opname-validation";
import { requireAdmin } from "@/server/auth";
import { punyaAksesSesi } from "@/server/akses-sesi";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { batalkanVerifikasiOpname } from "@/server/opname/service";
import { prisma } from "@/server/prisma";

export async function POST(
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      hasil = "json_tidak_valid";
      return problemResponse(
        400,
        "INVALID_JSON",
        "Format Tidak Valid",
        "Isi permintaan pembatalan verifikasi harus berupa JSON yang valid."
      );
    }

    const parsed = batalkanVerifikasiOpnameSchema.safeParse(body);
    if (!parsed.success) {
      hasil = "validasi_gagal";
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Validasi Gagal",
        parsed.error.issues[0]?.message ||
          "Pilih eksemplar terverifikasi yang akan dibatalkan."
      );
    }

    const { id } = await context.params;
    const sesi = await prisma.opnameSesi.findUnique({
      where: { id },
      select: { kode_akses_hash: true },
    });
    if (
      sesi?.kode_akses_hash &&
      !punyaAksesSesi(request, auth, "opname", id)
    ) {
      hasil = "kode_diperlukan";
      return problemResponse(
        403,
        "KODE_AKSES_DIPERLUKAN",
        "Kode Akses Diperlukan",
        "Buka sesi dengan kode akses sebelum mengubah verifikasi."
      );
    }

    const result = await batalkanVerifikasiOpname(
      { sesi_id: id, detail_ids: parsed.data.detail_ids },
      auth.pengguna
    );
    if (!result.ok) {
      hasil = "ditolak";
      return problemResponse(
        result.error.status,
        result.error.code,
        result.error.title,
        result.error.detail
      );
    }

    hasil = "berhasil";
    return NextResponse.json({ ok: true, data: result.data });
  } catch (error) {
    if (isTransactionConflict(error)) {
      hasil = "konflik";
      return problemResponse(
        409,
        "TRANSAKSI_BERSAMAAN",
        "Status Verifikasi Berubah",
        "Verifikasi baru saja diubah Admin lain. Muat ulang daftar lalu coba lagi."
      );
    }
    console.error("Admin opname batalkan verifikasi POST error:", error);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal membatalkan verifikasi eksemplar."
    );
  } finally {
    metric("opname.verifikasi.batal_diproses", 1, { hasil });
    metric(
      "opname.verifikasi.batal_diproses_durasi_ms",
      performance.now() - mulai,
      { hasil }
    );
  }
}
