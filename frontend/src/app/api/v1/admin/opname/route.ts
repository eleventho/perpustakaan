import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import {
  ambilAksesSesiAktif,
  berikanCookieAksesSesi,
  daftarkanAksesSesiAktif,
} from "@/server/akses-sesi";
import { buatSesiOpnameSchema } from "@/lib/opname-validation";
import { listOpnameSesiSummaries } from "@/server/opname/repository";
import { buatSesiOpname, cekPrasyaratOpname } from "@/server/opname/service";

export async function GET() {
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

    const [sesiList, prasyarat] = await Promise.all([
      listOpnameSesiSummaries(),
      cekPrasyaratOpname(),
    ]);

    return NextResponse.json({
      data: sesiList,
      prasyarat,
    });
  } catch (err) {
    console.error("Admin opname GET error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal memuat daftar sesi stock opname."
    );
  }
}

export async function POST(request: NextRequest) {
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

    if (ambilAksesSesiAktif(request, auth, "admin")) {
      return problemResponse(
        409,
        "SESI_AKSES_LAIN_MASIH_AKTIF",
        "Akses Sesi Belum Ditutup",
        "Tutup akses sesi yang sedang dibuka sebelum memulai sesi baru."
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = buatSesiOpnameSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Data pembuatan sesi tidak valid."
      );
    }

    const result = await buatSesiOpname(parsed.data, auth.pengguna);
    if (!result.ok) {
      return problemResponse(
        result.error.status,
        result.error.code,
        result.error.title,
        result.error.detail
      );
    }

    const {
      id,
      kode_sesi,
      judul,
      jumlah_pengajuan_dibatalkan,
      jumlah_antrean_dibatalkan,
    } = result.data;
    const aksesTerdaftar = await daftarkanAksesSesiAktif(
      auth,
      "opname",
      id
    );
    if (!aksesTerdaftar) {
      return problemResponse(
        409,
        "SESI_AKSES_LAIN_MASIH_AKTIF",
        "Akses Sesi Belum Ditutup",
        "Tutup akses sesi yang sedang dibuka sebelum memulai sesi baru."
      );
    }
    const response = NextResponse.json(
      {
        data: {
          id,
          kode_sesi,
          judul,
          jumlah_pengajuan_dibatalkan,
          jumlah_antrean_dibatalkan,
        },
      },
      { status: 201 }
    );
    return berikanCookieAksesSesi(response, auth, "opname", id);
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(
        409,
        "TRANSAKSI_BERSAMAAN",
        "Konflik Transaksi",
        "Terjadi transaksi bersamaan saat membuat sesi. Silakan coba kembali."
      );
    }
    console.error("Admin opname POST error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal membuat sesi stock opname."
    );
  }
}
