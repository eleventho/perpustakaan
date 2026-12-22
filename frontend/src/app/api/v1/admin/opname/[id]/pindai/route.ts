import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { pindaiOpnameSchema } from "@/lib/opname-validation";
import { pindaiEksemplarOpname } from "@/server/opname/service";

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
    const body = await request.json().catch(() => null);
    const parsed = pindaiOpnameSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Data pemindaian tidak valid."
      );
    }

    const result = await pindaiEksemplarOpname(
      {
        sesi_id: id,
        kode_barcode: parsed.data.kode_barcode,
        kondisi: parsed.data.kondisi,
        kode_akses: parsed.data.kode_akses,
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

    return NextResponse.json({ ok: true, data: result.data });
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(
        409,
        "TRANSAKSI_BERSAMAAN",
        "Konflik Pemindaian",
        "Eksemplar baru saja dipindai oleh Admin lain secara bersamaan."
      );
    }
    console.error("Admin opname pindai POST error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal memproses pemindaian eksemplar."
    );
  }
}
