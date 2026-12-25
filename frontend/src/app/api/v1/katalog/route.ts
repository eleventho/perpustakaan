import { NextRequest, NextResponse } from "next/server";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { getPaginatedCatalog } from "@/server/catalog";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const q = (searchParams.get("q") || "").trim();
    const kategori = (searchParams.get("kategori") || "").trim();
    const penulis = (searchParams.get("penulis") || "").trim();
    const tersediaOnly = searchParams.get("tersedia") === "true";
    const excludeParam = (searchParams.get("exclude") || "").trim();
    const excludeIds = excludeParam
      ? excludeParam.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    const sortParam = searchParams.get("sort") || "relevan";
    const cursor = searchParams.get("cursor");
    const limitValue = Number(searchParams.get("limit") || "12");
    const limitParam =
      Number.isFinite(limitValue) && limitValue > 0 ? Math.min(limitValue, 48) : 12;

    const sesi = await ambilSesiAktif();
    const userId = sesi?.pengguna.id ?? null;

    const sort =
      sortParam === "az" || sortParam === "za" || sortParam === "terbaru"
        ? sortParam
        : "relevan";
    const result = await getPaginatedCatalog({
      q,
      kategori,
      penulis,
      tersediaOnly,
      excludeIds,
      sort,
      cursor,
      limit: limitParam,
      userId,
    });

    return NextResponse.json({
      data: result.books,
      kategori: result.categories,
      pagination: {
        total: result.total,
        next_cursor: result.nextCursor,
        has_more: result.hasMore,
      },
    });
  } catch (err) {
    console.error("Katalog GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat katalog buku.");
  }
}
