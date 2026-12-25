import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { cekPrasyaratOpname } from "@/server/opname/service";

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

    const prasyarat = await cekPrasyaratOpname();
    return NextResponse.json({ data: prasyarat });
  } catch (err) {
    console.error("Admin opname prasyarat GET error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal memeriksa prasyarat stock opname."
    );
  }
}
