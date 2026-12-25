import { metric } from "@vercel/functions";
import { unstable_cache, revalidateTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/prisma";
import type { BookItem, CategoryItem } from "@/types/library";

const catalogBookSelect = {
  id: true,
  slug: true,
  judul: true,
  penulis: true,
  penerbit: true,
  tahun_terbit: true,
  isbn: true,
  nomor_panggil: true,
  kategori_id: true,
  cover_url: true,
  kategori: { select: { nama: true, slug: true } },
} satisfies Prisma.BukuSelect;

type CatalogBookRow = Prisma.BukuGetPayload<{
  select: typeof catalogBookSelect;
}>;

async function ambilHalamanBukuPublik(
  where: Prisma.BukuWhereInput,
  orderBy: Prisma.BukuOrderByWithRelationInput[],
  limit: number,
  cursor?: string | null
): Promise<{ books: CatalogBookRow[]; total: number }> {
  const startedAt = performance.now();
  let outcome = "success";
  try {
    const [books, total] = await Promise.all([
      prisma.buku.findMany({
        where,
        select: catalogBookSelect,
        orderBy,
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
      prisma.buku.count({ where }),
    ]);
    return { books, total };
  } catch (error) {
    outcome = "error";
    throw error;
  } finally {
    metric("katalog.database.query", 1, { outcome });
    metric("katalog.database.duration_ms", performance.now() - startedAt, {
      outcome,
    });
  }
}

export const getCachedCatalogCategories = unstable_cache(
  async (): Promise<CategoryItem[]> => {
    const categories = await prisma.kategori.findMany({
      select: {
        id: true,
        nama: true,
        slug: true,
        _count: { select: { buku: true } },
      },
      orderBy: { nama: "asc" },
    });

    return categories.map((category) => ({
      id: category.id,
      nama: category.nama,
      slug: category.slug,
      jumlah_judul: category._count.buku,
    }));
  },
  ["bilik-public-catalog-categories"],
  { revalidate: 300, tags: ["katalog"] }
);

const getCachedCatalogFirstPage = unstable_cache(
  async (
    limit: number,
    tersediaOnly: boolean,
    sort: "relevan" | "terbaru" | "az" | "za"
  ) => {
    const where: Prisma.BukuWhereInput = tersediaOnly
      ? { eksemplar: { some: { deleted_at: null, status: "tersedia" } } }
      : {};
    const orderBy: Prisma.BukuOrderByWithRelationInput[] =
      sort === "az"
        ? [{ judul: "asc" }, { id: "asc" }]
        : sort === "za"
          ? [{ judul: "desc" }, { id: "desc" }]
          : [{ created_at: "desc" }, { id: "desc" }];

    return ambilHalamanBukuPublik(where, orderBy, limit);
  },
  ["bilik-public-catalog-first-page"],
  { revalidate: 60, tags: ["katalog"] }
);

export function invalidateCatalogCache() {
  try {
    revalidateTag("katalog", "max");
  } catch {
    // Abaikan jika dipanggil di luar konteks request Next.js (mis. unit test)
  }
}

export interface PaginatedCatalogParams {
  q?: string;
  kategori?: string;
  penulis?: string;
  tersediaOnly?: boolean;
  excludeIds?: string[];
  sort?: "relevan" | "terbaru" | "az" | "za";
  cursor?: string | null;
  limit?: number;
  userId?: string | null;
}

export async function getPaginatedCatalog(params: PaginatedCatalogParams): Promise<{
  books: BookItem[];
  categories: CategoryItem[];
  total: number;
  nextCursor: string | null;
  hasMore: boolean;
}> {
  const q = (params.q || "").trim().slice(0, 100);
  const kategori = (params.kategori || "").trim();
  const penulis = (params.penulis || "").trim().slice(0, 100);
  const excludeIds = (params.excludeIds || []).filter(Boolean).slice(0, 50);
  const limit = Math.min(Math.max(params.limit ?? 12, 1), 48);
  const cursor = params.cursor?.trim() || null;

  const where = {
    ...(excludeIds.length > 0 ? { id: { notIn: excludeIds } } : {}),
    ...(q
      ? {
          OR: [
            { judul: { contains: q, mode: "insensitive" as const } },
            { penulis: { contains: q, mode: "insensitive" as const } },
            { isbn: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(kategori && kategori.toLowerCase() !== "semua" && kategori.toLowerCase() !== "semua kategori"
      ? {
          kategori: {
            OR: [
              { slug: { equals: kategori, mode: "insensitive" as const } },
              { nama: { equals: kategori, mode: "insensitive" as const } },
            ],
          },
        }
      : {}),
    ...(penulis
      ? { penulis: { contains: penulis, mode: "insensitive" as const } }
      : {}),
    ...(params.tersediaOnly
      ? { eksemplar: { some: { deleted_at: null, status: "tersedia" as const } } }
      : {}),
  };

  const orderBy: Prisma.BukuOrderByWithRelationInput[] =
    params.sort === "az"
      ? [{ judul: "asc" }, { id: "asc" }]
      : params.sort === "za"
        ? [{ judul: "desc" }, { id: "desc" }]
        : [{ created_at: "desc" }, { id: "desc" }];

  const cacheablePage =
    !q && !kategori && !penulis && excludeIds.length === 0 && !cursor;
  const [pageData, categories] = await Promise.all([
    cacheablePage
      ? getCachedCatalogFirstPage(
          limit,
          Boolean(params.tersediaOnly),
          params.sort ?? "relevan"
        )
      : ambilHalamanBukuPublik(where, orderBy, limit, cursor),
    getCachedCatalogCategories(),
  ]);
  const rawBooks = pageData.books;
  const total = pageData.total;

  const hasMore = rawBooks.length > limit;
  const sliced = hasMore ? rawBooks.slice(0, limit) : rawBooks;
  const nextCursor = hasMore && sliced.length > 0 ? sliced[sliced.length - 1].id : null;

  const bookIds = sliced.map((book) => book.id);
  const [copyCounts, reviewCounts, queueCounts, userFavs] =
    bookIds.length > 0
      ? await Promise.all([
          prisma.eksemplar.groupBy({
            by: ["buku_id", "status"],
            where: { buku_id: { in: bookIds }, deleted_at: null },
            _count: { _all: true },
          }),
          prisma.ulasan.groupBy({
            by: ["buku_id"],
            where: { buku_id: { in: bookIds }, disembunyikan: false },
            _count: { _all: true },
            _avg: { rating: true },
          }),
          prisma.reservasi.groupBy({
            by: ["buku_id"],
            where: {
              buku_id: { in: bookIds },
              jenis: "antre",
              status: "menunggu",
            },
            _count: { _all: true },
          }),
          params.userId
            ? prisma.favorit.findMany({
          where: {
            pengguna_id: params.userId,
            buku_id: { in: bookIds },
          },
          select: { buku_id: true },
              })
            : Promise.resolve([]),
        ])
      : [[], [], [], []];

  const copyCountByBook = new Map<string, { total: number; tersedia: number; direservasi: number }>();
  for (const count of copyCounts) {
    const current = copyCountByBook.get(count.buku_id) ?? {
      total: 0,
      tersedia: 0,
      direservasi: 0,
    };
    current.total += count._count._all;
    if (count.status === "tersedia") current.tersedia += count._count._all;
    if (count.status === "direservasi") current.direservasi += count._count._all;
    copyCountByBook.set(count.buku_id, current);
  }
  const reviewCountByBook = new Map(
    reviewCounts.map((count) => [
      count.buku_id,
      { total: count._count._all, rata: count._avg.rating },
    ])
  );
  const queueCountByBook = new Map(
    queueCounts.map((count) => [count.buku_id, count._count._all])
  );
  const favSet = new Set(userFavs.map((f) => f.buku_id));

  const mappedBooks: BookItem[] = sliced.map((b) => {
    const copies = copyCountByBook.get(b.id) ?? { total: 0, tersedia: 0, direservasi: 0 };
    const reviews = reviewCountByBook.get(b.id);
    const jumlahUlasan = reviews?.total ?? 0;
    const ratingRata = reviews?.rata
      ? Number(reviews.rata.toFixed(1))
      : 0;

    return {
      id: b.id,
      slug: b.slug,
      judul: b.judul,
      penulis: b.penulis,
      penerbit: b.penerbit,
      tahun: b.tahun_terbit,
      isbn: b.isbn,
      nomor_panggil: b.nomor_panggil ?? "-",
      sinopsis: "",
      kategori_id: b.kategori_id,
      kategori_nama: b.kategori.nama,
      kategori_slug: b.kategori.slug,
      cover_url: b.cover_url,
      total_eksemplar: copies.total,
      eksemplar_tersedia: copies.tersedia,
      eksemplar_direservasi: copies.direservasi,
      jumlah_antrean: queueCountByBook.get(b.id) ?? 0,
      maks_antrean: copies.total <= 5 ? 3 : 5,
      rating_rata: ratingRata,
      jumlah_ulasan: jumlahUlasan,
      is_favorit: favSet.has(b.id),
    };
  });

  return {
    books: mappedBooks,
    categories,
    total,
    nextCursor,
    hasMore,
  };
}
