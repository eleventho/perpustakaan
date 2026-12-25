import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";

const toggleFavoritSchema = z.object({
  buku_id: z.string().min(1, "buku_id wajib diisi"),
});

export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  let outcome = "error";
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      outcome = "unauthorized";
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const params = request.nextUrl.searchParams;
    const pageValue = Number(params.get("page") || "1");
    const limitValue = Number(params.get("limit") || "10");
    const page =
      Number.isSafeInteger(pageValue) && pageValue > 0 ? Math.min(pageValue, 10000) : 1;
    const limit =
      Number.isSafeInteger(limitValue) && limitValue > 0
        ? Math.min(limitValue, 100)
        : 10;
    const sort = params.get("sort") === "terlama" ? "asc" : "desc";
    const where = { pengguna_id: sesi.pengguna.id };
    const [items, total] = await Promise.all([
      prisma.favorit.findMany({
        where,
        select: {
          created_at: true,
          buku_id: true,
          buku: {
            select: {
              id: true,
              slug: true,
              judul: true,
              penulis: true,
              penerbit: true,
              tahun_terbit: true,
              isbn: true,
              cover_url: true,
              kategori: { select: { nama: true, slug: true } },
            },
          },
        },
        orderBy: [{ created_at: sort }, { id: sort }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.favorit.count({ where }),
    ]);
    const bookIds = items.map((item) => item.buku_id);
    const [copyCounts, reviewCounts] =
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
          ])
        : [[], []];
    const copyCountByBook = new Map<string, { total: number; tersedia: number }>();
    for (const count of copyCounts) {
      const current = copyCountByBook.get(count.buku_id) ?? { total: 0, tersedia: 0 };
      current.total += count._count._all;
      if (count.status === "tersedia") current.tersedia += count._count._all;
      copyCountByBook.set(count.buku_id, current);
    }
    const reviewCountByBook = new Map(
      reviewCounts.map((count) => [
        count.buku_id,
        { total: count._count._all, rata: count._avg.rating },
      ])
    );

    const data = items.map((f) => {
      const b = f.buku;
      const copies = copyCountByBook.get(b.id) ?? { total: 0, tersedia: 0 };
      const reviews = reviewCountByBook.get(b.id);
      const jumlahUlasan = reviews?.total ?? 0;
      const ratingRata = reviews?.rata ? Number(reviews.rata.toFixed(1)) : 0;
      return {
        id: b.id,
        slug: b.slug,
        judul: b.judul,
        penulis: b.penulis,
        penerbit: b.penerbit,
        tahun: b.tahun_terbit,
        isbn: b.isbn,
        kategori_nama: b.kategori.nama,
        kategori_slug: b.kategori.slug,
        cover_url: b.cover_url,
        total_eksemplar: copies.total,
        eksemplar_tersedia: copies.tersedia,
        rating_rata: ratingRata,
        jumlah_ulasan: jumlahUlasan,
        is_favorit: true,
        favorited_at: f.created_at.toISOString(),
      };
    });

    outcome = "success";
    return NextResponse.json({
      data,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (err) {
    console.error("Favorit GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat daftar favorit.");
  } finally {
    metric("favorit.list", 1, { outcome });
    metric("favorit.list.duration_ms", performance.now() - startedAt, { outcome });
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk untuk mengelola favorit.");
    }

    const body = await request.json();
    const parsed = toggleFavoritSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "buku_id wajib diisi.");
    }

    const { buku_id } = parsed.data;
    const existing = await prisma.favorit.findUnique({
      where: {
        pengguna_id_buku_id: {
          pengguna_id: sesi.pengguna.id,
          buku_id,
        },
      },
    });

    if (existing) {
      await prisma.favorit.delete({ where: { id: existing.id } });
      return NextResponse.json({ is_favorit: false });
    } else {
      await prisma.favorit.create({
        data: {
          pengguna_id: sesi.pengguna.id,
          buku_id,
        },
      });
      return NextResponse.json({ is_favorit: true }, { status: 201 });
    }
  } catch (err) {
    console.error("Favorit POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui favorit.");
  }
}
