import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { getCachedCatalogCategories } from "@/server/catalog";
import { problemResponse } from "@/server/errors";

export async function GET() {
  const startedAt = performance.now();
  let outcome = "success";

  try {
    const categories = await getCachedCatalogCategories();
    metric("katalog.kategori.requests", 1, { outcome });
    return NextResponse.json(
      { data: categories },
      {
        headers: {
          "Cache-Control":
            "public, max-age=60, s-maxage=300, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    outcome = "error";
    metric("katalog.kategori.requests", 1, { outcome });
    console.error("Katalog kategori GET error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memuat kategori buku."
    );
  } finally {
    metric("katalog.kategori.duration_ms", performance.now() - startedAt, {
      outcome,
    });
  }
}
