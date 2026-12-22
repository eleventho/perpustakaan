import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { selesaikanSesiOpname } from "@/server/opname/service";

export async function POST(
  _request: NextRequest,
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
    const result = await selesaikanSesiOpname(id, auth.pengguna);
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
        "Konflik Transaksi",
        "Status sesi baru saja berubah. Muat ulang halaman dan coba lagi."
      );
    }
    console.error("Admin opname selesai POST error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal menyelesaikan sesi stock opname."
    );
  }
}
