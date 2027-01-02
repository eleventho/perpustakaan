import type { BookItem } from "@/types/library";

export type CatalogSort = "relevan" | "terbaru" | "az" | "za";

export interface CatalogQueryParams {
  q?: string;
  kategori?: string;
  penulis?: string;
  tersedia?: boolean;
  sort?: CatalogSort;
  kelasDdc?: string;
  kodeDdc?: string;
  cursor?: string | null;
  limit?: number;
}

export interface CatalogPageResponse {
  data: BookItem[];
  pagination: {
    total: number;
    next_cursor: string | null;
    has_more: boolean;
  };
}

export function hasCategoryFilter(value?: string | null): boolean {
  const normalized = value?.trim().toLowerCase();
  return Boolean(normalized && !["semua", "semua kategori"].includes(normalized));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBookItem(value: unknown): value is BookItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.slug === "string" &&
    typeof value.judul === "string" &&
    typeof value.penulis === "string" &&
    typeof value.kategori_id === "string" &&
    typeof value.kategori_nama === "string" &&
    Number.isInteger(value.total_eksemplar) &&
    Number.isInteger(value.eksemplar_tersedia)
  );
}

export function buildCatalogSearchParams(filters: CatalogQueryParams): URLSearchParams {
  const params = new URLSearchParams();
  const q = filters.q?.trim();
  const kategori = filters.kategori?.trim();
  const penulis = filters.penulis?.trim();
  const kelasDdc = filters.kelasDdc?.trim();
  const kodeDdc = filters.kodeDdc?.trim();
  const cursor = filters.cursor?.trim();

  if (q) params.set("q", q);
  if (kategori && hasCategoryFilter(kategori)) {
    params.set("kategori", kategori);
  }
  if (penulis) params.set("penulis", penulis);
  if (filters.tersedia) params.set("tersedia", "true");
  if (filters.sort && filters.sort !== "relevan") params.set("sort", filters.sort);
  if (kelasDdc) params.set("kelas_ddc", kelasDdc);
  if (kodeDdc) params.set("kode_ddc", kodeDdc);
  if (cursor) params.set("cursor", cursor);
  if (filters.limit !== undefined) params.set("limit", String(filters.limit));

  return params;
}

export function parseCatalogPageResponse(value: unknown): CatalogPageResponse {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.pagination)) {
    throw new Error("Respons halaman katalog tidak sesuai kontrak.");
  }

  const { total, next_cursor: nextCursor, has_more: hasMore } = value.pagination;
  if (
    !value.data.every(isBookItem) ||
    !Number.isInteger(total) ||
    typeof total !== "number" ||
    total < 0 ||
    (nextCursor !== null && typeof nextCursor !== "string") ||
    typeof hasMore !== "boolean"
  ) {
    throw new Error("Metadata pagination katalog tidak valid.");
  }

  return {
    data: value.data,
    pagination: {
      total,
      next_cursor: nextCursor,
      has_more: hasMore,
    },
  };
}
