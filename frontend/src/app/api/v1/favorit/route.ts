import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";

const toggleFavoritSchema = z.object({
  buku_id: z.string().min(1, "buku_id wajib diisi"),
});

export async function GET() {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const items = await prisma.favorit.findMany({
      where: { pengguna_id: sesi.pengguna.id },
      include: {
        buku: {
          include: {
            kategori: true,
            eksemplar: { where: { deleted_at: null }, select: { status: true } },
            ulasan: { select: { rating: true } },
          },
        },
      },
      orderBy: { created_at: "desc" },
    });

    const data = items.map((f) => {
      const b = f.buku;
      const totalEksemplar = b.eksemplar.length;
      const tersedia = b.eksemplar.filter((e) => e.status === "tersedia").length;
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
        kategori_nama: b.kategori.nama,
        kategori_slug: b.kategori.slug,
        cover_url: b.cover_url,
        total_eksemplar: totalEksemplar,
        eksemplar_tersedia: tersedia,
        rating_rata: ratingRata,
        jumlah_ulasan: jumlahUlasan,
        is_favorit: true,
        favorited_at: f.created_at.toISOString(),
      };
    });

    return NextResponse.json({ data });
  } catch (err) {
    console.error("Favorit GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat daftar favorit.");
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
