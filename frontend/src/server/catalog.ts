import { metric } from "@vercel/functions";
import { unstable_cache, revalidateTag } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/prisma";
import type { BookItem, CategoryItem } from "@/types/library";
import { parseDdcFilters } from "@/lib/ddc";
import { hasCategoryFilter } from "@/lib/catalog-pagination";

const catalogBookSelect = {
  id: true,
  slug: true,
  judul: true,
  penulis: true,
  penerbit: true,
  tahun_terbit: true,
  isbn: true,
  nomor_panggil: true,
  kode_ddc: true,
  status_ddc: true,
  kategori_id: true,
  cover_url: true,
  kategori: { select: { nama: true, slug: true } },
} satisfies Prisma.BukuSelect;

type CatalogBookRow = Prisma.BukuGetPayload<{
  select: typeof catalogBookSelect;
}>;

interface LoanPopularityRow {
  bookId: string;
  title: string;
  recentLoans: number;
  totalLoans: number;
}

export interface HomepageReview {
  id: string;
  rating: number;
  komentar: string;
  namaPengulas: string;
  createdAt: string;
  bukuJudul: string;
  bukuSlug: string;
}

export interface HomepageDiscoveryData {
  popularBookIds: string[];
  popularBooks: BookItem[];
  featuredReviews: HomepageReview[];
}

function batasPopularitasJakarta(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const getPart = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  const cutoffDate = new Date(
    Date.UTC(getPart("year"), getPart("month") - 1, getPart("day") - 90)
  );

  // Asia/Jakarta is UTC+7 and does not observe daylight saving time.
  return new Date(
    Date.UTC(
      cutoffDate.getUTCFullYear(),
      cutoffDate.getUTCMonth(),
      cutoffDate.getUTCDate()
    ) - 7 * 60 * 60 * 1000
  );
}

async function ambilKartuBuku(
  bookIds: string[],
  userId?: string | null
): Promise<Map<string, BookItem>> {
  if (bookIds.length === 0) return new Map();

  const [rows, copyCounts, reviewCounts, queueCounts, userFavs] =
    await Promise.all([
      prisma.buku.findMany({
        where: { id: { in: bookIds } },
        select: catalogBookSelect,
      }),
      prisma.eksemplar.groupBy({
        by: ["buku_id", "status"],
        where: { buku_id: { in: bookIds }, deleted_at: null },
        _count: { _all: true },
      }),
      prisma.ulasan.groupBy({
        by: ["buku_id"],
        where: {
          buku_id: { in: bookIds },
          disembunyikan: false,
          dihapus_pada: null,
        },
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
      userId
        ? prisma.favorit.findMany({
            where: { pengguna_id: userId, buku_id: { in: bookIds } },
            select: { buku_id: true },
          })
        : Promise.resolve([]),
    ]);

  const copyCountByBook = new Map<
    string,
    { total: number; tersedia: number; direservasi: number }
  >();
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
  const favSet = new Set(userFavs.map((favorite) => favorite.buku_id));

  return new Map(
    rows.map((book) => {
      const copies = copyCountByBook.get(book.id) ?? {
        total: 0,
        tersedia: 0,
        direservasi: 0,
      };
      const reviews = reviewCountByBook.get(book.id);
      const item: BookItem = {
        id: book.id,
        slug: book.slug,
        judul: book.judul,
        penulis: book.penulis,
        penerbit: book.penerbit,
        tahun: book.tahun_terbit,
        isbn: book.isbn,
        nomor_panggil: book.nomor_panggil ?? "-",
        kode_ddc: book.status_ddc === "terverifikasi" ? book.kode_ddc : null,
        sinopsis: "",
        kategori_id: book.kategori_id,
        kategori_nama: book.kategori.nama,
        kategori_slug: book.kategori.slug,
        cover_url: book.cover_url,
        total_eksemplar: copies.total,
        eksemplar_tersedia: copies.tersedia,
        eksemplar_direservasi: copies.direservasi,
        jumlah_antrean: queueCountByBook.get(book.id) ?? 0,
        maks_antrean: copies.total <= 5 ? 3 : 5,
        rating_rata: reviews?.rata
          ? Number(reviews.rata.toFixed(1))
          : 0,
        jumlah_ulasan: reviews?.total ?? 0,
        is_favorit: favSet.has(book.id),
      };
      return [book.id, item];
    })
  );
}

export async function getHomepageDiscoveryData(
  userId?: string | null
): Promise<HomepageDiscoveryData> {
  const cutoff = batasPopularitasJakarta();
  const loanRows = await prisma.$queryRaw<LoanPopularityRow[]>`
    SELECT
      b."id" AS "bookId",
      b."judul" AS "title",
      COUNT(*) FILTER (WHERE p."tanggal_pinjam" >= ${cutoff})::int AS "recentLoans",
      COUNT(*)::int AS "totalLoans"
    FROM "pinjaman" AS p
    INNER JOIN "eksemplar" AS e ON e."id" = p."eksemplar_id"
    INNER JOIN "buku" AS b ON b."id" = e."buku_id"
    WHERE b."archived_at" IS NULL
      AND EXISTS (
        SELECT 1
        FROM "eksemplar" AS available_copy
        WHERE available_copy."buku_id" = b."id"
          AND available_copy."deleted_at" IS NULL
          AND available_copy."status" = 'tersedia'
      )
    GROUP BY b."id", b."judul"
    HAVING COUNT(*) FILTER (WHERE p."tanggal_pinjam" >= ${cutoff}) > 0
  `;

  const comparePopularity = (left: LoanPopularityRow, right: LoanPopularityRow) => {
    const byRecentLoans = right.recentLoans - left.recentLoans;
    if (byRecentLoans !== 0) return byRecentLoans;

    const byLifetimeLoans = right.totalLoans - left.totalLoans;
    if (byLifetimeLoans !== 0) return byLifetimeLoans;

    return left.title.localeCompare(right.title, "id") || left.bookId.localeCompare(right.bookId);
  };

  const rankedBooks = [...loanRows].sort(comparePopularity);
  const popularRows = rankedBooks.slice(0, 10);
  const popularBookIds = popularRows.map((row) => row.bookId);
  const booksById = await ambilKartuBuku(popularBookIds, userId);
  const popularBooks = popularBookIds
    .map((id) => booksById.get(id))
    .filter((book): book is BookItem => Boolean(book));

  const visibleReviews = await prisma.ulasan.findMany({
    where: {
      disembunyikan: false,
      dihapus_pada: null,
      rating: { gte: 4 },
      buku: { archived_at: null },
    },
    select: {
      id: true,
      rating: true,
      komentar: true,
      created_at: true,
      buku: { select: { id: true, judul: true, slug: true } },
      pengguna: { select: { nama_lengkap: true } },
    },
    orderBy: [{ rating: "desc" }, { created_at: "desc" }, { id: "asc" }],
    take: 60,
  });
  const featuredReviews = visibleReviews
    .filter((review) => review.komentar.trim().length >= 30)
    .sort(
      (left, right) =>
        right.rating - left.rating ||
        right.created_at.getTime() - left.created_at.getTime() ||
        left.id.localeCompare(right.id)
    )
    .slice(0, 10)
    .map((review) => ({
      id: review.id,
      rating: review.rating,
      komentar: review.komentar,
      namaPengulas: review.pengguna.nama_lengkap,
      createdAt: review.created_at.toISOString(),
      bukuJudul: review.buku.judul,
      bukuSlug: review.buku.slug,
    }));

  return {
    popularBookIds,
    popularBooks,
    featuredReviews,
  };
}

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
        _count: { select: { buku: { where: { archived_at: null } } } },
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
  ["bilik-public-catalog-categories-v2"],
  { revalidate: 300, tags: ["katalog"] }
);

const getCachedCatalogFirstPage = unstable_cache(
  async (
    limit: number,
    tersediaOnly: boolean,
    sort: "relevan" | "terbaru" | "az" | "za"
  ) => {
    const where: Prisma.BukuWhereInput = tersediaOnly
      ? {
          archived_at: null,
          eksemplar: { some: { deleted_at: null, status: "tersedia" } },
        }
      : { archived_at: null };
    const orderBy: Prisma.BukuOrderByWithRelationInput[] =
      sort === "az"
        ? [{ judul: "asc" }, { id: "asc" }]
        : sort === "za"
          ? [{ judul: "desc" }, { id: "desc" }]
          : [{ created_at: "desc" }, { id: "desc" }];

    return ambilHalamanBukuPublik(where, orderBy, limit);
  },
  ["bilik-public-catalog-first-page-v2"],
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
  kelasDdc?: string;
  kodeDdc?: string;
  tersediaOnly?: boolean;
  excludeIds?: string[];
  sort?: "relevan" | "terbaru" | "az" | "za";
  cursor?: string | null;
  limit?: number;
  userId?: string | null;
}

async function ambilHalamanBukuRelevan(
  params: {
    q: string;
    kategori: string;
    categoryFilterActive: boolean;
    penulis: string;
    kelasDdc: string;
    kodeDdc: string;
    tersediaOnly: boolean;
    excludeIds: string[];
    cursor: string | null;
    limit: number;
  },
  where: Prisma.BukuWhereInput
): Promise<{ books: CatalogBookRow[]; total: number }> {
  const filters: Prisma.Sql[] = [
    Prisma.sql`b."archived_at" IS NULL`,
    Prisma.sql`(
      position(s."q" in lower(b."judul")) > 0
      OR position(s."q" in lower(b."penulis")) > 0
      OR position(s."q" in lower(coalesce(b."isbn", ''))) > 0
    )`,
  ];

  if (params.categoryFilterActive) {
    filters.push(Prisma.sql`(
      lower(k."slug") = lower(${params.kategori})
      OR lower(k."nama") = lower(${params.kategori})
    )`);
  }
  if (params.penulis) {
    filters.push(
      Prisma.sql`position(lower(${params.penulis}) in lower(b."penulis")) > 0`
    );
  }
  if (params.kelasDdc) {
    filters.push(
      Prisma.sql`left(b."kode_ddc", length(${params.kelasDdc})) = ${params.kelasDdc}`
    );
  }
  if (params.kodeDdc) {
    filters.push(
      Prisma.sql`left(b."kode_ddc", length(${params.kodeDdc})) = ${params.kodeDdc}`
    );
  }
  if (params.kelasDdc || params.kodeDdc) {
    filters.push(Prisma.sql`b."status_ddc" = 'terverifikasi'`);
  }
  if (params.tersediaOnly) {
    filters.push(Prisma.sql`EXISTS (
      SELECT 1
      FROM "eksemplar" available_copy
      WHERE available_copy."buku_id" = b."id"
        AND available_copy."deleted_at" IS NULL
        AND available_copy."status" = 'tersedia'
    )`);
  }
  if (params.excludeIds.length > 0) {
    filters.push(
      Prisma.sql`b."id" NOT IN (${Prisma.join(params.excludeIds)})`
    );
  }

  const cursorFilter = params.cursor
    ? Prisma.sql`(
        c."id" IS NULL
        OR r."relevance_rank" > c."relevance_rank"
        OR (
          r."relevance_rank" = c."relevance_rank"
          AND (
            r."created_at" < c."created_at"
            OR (r."created_at" = c."created_at" AND r."id" < c."id")
          )
        )
      )`
    : Prisma.sql`TRUE`;

  const [rankedIds, total] = await Promise.all([
    prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      WITH search_term AS (
        SELECT lower(${params.q})::text AS "q"
      ),
      ranked AS (
        SELECT
          b."id",
          b."created_at",
          CASE
            WHEN lower(b."judul") = s."q" THEN 0
            WHEN left(lower(b."judul"), length(s."q")) = s."q" THEN 1
            WHEN position(s."q" in lower(b."judul")) > 0 THEN 2
            WHEN lower(b."penulis") = s."q" THEN 3
            WHEN left(lower(b."penulis"), length(s."q")) = s."q" THEN 4
            WHEN position(s."q" in lower(b."penulis")) > 0 THEN 5
            WHEN lower(coalesce(b."isbn", '')) = s."q" THEN 6
            ELSE 7
          END AS "relevance_rank"
        FROM "buku" b
        INNER JOIN "kategori" k ON k."id" = b."kategori_id"
        CROSS JOIN search_term s
        WHERE ${Prisma.join(filters, " AND ")}
      ),
      cursor_row AS (
        SELECT "id", "created_at", "relevance_rank"
        FROM ranked
        WHERE "id" = ${params.cursor}
      )
      SELECT r."id"
      FROM ranked r
      LEFT JOIN cursor_row c ON TRUE
      WHERE ${cursorFilter}
      ORDER BY r."relevance_rank" ASC, r."created_at" DESC, r."id" DESC
      LIMIT ${params.limit + 1}
    `),
    prisma.buku.count({ where }),
  ]);
  const orderedIds = rankedIds.map((row) => row.id);
  if (orderedIds.length === 0) return { books: [], total };

  const rows = await prisma.buku.findMany({
    where: { id: { in: orderedIds } },
    select: catalogBookSelect,
  });
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const books = orderedIds
    .map((id) => rowById.get(id))
    .filter((book): book is CatalogBookRow => Boolean(book));

  return { books, total };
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
  const categoryFilterActive = hasCategoryFilter(kategori);
  const penulis = (params.penulis || "").trim().slice(0, 100);
  const ddcFilters = parseDdcFilters(params.kelasDdc, params.kodeDdc);
  if (!ddcFilters.valid) {
    throw new Error(ddcFilters.message);
  }
  const kelasDdc = ddcFilters.kelasDdc ?? "";
  const kodeDdc = ddcFilters.kodeDdc ?? "";
  const excludeIds = (params.excludeIds || []).filter(Boolean).slice(0, 50);
  const limit = Math.min(Math.max(params.limit ?? 12, 1), 48);
  const cursor = params.cursor?.trim() || null;

  const where = {
    archived_at: null,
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
    ...(categoryFilterActive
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
    ...((kelasDdc || kodeDdc)
      ? {
          status_ddc: "terverifikasi" as const,
          AND: [
            ...(kelasDdc ? [{ kode_ddc: { startsWith: kelasDdc } }] : []),
            ...(kodeDdc ? [{ kode_ddc: { startsWith: kodeDdc } }] : []),
          ],
        }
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
    !q &&
    !categoryFilterActive &&
    !penulis &&
    !kelasDdc &&
    !kodeDdc &&
    excludeIds.length === 0 &&
    !cursor;
  const pageRequest =
    q && (params.sort ?? "relevan") === "relevan"
      ? ambilHalamanBukuRelevan(
          {
            q,
            kategori,
            categoryFilterActive,
            penulis,
            kelasDdc,
            kodeDdc,
            tersediaOnly: Boolean(params.tersediaOnly),
            excludeIds,
            cursor,
            limit,
          },
          where
        )
      : cacheablePage
        ? getCachedCatalogFirstPage(
            limit,
            Boolean(params.tersediaOnly),
            params.sort ?? "relevan"
          )
        : ambilHalamanBukuPublik(where, orderBy, limit, cursor);
  const [pageData, categories] = await Promise.all([
    pageRequest,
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
            where: {
              buku_id: { in: bookIds },
              disembunyikan: false,
              dihapus_pada: null,
            },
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
      kode_ddc: b.status_ddc === "terverifikasi" ? b.kode_ddc : null,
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
