import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { verifikasiKodeAksesSchema } from "@/lib/opname-validation";
import { verifikasiKodeAksesSesi } from "@/server/opname/service";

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
    const parsed = verifikasiKodeAksesSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Kode akses wajib diisi."
      );
    }

    const result = await verifikasiKodeAksesSesi(id, parsed.data.kode_akses);
    if (!result.ok) {
      return problemResponse(
        result.error.status,
        result.error.code,
        result.error.title,
        result.error.detail
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin opname akses POST error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal memverifikasi kode akses sesi."
    );
  }
}
