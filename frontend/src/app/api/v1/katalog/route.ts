import { NextRequest, NextResponse } from "next/server";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { getPaginatedCatalog } from "@/server/catalog";
import { parseDdcFilters } from "@/lib/ddc";
import { z } from "zod";

const UUID_SCHEMA = z.string().uuid();
const EXCLUDE_LIMIT = 50;

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const q = (searchParams.get("q") || "").trim();
    const kategori = (searchParams.get("kategori") || "").trim();
    const penulis = (searchParams.get("penulis") || "").trim();
    const tersediaOnly = searchParams.get("tersedia") === "true";
    const ddcFilters = parseDdcFilters(
      searchParams.get("kelas_ddc"),
      searchParams.get("kode_ddc")
    );
    if (!ddcFilters.valid) {
      return problemResponse(
        400,
        "INVALID_DDC_FILTER",
        "Filter DDC Tidak Valid",
        ddcFilters.message
      );
    }
    const excludeParam = (searchParams.get("exclude") || "").trim();
    const excludeIds = excludeParam
      ? excludeParam.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    if (excludeIds.length > EXCLUDE_LIMIT) {
      return problemResponse(
        400,
        "INVALID_CATALOG_QUERY",
        "Parameter Katalog Tidak Valid",
        `Maksimal ${EXCLUDE_LIMIT} ID buku dapat dikecualikan.`
      );
    }

    const sortParam = searchParams.get("sort") ?? "relevan";
    if (
      sortParam !== "relevan" &&
      sortParam !== "az" &&
      sortParam !== "za" &&
      sortParam !== "terbaru"
    ) {
      return problemResponse(
        400,
        "INVALID_CATALOG_QUERY",
        "Parameter Katalog Tidak Valid",
        "Urutan katalog tidak dikenal."
      );
    }

    const cursor = searchParams.get("cursor")?.trim() || null;
    if (cursor && !UUID_SCHEMA.safeParse(cursor).success) {
      return problemResponse(
        400,
        "INVALID_CATALOG_CURSOR",
        "Cursor Katalog Tidak Valid",
        "Cursor harus menggunakan ID buku yang valid."
      );
    }

    const rawLimit = searchParams.get("limit");
    const limitParam = rawLimit === null ? 12 : Number(rawLimit);
    if (!Number.isInteger(limitParam) || limitParam < 1 || limitParam > 48) {
      return problemResponse(
        400,
        "INVALID_CATALOG_LIMIT",
        "Batas Katalog Tidak Valid",
        "Limit harus berupa bilangan bulat antara 1 dan 48."
      );
    }

    const sesi = await ambilSesiAktif();
    const userId = sesi?.pengguna.id ?? null;

    const result = await getPaginatedCatalog({
      q,
      kategori,
      penulis,
      tersediaOnly,
      kelasDdc: ddcFilters.kelasDdc,
      kodeDdc: ddcFilters.kodeDdc,
      excludeIds,
      sort: sortParam,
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
