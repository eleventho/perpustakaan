import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { keteranganWarga } from "@/lib/pengguna";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug: pengenalBuku } = await context.params;
    const sesi = await ambilSesiAktif();
    const userId = sesi?.pengguna.id ?? null;

    const buku = await prisma.buku.findFirst({
      where: {
        archived_at: null,
        ...(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(pengenalBuku)
          ? { id: pengenalBuku }
          : { slug: pengenalBuku }),
      },
      include: {
        kategori: true,
        eksemplar: {
          where: { deleted_at: null },
          orderBy: { kode_barcode: "asc" },
        },
        ulasan: {
          where: { disembunyikan: false, dihapus_pada: null },
          include: {
            pengguna: {
              select: {
                id: true,
                nama_lengkap: true,
                jabatan: true,
                kelas: true,
                jurusan: true,
                foto_url: true,
              },
            },
          },
          orderBy: { created_at: "desc" },
        },
        reservasi: {
          where: { jenis: "antre", status: "menunggu" },
          orderBy: { created_at: "asc" },
          select: { id: true, pengguna_id: true },
        },
      },
    });

    if (!buku) {
      return problemResponse(404, "BOOK_NOT_FOUND", "Buku Tidak Ditemukan", "Koleksi buku tidak ditemukan.");
    }

    const totalEksemplar = buku.eksemplar.length;
    const tersedia = buku.eksemplar.filter((e) => e.status === "tersedia").length;
    const direservasi = buku.eksemplar.filter((e) => e.status === "direservasi").length;
    const jumlahUlasan = buku.ulasan.length;
    const ratingRata =
      jumlahUlasan > 0
        ? Number((buku.ulasan.reduce((acc, u) => acc + u.rating, 0) / jumlahUlasan).toFixed(1))
        : 0;

    let isFavorit = false;
    let posisiAntreanUser: number | null = null;

    if (userId) {
      const fav = await prisma.favorit.findUnique({
        where: { pengguna_id_buku_id: { pengguna_id: userId, buku_id: buku.id } },
      });
      isFavorit = !!fav;
      const idx = buku.reservasi.findIndex((r) => r.pengguna_id === userId);
      if (idx !== -1) posisiAntreanUser = idx + 1;
    }

    return NextResponse.json({
      data: {
        id: buku.id,
        slug: buku.slug,
        judul: buku.judul,
        penulis: buku.penulis,
        penerbit: buku.penerbit,
        tahun: buku.tahun_terbit,
        isbn: buku.isbn,
        nomor_panggil: buku.nomor_panggil ?? "-",
        kode_ddc: buku.status_ddc === "terverifikasi" ? buku.kode_ddc : null,
        sinopsis: buku.sinopsis,
        kategori_id: buku.kategori_id,
        kategori_nama: buku.kategori.nama,
        kategori_slug: buku.kategori.slug,
        cover_url: buku.cover_url,
        total_eksemplar: totalEksemplar,
        eksemplar_tersedia: tersedia,
        eksemplar_direservasi: direservasi,
        jumlah_antrean: buku.reservasi.length,
        maks_antrean: totalEksemplar <= 5 ? 3 : 5,
        rating_rata: ratingRata,
        jumlah_ulasan: jumlahUlasan,
        is_favorit: isFavorit,
        posisi_antrean_user: posisiAntreanUser,
        eksemplar: buku.eksemplar.map((e) => ({
          id: e.id,
          kode_barcode: e.kode_barcode,
          lokasi_rak: e.lokasi_rak,
          status: e.status,
        })),
        ulasan: buku.ulasan.map((u) => ({
          id: u.id,
          pengguna_id: u.pengguna_id,
          nama_pengulas: u.pengguna.nama_lengkap,
          foto_pengulas: u.pengguna.foto_url ?? null,
          kelas_atau_unit: keteranganWarga(u.pengguna),
          rating: u.rating,
          komentar: u.komentar,
          tanggal: u.created_at.toISOString(),
        })),
      },
    });
  } catch (err) {
    console.error("Buku detail GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat detail buku.");
  }
}
