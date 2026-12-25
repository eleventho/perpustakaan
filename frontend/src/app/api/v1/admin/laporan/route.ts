import { NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { ALASAN_LAPORAN_LABEL_MAP, formatKodeLaporan, type AlasanLaporanKey } from "@/lib/review-report";

export async function GET() {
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

    const [reports, pendingCount] = await Promise.all([
      prisma.laporanUlasan.findMany({
        orderBy: [{ status: "asc" }, { created_at: "desc" }],
        take: 60,
        include: {
          pelapor: {
            select: {
              id: true,
              nama_lengkap: true,
              nomor_induk: true,
            },
          },
          ulasan: {
            select: {
              id: true,
              rating: true,
              komentar: true,
              disembunyikan: true,
              buku: {
                select: {
                  id: true,
                  slug: true,
                  judul: true,
                  cover_url: true,
                },
              },
              _count: {
                select: { laporan: true },
              },
            },
          },
        },
      }),
      prisma.laporanUlasan.count({
        where: { status: "menunggu" },
      }),
    ]);

    return NextResponse.json({
      pending_count: pendingCount,
      data: reports.map((r) => ({
        id: r.id,
        kode_laporan: formatKodeLaporan(r.id, r.created_at),
        ulasan_id: r.ulasan_id,
        alasan: r.alasan,
        alasan_label: ALASAN_LAPORAN_LABEL_MAP[r.alasan as AlasanLaporanKey] ?? r.alasan,
        deskripsi: r.deskripsi,
        status: r.status,
        created_at: r.created_at.toISOString(),
        jumlah_laporan_ulasan: r.ulasan._count.laporan,
        pelapor: {
          id: r.pelapor.id,
          nama_lengkap: r.pelapor.nama_lengkap,
          nomor_induk: r.pelapor.nomor_induk,
        },
        buku: {
          id: r.ulasan.buku.id,
          judul: r.ulasan.buku.judul,
          cover_url: r.ulasan.buku.cover_url,
        },
        ulasan: {
          id: r.ulasan.id,
          rating: r.ulasan.rating,
          komentar: r.ulasan.komentar,
          disembunyikan: r.ulasan.disembunyikan,
        },
      })),
    });
  } catch (err) {
    console.error("Admin laporan GET error:", err);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memuat daftar laporan ulasan."
    );
  }
}
