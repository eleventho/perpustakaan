import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { batalOpnameSchema } from "@/lib/opname-validation";
import { batalkanSesiOpname } from "@/server/opname/service";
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
    const parsed = batalOpnameSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Alasan pembatalan tidak valid."
      );
    }

    const result = await batalkanSesiOpname(
      {
        sesi_id: id,
        kode_akses: parsed.data.kode_akses,
        alasan_batal: parsed.data.alasan_batal,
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
    console.error("Admin opname batal POST error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal membatalkan sesi stock opname."
    );
  }
}
