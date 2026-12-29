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
import { bacaSnapshotUlasan } from "@/server/ulasan-snapshot";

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
        pelapor: {
          select: {
            id: true,
            nama_lengkap: true,
            nomor_induk: true,
            jabatan: true,
            kelas: true,
            jurusan: true,
            blokir_laporan_ulasan_hingga: true,
          },
        },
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
                blokir_laporan_ulasan_hingga: true,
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

    const snapshot = bacaSnapshotUlasan(laporan.ulasan_snapshot);
    const ulasan = laporan.ulasan;
    const buku = ulasan?.buku ?? snapshot?.buku;
    const pembuat = ulasan?.pengguna ?? snapshot?.pembuat;
    if (!buku || !pembuat) {
      return problemResponse(
        500,
        "REPORT_SNAPSHOT_MISSING",
        "Riwayat Laporan Tidak Lengkap",
        "Data snapshot ulasan pada laporan ini tidak tersedia."
      );
    }

    const [riwayatDisembunyikanCount, jumlahPeringatanPelapor] = await Promise.all([
      ulasan
        ? prisma.ulasan.count({
            where: {
              pengguna_id: ulasan.pengguna_id,
              disembunyikan: true,
            },
          })
        : Promise.resolve(0),
      prisma.logAudit.count({
        where: {
          tabel: "pengguna",
          entitas_id: laporan.pelapor_id,
          aksi: { in: ["peringatan_pelapor_ulasan", "pembatasan_pelaporan_ulasan"] },
        },
      }),
    ]);
    const daftarLaporan = ulasan?.laporan ?? [
      {
        ...laporan,
        pelapor: laporan.pelapor,
      },
    ];

    return NextResponse.json({
      data: {
        id: laporan.id,
        kode_laporan: formatKodeLaporan(laporan.id, laporan.created_at),
        status: laporan.status,
        catatan_admin: laporan.catatan_admin,
        created_at: laporan.created_at.toISOString(),
        pelapor: {
          id: laporan.pelapor.id,
          nama_lengkap: laporan.pelapor.nama_lengkap,
          nomor_induk: laporan.pelapor.nomor_induk,
          blokir_laporan_ulasan_hingga:
            laporan.pelapor.blokir_laporan_ulasan_hingga?.toISOString() ?? null,
          jumlah_tindakan_sebelumnya: jumlahPeringatanPelapor,
        },
        buku: {
          id: buku.id,
          slug: buku.slug,
          judul: buku.judul,
          penulis: buku.penulis,
          isbn: buku.isbn,
          nomor_panggil: buku.nomor_panggil,
          kode_eksemplar_contoh: ulasan?.buku.eksemplar[0]?.kode_barcode ?? null,
          cover_url: buku.cover_url,
        },
        ulasan: {
          id: ulasan?.id ?? snapshot?.ulasan.id ?? "",
          rating: snapshot?.ulasan.rating ?? ulasan?.rating ?? 0,
          komentar: snapshot?.ulasan.komentar ?? ulasan?.komentar ?? "Ulasan telah dihapus.",
          disembunyikan: ulasan?.disembunyikan ?? true,
          dihapus: !ulasan,
          created_at: snapshot?.ulasan.created_at ?? ulasan?.created_at.toISOString() ?? laporan.created_at.toISOString(),
          pembuat: {
            id: pembuat.id,
            nama_lengkap: pembuat.nama_lengkap,
            nomor_induk: pembuat.nomor_induk,
            keterangan_warga: keteranganWarga(pembuat),
            foto_url: pembuat.foto_url,
            blokir_ulasan_hingga:
              (ulasan?.pengguna.blokir_ulasan_hingga ?? null)?.toISOString() ?? null,
            riwayat_disembunyikan_count: riwayatDisembunyikanCount,
          },
        },
        daftar_laporan: daftarLaporan.map((item) => ({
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
