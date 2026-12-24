import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { konfirmasiOpnameSchema } from "@/lib/opname-validation";
import { konfirmasiSesiOpname } from "@/server/opname/service";
import { hapusCookieAksesSesi } from "@/server/akses-sesi";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
    const body = await request.json().catch(() => ({}));
    const parsed = konfirmasiOpnameSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Catatan konfirmasi tidak valid."
      );
    }

    const result = await konfirmasiSesiOpname(
      {
        sesi_id: id,
        kode_akses: parsed.data.kode_akses,
        pesan_commit: parsed.data.pesan_commit,
      },
      auth.pengguna
    );

    if (!result.ok) {
      return problemResponse(
        result.error.status,
        result.error.code,
        result.error.title,
        result.error.detail
      );
    }

    return await hapusCookieAksesSesi(
      NextResponse.json({ ok: true, data: result.data }),
      request,
      auth,
      "opname",
      id
    );
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(
        409,
        "TRANSAKSI_BERSAMAAN",
        "Konflik Konfirmasi",
        "Konfirmasi sesi baru saja diproses oleh Admin lain."
      );
    }
    console.error("Admin opname konfirmasi POST error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal mengonfirmasi hasil stock opname."
    );
  }
}
