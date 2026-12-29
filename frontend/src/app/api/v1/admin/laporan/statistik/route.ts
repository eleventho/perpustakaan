import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { keteranganWarga } from "@/lib/pengguna";
import { buatRentangTanggalJakarta } from "@/server/date-range";

function tanggalJakarta(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function rentangTanggal(request: NextRequest) {
  const now = new Date();
  const defaultSampai = tanggalJakarta(now);
  const defaultDari = tanggalJakarta(new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000));
  const dari = request.nextUrl.searchParams.get("dari") ?? defaultDari;
  const sampai = request.nextUrl.searchParams.get("sampai") ?? defaultSampai;

  const rentang = buatRentangTanggalJakarta(dari, sampai);
  if (!rentang?.mulai || !rentang.selesaiEksklusif) return null;
  return { dari, sampai, mulai: rentang.mulai, selesaiEksklusif: rentang.selesaiEksklusif };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth && auth.error) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const rentang = rentangTanggal(request);
    if (!rentang) {
      return problemResponse(
        422,
        "PERIODE_TIDAK_VALID",
        "Periode Tidak Valid",
        "Masukkan tanggal awal dan akhir yang benar. Tanggal awal tidak boleh melewati tanggal akhir."
      );
    }
    const { dari, sampai, mulai, selesaiEksklusif } = rentang;
    const sekarang = new Date();
    const pinjamanPeriode = { tanggal_pinjam: { gte: mulai, lt: selesaiEksklusif } };
    const ulasanPeriode = {
      created_at: { gte: mulai, lt: selesaiEksklusif },
      disembunyikan: false,
      dihapus_pada: null,
    };
    const laporanPeriode = { created_at: { gte: mulai, lt: selesaiEksklusif } };

    const [
      pinjamanPerStatus,
      jumlahReservasiKedaluwarsa,
      kelompokEksemplarPinjaman,
      inventarisPerStatus,
      eksemplarBermasalah,
      jumlahEksemplarPerBuku,
      pinjamanTerbaru,
      sesiOpname,
      totalWarga,
      jumlahWargaDiblokir,
      daftarWargaDiblokir,
      peminjamTeratas,
      dendaBelumLunas,
      dendaLunasPeriode,
      penunggakAktif,
      ulasanPeriodeAggregate,
      distribusiRating,
      laporanMenunggu,
      laporanPerStatus,
      jumlahUlasanTayang,
      jumlahUlasanTersembunyi,
      jumlahUlasanDiarsipkan,
    ] = await Promise.all([
      prisma.pinjaman.groupBy({
        by: ["status"],
        where: pinjamanPeriode,
        _count: { _all: true },
      }),
      prisma.reservasi.count({
        where: {
          status: "kedaluwarsa",
          created_at: { gte: mulai, lt: selesaiEksklusif },
        },
      }),
      prisma.pinjaman.groupBy({
        by: ["eksemplar_id"],
        where: pinjamanPeriode,
        _count: { _all: true },
      }),
      prisma.eksemplar.groupBy({
        by: ["status"],
        where: { deleted_at: null },
        _count: { _all: true },
      }),
      prisma.eksemplar.findMany({
        where: { deleted_at: null, status: { in: ["rusak", "hilang"] } },
        orderBy: { kode_barcode: "asc" },
        take: 100,
        select: {
          id: true,
          kode_barcode: true,
          lokasi_rak: true,
          status: true,
          buku: { select: { judul: true } },
        },
      }),
      prisma.eksemplar.groupBy({
        by: ["buku_id"],
        where: { deleted_at: null },
        _count: { _all: true },
      }),
      prisma.pinjaman.groupBy({
        by: ["eksemplar_id"],
        where: { tanggal_pinjam: { gte: new Date(sekarang.getTime() - 90 * 24 * 60 * 60 * 1000) } },
      }),
      prisma.opnameSesi.findMany({
        orderBy: { dibuat_pada: "desc" },
        take: 10,
        select: {
          id: true,
          kode_sesi: true,
          judul: true,
          status: true,
          dibuat_pada: true,
          petugas: { select: { nama_lengkap: true } },
          detail: { select: { sudah_dipindai: true, status_fisik_temuan: true } },
        },
      }),
      prisma.pengguna.count({
        where: { deleted_at: null, peran: { has: "warga" } },
      }),
      prisma.pengguna.count({
        where: {
          deleted_at: null,
          peran: { has: "warga" },
          OR: [
            { status_blokir: "blokir_permanen" },
            { status_blokir: "blokir_sementara", blokir_hingga: { gt: sekarang } },
          ],
        },
      }),
      prisma.pengguna.findMany({
        where: {
          deleted_at: null,
          peran: { has: "warga" },
          OR: [
            { status_blokir: "blokir_permanen" },
            { status_blokir: "blokir_sementara", blokir_hingga: { gt: sekarang } },
          ],
        },
        orderBy: { nama_lengkap: "asc" },
        take: 100,
        select: {
          id: true,
          nama_lengkap: true,
          nomor_induk: true,
          jabatan: true,
          kelas: true,
          jurusan: true,
          status_blokir: true,
          blokir_hingga: true,
        },
      }),
      prisma.pinjaman.groupBy({
        by: ["pengguna_id"],
        where: pinjamanPeriode,
        _count: { _all: true },
        orderBy: { _count: { pengguna_id: "desc" } },
        take: 10,
      }),
      prisma.denda.aggregate({
        where: { status: "belum_lunas" },
        _count: { _all: true },
        _sum: { nominal: true },
      }),
      prisma.denda.aggregate({
        where: {
          status: "lunas",
          dilunasi_pada: { gte: mulai, lt: selesaiEksklusif },
        },
        _count: { _all: true },
        _sum: { nominal: true },
      }),
      prisma.denda.findMany({
        where: { status: "belum_lunas" },
        orderBy: { nominal: "desc" },
        take: 100,
        include: {
          pengguna: { select: { id: true, nama_lengkap: true, nomor_induk: true } },
          pinjaman: {
            select: {
              tanggal_jatuh_tempo: true,
              eksemplar: { select: { buku: { select: { judul: true } } } },
            },
          },
        },
      }),
      prisma.ulasan.aggregate({
        where: ulasanPeriode,
        _count: { _all: true },
        _avg: { rating: true },
      }),
      prisma.ulasan.groupBy({
        by: ["rating"],
        where: ulasanPeriode,
        _count: { _all: true },
      }),
      prisma.laporanUlasan.count({ where: { status: "menunggu" } }),
      prisma.laporanUlasan.groupBy({
        by: ["status"],
        where: laporanPeriode,
        _count: { _all: true },
      }),
      prisma.ulasan.count({ where: { dihapus_pada: null, disembunyikan: false } }),
      prisma.ulasan.count({ where: { dihapus_pada: null, disembunyikan: true } }),
      prisma.ulasan.count({ where: { dihapus_pada: { not: null } } }),
    ]);

    const statusPinjaman = new Map(
      pinjamanPerStatus.map((item) => [item.status, item._count._all])
    );
    const statusEksemplar = new Map(
      inventarisPerStatus.map((item) => [item.status, item._count._all])
    );
    const laporanStatus = new Map(
      laporanPerStatus.map((item) => [item.status, item._count._all])
    );

    const peminjamanPerEksemplar = new Map(
      kelompokEksemplarPinjaman.map((item) => [item.eksemplar_id, item._count._all])
    );
    const bukuPalingSeringDipinjam = await prisma.eksemplar.findMany({
      where: { id: { in: Array.from(peminjamanPerEksemplar.keys()) } },
      select: { id: true, buku: { select: { id: true, judul: true, penulis: true } } },
    });
    const pinjamanPerBuku = new Map<string, { judul: string; penulis: string; total: number }>();
    for (const eksemplar of bukuPalingSeringDipinjam) {
      const current = pinjamanPerBuku.get(eksemplar.buku.id);
      const totalEksemplar = peminjamanPerEksemplar.get(eksemplar.id) ?? 0;
      pinjamanPerBuku.set(eksemplar.buku.id, {
        judul: eksemplar.buku.judul,
        penulis: eksemplar.buku.penulis,
        total: (current?.total ?? 0) + totalEksemplar,
      });
    }
    const topBuku = Array.from(pinjamanPerBuku.entries())
      .map(([buku_id, item]) => ({
        buku_id,
        judul: item.judul,
        penulis: item.penulis,
        total_pinjam: item.total,
      }))
      .sort((a, b) => b.total_pinjam - a.total_pinjam)
      .slice(0, 10);

    const penggunaTeratas = await prisma.pengguna.findMany({
      where: { id: { in: peminjamTeratas.map((item) => item.pengguna_id) } },
      select: {
        id: true,
        nama_lengkap: true,
        nomor_induk: true,
        jabatan: true,
        kelas: true,
        jurusan: true,
      },
    });
    const penggunaMap = new Map(penggunaTeratas.map((item) => [item.id, item]));
    const topPeminjam = peminjamTeratas.flatMap((item) => {
      const pengguna = penggunaMap.get(item.pengguna_id);
      return pengguna
        ? [{
            pengguna_id: pengguna.id,
            nama_lengkap: pengguna.nama_lengkap,
            nomor_induk: pengguna.nomor_induk,
            keterangan_warga: keteranganWarga(pengguna),
            total_pinjam: item._count._all,
          }]
        : [];
    });

    const eksemplarBaruDipinjam = await prisma.eksemplar.findMany({
      where: { id: { in: pinjamanTerbaru.map((item) => item.eksemplar_id) } },
      select: { buku_id: true },
    });
    const jumlahBukuTerpinjam = new Set(eksemplarBaruDipinjam.map((item) => item.buku_id));
    const jumlahEksemplarPerBukuMap = new Map(
      jumlahEksemplarPerBuku.map((item) => [item.buku_id, item._count._all])
    );
    const kandidatDeadStock = Array.from(jumlahEksemplarPerBukuMap.keys()).filter(
      (id) => !jumlahBukuTerpinjam.has(id)
    );
    const bukuDeadStock = await prisma.buku.findMany({
      where: { id: { in: kandidatDeadStock } },
      select: { id: true, judul: true, penulis: true },
    });
    const deadStock = bukuDeadStock
      .map((buku) => ({
        buku_id: buku.id,
        judul: buku.judul,
        penulis: buku.penulis,
        total_eksemplar: jumlahEksemplarPerBukuMap.get(buku.id) ?? 0,
      }))
      .sort((a, b) => b.total_eksemplar - a.total_eksemplar)
      .slice(0, 20);

    const statusJumlah = {
      total: inventarisPerStatus.reduce((total, item) => total + item._count._all, 0),
      tersedia: statusEksemplar.get("tersedia") ?? 0,
      direservasi: statusEksemplar.get("direservasi") ?? 0,
      dipinjam: statusEksemplar.get("dipinjam") ?? 0,
      rusak: statusEksemplar.get("rusak") ?? 0,
      hilang: statusEksemplar.get("hilang") ?? 0,
    };

    const peminjamAktif = daftarWargaDiblokir.map((item) => ({
      id: item.id,
      nama_lengkap: item.nama_lengkap,
      nomor_induk: item.nomor_induk,
      keterangan_warga: keteranganWarga(item),
      status_blokir:
        item.blokir_hingga && item.blokir_hingga > sekarang
          ? `${item.status_blokir} hingga ${item.blokir_hingga.toISOString()}`
          : item.status_blokir,
    }));

    const distribusiRatingMap = new Map(
      distribusiRating.map((item) => [item.rating, item._count._all])
    );
    const ratingRata = ulasanPeriodeAggregate._avg.rating;

    return NextResponse.json({
      periode: { dari, sampai },
      sirkulasi: {
        total_pinjaman: Array.from(statusPinjaman.values()).reduce((a, b) => a + b, 0),
        aktif: statusPinjaman.get("aktif") ?? 0,
        terlambat: statusPinjaman.get("terlambat") ?? 0,
        selesai: statusPinjaman.get("selesai") ?? 0,
        reservasi_kedaluwarsa: jumlahReservasiKedaluwarsa,
        top_buku: topBuku,
      },
      inventaris: {
        status_eksemplar: statusJumlah,
        eksemplar_bermasalah: eksemplarBermasalah.map((item) => ({
          id: item.id,
          kode_barcode: item.kode_barcode,
          judul: item.buku.judul,
          lokasi_rak: item.lokasi_rak,
          status: item.status,
        })),
        dead_stock: deadStock,
        ringkasan_opname: sesiOpname.map((item) => ({
          id: item.id,
          kode_sesi: item.kode_sesi,
          judul: item.judul,
          status: item.status,
          petugas: item.petugas.nama_lengkap,
          dibuat_pada: item.dibuat_pada.toISOString(),
          total_item: item.detail.length,
          sudah_dipindai: item.detail.filter((detail) => detail.sudah_dipindai).length,
          temuan_rusak: item.detail.filter((detail) => detail.status_fisik_temuan === "rusak").length,
          temuan_hilang: item.detail.filter((detail) => detail.status_fisik_temuan === "hilang").length,
        })),
      },
      keanggotaan: {
        total_warga: totalWarga,
        total_diblokir: jumlahWargaDiblokir,
        daftar_diblokir: peminjamAktif,
        top_peminjam: topPeminjam,
      },
      denda: {
        belum_lunas_count: dendaBelumLunas._count._all,
        belum_lunas_nominal: dendaBelumLunas._sum.nominal ?? 0,
        lunas_count: dendaLunasPeriode._count._all,
        lunas_nominal: dendaLunasPeriode._sum.nominal ?? 0,
        penunggak_aktif: penunggakAktif.map((item) => ({
          id: item.id,
          nama_lengkap: item.pengguna.nama_lengkap,
          nomor_induk: item.pengguna.nomor_induk,
          judul_buku: item.pinjaman.eksemplar.buku.judul,
          hari_terlambat: Math.max(
            0,
            Math.ceil((sekarang.getTime() - item.pinjaman.tanggal_jatuh_tempo.getTime()) / (24 * 60 * 60 * 1000))
          ),
          nominal: item.nominal,
        })),
      },
      ulasan: {
        total_ulasan_periode: ulasanPeriodeAggregate._count._all,
        rata_rating: ratingRata === null ? 0 : Number(ratingRata.toFixed(1)),
        total_tayang: jumlahUlasanTayang,
        total_disembunyikan: jumlahUlasanTersembunyi,
        total_diarsipkan: jumlahUlasanDiarsipkan,
        distribusi_rating: [1, 2, 3, 4, 5].map((nilai) => ({
          rating: nilai,
          jumlah: distribusiRatingMap.get(nilai) ?? 0,
        })),
      },
      laporan_ulasan: {
        menunggu: laporanStatus.get("menunggu") ?? 0,
        selesai: laporanStatus.get("selesai") ?? 0,
        ditolak: laporanStatus.get("ditolak") ?? 0,
        antrean_menunggu: laporanMenunggu,
      },
    });
  } catch (error) {
    console.error("Admin laporan statistik GET error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memuat statistik berdasarkan periode."
    );
  }
}
