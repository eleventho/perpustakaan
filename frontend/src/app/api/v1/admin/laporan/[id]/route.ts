import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { keteranganWarga } from "@/lib/pengguna";
import {
  ALASAN_LAPORAN_LABEL_MAP,
  formatKodeLaporan,
  type AlasanLaporanKey,
} from "@/lib/review-report";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth && auth.error) {
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    const { id } = await context.params;
    const laporan = await prisma.laporanUlasan.findUnique({
      where: { id },
      include: {
        ulasan: {
          include: {
            pengguna: {
              select: {
                id: true,
                nama_lengkap: true,
                nomor_induk: true,
                jabatan: true,
                kelas: true,
                jurusan: true,
                foto_url: true,
                blokir_ulasan_hingga: true,
              },
            },
            buku: {
              select: {
                id: true,
                slug: true,
                judul: true,
                penulis: true,
                isbn: true,
                nomor_panggil: true,
                cover_url: true,
                eksemplar: {
                  where: { deleted_at: null },
                  orderBy: { kode_barcode: "asc" },
                  take: 1,
                  select: { kode_barcode: true },
                },
              },
            },
            laporan: {
              orderBy: { created_at: "desc" },
              include: {
                pelapor: {
                  select: {
                    id: true,
                    nama_lengkap: true,
                    nomor_induk: true,
                    jabatan: true,
                    kelas: true,
                    jurusan: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!laporan) {
      return problemResponse(
        404,
        "REPORT_NOT_FOUND",
        "Laporan Tidak Ditemukan",
        "Laporan ulasan tidak ditemukan atau ulasan terkait telah dihapus."
      );
    }

    const riwayatDisembunyikanCount = await prisma.ulasan.count({
      where: {
        pengguna_id: laporan.ulasan.pengguna_id,
        disembunyikan: true,
      },
    });

    return NextResponse.json({
      data: {
        id: laporan.id,
        kode_laporan: formatKodeLaporan(laporan.id, laporan.created_at),
        status: laporan.status,
        catatan_admin: laporan.catatan_admin,
        created_at: laporan.created_at.toISOString(),
        buku: {
          id: laporan.ulasan.buku.id,
          judul: laporan.ulasan.buku.judul,
          penulis: laporan.ulasan.buku.penulis,
          isbn: laporan.ulasan.buku.isbn,
          nomor_panggil: laporan.ulasan.buku.nomor_panggil,
          kode_eksemplar_contoh: laporan.ulasan.buku.eksemplar[0]?.kode_barcode ?? null,
          cover_url: laporan.ulasan.buku.cover_url,
        },
        ulasan: {
          id: laporan.ulasan.id,
          rating: laporan.ulasan.rating,
          komentar: laporan.ulasan.komentar,
          disembunyikan: laporan.ulasan.disembunyikan,
          created_at: laporan.ulasan.created_at.toISOString(),
          pembuat: {
            id: laporan.ulasan.pengguna.id,
            nama_lengkap: laporan.ulasan.pengguna.nama_lengkap,
            nomor_induk: laporan.ulasan.pengguna.nomor_induk,
            keterangan_warga: keteranganWarga(laporan.ulasan.pengguna),
            foto_url: laporan.ulasan.pengguna.foto_url,
            blokir_ulasan_hingga:
              laporan.ulasan.pengguna.blokir_ulasan_hingga?.toISOString() ?? null,
            riwayat_disembunyikan_count: riwayatDisembunyikanCount,
          },
        },
        daftar_laporan: laporan.ulasan.laporan.map((item) => ({
          id: item.id,
          kode_laporan: formatKodeLaporan(item.id, item.created_at),
          alasan: item.alasan,
          alasan_label:
            ALASAN_LAPORAN_LABEL_MAP[item.alasan as AlasanLaporanKey] ?? item.alasan,
          deskripsi: item.deskripsi,
          status: item.status,
          created_at: item.created_at.toISOString(),
          pelapor: {
            ...item.pelapor,
            keterangan_warga: keteranganWarga(item.pelapor),
          },
        })),
      },
    });
  } catch (err) {
    console.error("Admin laporan detail GET error:", err);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memuat detail laporan ulasan."
    );
  }
}
