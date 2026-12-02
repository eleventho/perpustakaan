import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const q = (searchParams.get("q") || "").trim();
    const kategoriSlug = (searchParams.get("kategori") || "").trim();
    const sesi = await ambilSesiAktif();
    const userId = sesi?.pengguna.id ?? null;

    const [books, categories, userFavs] = await Promise.all([
      prisma.buku.findMany({
        where: {
          ...(q
            ? {
                OR: [
                  { judul: { contains: q, mode: "insensitive" } },
                  { penulis: { contains: q, mode: "insensitive" } },
                  { isbn: { contains: q, mode: "insensitive" } },
                ],
              }
            : {}),
          ...(kategoriSlug && kategoriSlug !== "semua"
            ? { kategori: { slug: kategoriSlug } }
            : {}),
        },
        include: {
          kategori: true,
          eksemplar: {
            where: { deleted_at: null },
            select: { id: true, status: true },
          },
          ulasan: {
            select: { rating: true },
          },
          reservasi: {
            where: { jenis: "antre", status: "menunggu" },
            select: { id: true },
          },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.kategori.findMany({
        include: {
          _count: { select: { buku: true } },
        },
        orderBy: { nama: "asc" },
      }),
      userId
        ? prisma.favorit.findMany({
            where: { pengguna_id: userId },
            select: { buku_id: true },
          })
        : Promise.resolve([]),
    ]);

    const favSet = new Set(userFavs.map((f) => f.buku_id));

    const data = books.map((b) => {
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
        sinopsis: b.sinopsis,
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

    return NextResponse.json({
      total: data.length,
      data,
      kategori: categories.map((k) => ({
        id: k.id,
        nama: k.nama,
        slug: k.slug,
        jumlah_judul: k._count.buku,
      })),
    });
  } catch (err) {
    console.error("Katalog GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat katalog buku.");
  }
}
