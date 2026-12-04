import { unstable_cache, revalidateTag } from "next/cache";
import { prisma } from "@/server/prisma";
import type { BookItem, CategoryItem } from "@/types/library";

const getCachedPublicCatalogRaw = unstable_cache(
  async (): Promise<{
    books: BookItem[];
    categories: CategoryItem[];
  }> => {
    const [books, categories] = await Promise.all([
      prisma.buku.findMany({
        select: {
          id: true,
          judul: true,
          penulis: true,
          penerbit: true,
          tahun_terbit: true,
          isbn: true,
          nomor_panggil: true,
          kategori_id: true,
          cover_url: true,
          kategori: { select: { nama: true, slug: true } },
          eksemplar: {
            where: { deleted_at: null },
            select: { id: true, status: true },
          },
          ulasan: { select: { rating: true } },
          reservasi: {
            where: { jenis: "antre", status: "menunggu" },
            select: { id: true },
          },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.kategori.findMany({
        select: {
          id: true,
          nama: true,
          slug: true,
          _count: { select: { buku: true } },
        },
        orderBy: { nama: "asc" },
      }),
    ]);

    const mappedBooks: BookItem[] = books.map((b) => {
      const totalEksemplar = b.eksemplar.length;
      const tersedia = b.eksemplar.filter((e) => e.status === "tersedia").length;
      const direservasi = b.eksemplar.filter((e) => e.status === "direservasi").length;
      const jumlahUlasan = b.ulasan.length;
      const ratingRata =
        jumlahUlasan > 0
          ? Number((b.ulasan.reduce((acc, u) => acc + u.rating, 0) / jumlahUlasan).toFixed(1))
          : 0;

      return {
        id: b.id,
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
        total_eksemplar: totalEksemplar,
        eksemplar_tersedia: tersedia,
        eksemplar_direservasi: direservasi,
        jumlah_antrean: b.reservasi.length,
        maks_antrean: totalEksemplar <= 5 ? 3 : 5,
        rating_rata: ratingRata,
        jumlah_ulasan: jumlahUlasan,
        is_favorit: false,
      };
    });

    return {
      books: mappedBooks,
      categories: categories.map((k) => ({
        id: k.id,
        nama: k.nama,
        slug: k.slug,
        jumlah_judul: k._count.buku,
      })),
    };
  },
  ["bilik-public-catalog"],
  { revalidate: 60, tags: ["katalog"] }
);

export function invalidateCatalogCache() {
  try {
    revalidateTag("katalog", "max");
  } catch {
    // Abaikan jika dipanggil di luar konteks request Next.js (mis. unit test)
  }
}

export async function getCatalogData(userId?: string | null): Promise<{
  books: BookItem[];
  categories: CategoryItem[];
}> {
  const [publicCatalog, userFavs] = await Promise.all([
    getCachedPublicCatalogRaw(),
    userId
      ? prisma.favorit.findMany({
          where: { pengguna_id: userId },
          select: { buku_id: true },
        })
      : Promise.resolve([]),
  ]);

  if (userFavs.length === 0) {
    return publicCatalog;
  }

  const favSet = new Set(userFavs.map((f) => f.buku_id));
  return {
    books: publicCatalog.books.map((b) => ({
      ...b,
      is_favorit: favSet.has(b.id),
    })),
    categories: publicCatalog.categories,
  };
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

  const orderBy =
    params.sort === "az"
      ? [{ judul: "asc" as const }, { id: "asc" as const }]
      : params.sort === "za"
        ? [{ judul: "desc" as const }, { id: "desc" as const }]
        : [{ created_at: "desc" as const }, { id: "desc" as const }];

  const [rawBooks, total, publicCatalog] = await Promise.all([
    prisma.buku.findMany({
      where,
      select: {
        id: true,
        judul: true,
        penulis: true,
        penerbit: true,
        tahun_terbit: true,
        isbn: true,
        nomor_panggil: true,
        kategori_id: true,
        cover_url: true,
        kategori: { select: { nama: true, slug: true } },
        eksemplar: {
          where: { deleted_at: null },
          select: { id: true, status: true },
        },
        ulasan: { select: { rating: true } },
        reservasi: {
          where: { jenis: "antre", status: "menunggu" },
          select: { id: true },
        },
      },
      orderBy,
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    }),
    prisma.buku.count({ where }),
    getCachedPublicCatalogRaw(),
  ]);

  const hasMore = rawBooks.length > limit;
  const sliced = hasMore ? rawBooks.slice(0, limit) : rawBooks;
  const nextCursor = hasMore && sliced.length > 0 ? sliced[sliced.length - 1].id : null;

  const userFavs =
    params.userId && sliced.length > 0
      ? await prisma.favorit.findMany({
          where: {
            pengguna_id: params.userId,
            buku_id: { in: sliced.map((b) => b.id) },
          },
          select: { buku_id: true },
        })
      : [];

  const favSet = new Set(userFavs.map((f) => f.buku_id));

  const mappedBooks: BookItem[] = sliced.map((b) => {
    const totalEksemplar = b.eksemplar.length;
    const tersedia = b.eksemplar.filter((e) => e.status === "tersedia").length;
    const direservasi = b.eksemplar.filter((e) => e.status === "direservasi").length;
    const jumlahUlasan = b.ulasan.length;
    const ratingRata =
      jumlahUlasan > 0
        ? Number((b.ulasan.reduce((acc, u) => acc + u.rating, 0) / jumlahUlasan).toFixed(1))
        : 0;

    return {
      id: b.id,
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
      total_eksemplar: totalEksemplar,
      eksemplar_tersedia: tersedia,
      eksemplar_direservasi: direservasi,
      jumlah_antrean: b.reservasi.length,
      maks_antrean: totalEksemplar <= 5 ? 3 : 5,
      rating_rata: ratingRata,
      jumlah_ulasan: jumlahUlasan,
      is_favorit: favSet.has(b.id),
    };
  });

  return {
    books: mappedBooks,
    categories: publicCatalog.categories,
    total,
    nextCursor,
    hasMore,
  };
}
