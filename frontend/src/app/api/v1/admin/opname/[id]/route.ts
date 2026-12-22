import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { getOpnameSesiDetail } from "@/server/opname/repository";

export async function GET(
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
    const detail = await getOpnameSesiDetail(id);
    if (!detail) {
      return problemResponse(
        404,
        "SESI_OPNAME_TIDAK_DITEMUKAN",
        "Sesi Tidak Ditemukan",
        "Sesi stock opname tidak ditemukan."
      );
    }

    return NextResponse.json({ data: detail });
  } catch (err) {
    console.error("Admin opname detail GET error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal memuat detail sesi stock opname."
    );
  }
}
