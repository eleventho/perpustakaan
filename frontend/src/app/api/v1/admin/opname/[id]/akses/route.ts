import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import {
  normalizeOpnameStatus,
  verifikasiKodeAksesSchema,
} from "@/lib/opname-validation";
import { verifikasiKodeAksesSesi } from "@/server/opname/service";
import {
  ambilAksesSesiAktif,
  berikanCookieAksesSesi,
  daftarkanAksesSesiAktif,
  hapusCookieAksesSesi,
} from "@/server/akses-sesi";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = verifikasiKodeAksesSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Kode akses wajib diisi."
      );
    }

    const aksesAktif = ambilAksesSesiAktif(request, auth, "admin");
    if (
      parsed.data.aksi === "buka" &&
      aksesAktif &&
      (aksesAktif.jenis !== "opname" || aksesAktif.id !== id)
    ) {
      hasil = "akses_sesi_lain_aktif";
      return problemResponse(
        409,
        "SESI_AKSES_LAIN_MASIH_AKTIF",
        "Akses Sesi Belum Ditutup",
        "Tutup akses sesi yang sedang dibuka sebelum membuka sesi lain."
      );
    }

    const result = await verifikasiKodeAksesSesi(id, parsed.data.kode_akses);
    if (!result.ok) {
      hasil = "kode_salah";
      return problemResponse(
        result.error.status,
        result.error.code,
        result.error.title,
        result.error.detail
      );
    }

    if (
      parsed.data.aksi === "buka" &&
      normalizeOpnameStatus(result.data.status) !== "berlangsung"
    ) {
      hasil = "sesi_tidak_aktif";
      return problemResponse(
        409,
        "SESI_OPNAME_TIDAK_BERLANGSUNG",
        "Sesi Tidak Aktif",
        "Kode akses hanya digunakan untuk membuka sesi stock opname yang sedang berlangsung."
      );
    }

    hasil = "berhasil";
    const response = NextResponse.json({ ok: true });
    if (parsed.data.aksi === "keluar") {
      return await hapusCookieAksesSesi(
        response,
        request,
        auth,
        "opname",
        id
      );
    }
    if (!(await daftarkanAksesSesiAktif(auth, "opname", id))) {
      hasil = "akses_sesi_lain_aktif";
      return problemResponse(
        409,
        "SESI_AKSES_LAIN_MASIH_AKTIF",
        "Akses Sesi Belum Ditutup",
        "Tutup akses sesi yang sedang dibuka sebelum membuka sesi lain."
      );
    }
    return berikanCookieAksesSesi(response, auth, "opname", id);
  } catch (err) {
    console.error("Admin opname akses POST error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal memverifikasi kode akses sesi."
    );
  } finally {
    metric("opname.akses.dibuka", 1, { hasil });
    metric("opname.akses.dibuka_durasi_ms", performance.now() - mulai, { hasil });
  }
}
