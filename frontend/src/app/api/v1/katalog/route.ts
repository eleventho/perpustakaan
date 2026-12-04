import { NextRequest, NextResponse } from "next/server";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { getCatalogData, getPaginatedCatalog } from "@/server/catalog";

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
    const limitParam = Number(searchParams.get("limit") || "0");

    const sesi = await ambilSesiAktif();
    const userId = sesi?.pengguna.id ?? null;

    // Gunakan cursor pagination server-side bila limit / cursor / filter lanjutan diminta
    if (limitParam > 0 || cursor !== null || penulis || tersediaOnly || q || kategori || excludeIds.length > 0) {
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
        limit: limitParam > 0 ? limitParam : 12,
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
    }

    // Fallback cache server untuk pemanggilan katalog umum
    const { books, categories } = await getCatalogData(userId);
    return NextResponse.json({
      data: books,
      kategori: categories,
    });
  } catch (err) {
    console.error("Katalog GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat katalog buku.");
  }
}
