import { NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { buatKodeTransaksiHistoris } from "@/server/kode-transaksi";
import { hitungHariTerlambatKalenderWIB } from "@/server/denda-keterlambatan";

export async function GET() {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const userId = sesi.pengguna.id;
    const isBlocked = sesi.pengguna.status_blokir !== "normal";

    const [pinjaman, reservasi, denda, perpanjangan, kebijakan] = await Promise.all([
      prisma.pinjaman.findMany({
        where: { pengguna_id: userId },
        select: {
          id: true,
          kode_pinjaman: true,
          status: true,
          jalur: true,
          tanggal_pinjam: true,
          tanggal_jatuh_tempo: true,
          tanggal_kembali: true,
          eksemplar: {
            select: {
              kode_barcode: true,
              buku_id: true,
              buku: {
                select: {
                  judul: true,
                  penulis: true,
                  cover_url: true,
                  kategori: { select: { nama: true } },
                },
              },
            },
          },
          perpanjangan: {
            select: { id: true, status: true, alasan: true, durasi_hari_disetujui: true },
            orderBy: { created_at: "desc" },
            take: 1,
          },
          denda: {
            select: { nominal: true, status: true },
          },
        },
        orderBy: { tanggal_pinjam: "desc" },
      }),
      prisma.reservasi.findMany({
        where: { pengguna_id: userId },
        select: {
          id: true,
          kode_reservasi: true,
          kode_antrean: true,
          jenis: true,
          status: true,
          waktu_tenggat: true,
          alasan_batal: true,
          created_at: true,
          buku_id: true,
          buku: {
            select: {
              judul: true,
              penulis: true,
              cover_url: true,
              kategori: { select: { nama: true } },
            },
          },
          eksemplar: { select: { kode_barcode: true } },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.denda.findMany({
        where: { pengguna_id: userId },
        select: {
          id: true,
          nominal: true,
          jumlah_hari_terlambat: true,
          status: true,
          created_at: true,
          pinjaman: {
            select: {
              eksemplar: {
                select: {
                  buku: { select: { judul: true } },
                },
              },
            },
          },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.ajuanPerpanjangan.findMany({
        where: { pengguna_id: userId },
        orderBy: { created_at: "desc" },
      }),
      prisma.kebijakanSistem.findUnique({
        where: { id: "default" },
        select: { denda_per_hari: true },
      }),
    ]);

    const hasUnpaidFine = denda.some(
      (d) => d.status === "belum_lunas" && d.nominal > 0
    );
    const sekarang = new Date();
    const tarifPerHari = kebijakan?.denda_per_hari ?? 500;

    // Hitung posisi antrean secara paralel jika ada antrean menunggu
    const antreanMenunggu = reservasi.filter((r) => r.jenis === "antre" && r.status === "menunggu");
    const [posisiEntries, totalAntreanPerBuku] = await Promise.all([
      Promise.all(
      antreanMenunggu.map(async (r) => {
        const ahead = await prisma.reservasi.count({
          where: {
            buku_id: r.buku_id,
            jenis: "antre",
            status: "menunggu",
            OR: [
              { created_at: { lt: r.created_at } },
              { created_at: r.created_at, id: { lte: r.id } },
            ],
          },
        });
        return [r.id, ahead] as const;
      })),
      antreanMenunggu.length > 0
        ? prisma.reservasi.groupBy({
            by: ["buku_id"],
            where: {
              buku_id: { in: [...new Set(antreanMenunggu.map((r) => r.buku_id))] },
              jenis: "antre",
              status: "menunggu",
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
    ]);
    const posisiMap = Object.fromEntries(posisiEntries);
    const totalAntreanMap = Object.fromEntries(
      totalAntreanPerBuku.map((group) => [group.buku_id, group._count._all])
    );

    return NextResponse.json({
      pinjaman: pinjaman.map((p) => {
        const lastExt = p.perpanjangan[0] ?? null;
        const hariTerlambat = p.status === "selesai"
          ? 0
          : hitungHariTerlambatKalenderWIB(p.tanggal_jatuh_tempo, sekarang);
        const statusPinjaman =
          p.status === "selesai"
            ? p.status
            : hariTerlambat > 0
              ? "terlambat"
              : "aktif";
        const dendaBerjalan =
          p.status === "selesai"
            ? p.denda?.nominal ?? 0
            : hariTerlambat * tarifPerHari;
        let alasanTidakBisa: string | null = null;
        if (statusPinjaman !== "aktif") {
          alasanTidakBisa = "Hanya pinjaman aktif yang dapat diperpanjang.";
        } else if (isBlocked) {
          alasanTidakBisa = "Akun sedang dalam status blokir.";
        } else if (hasUnpaidFine) {
          alasanTidakBisa = "Lunasi denda terlebih dahulu sebelum memperpanjang.";
        } else if (lastExt?.status === "menunggu") {
          alasanTidakBisa = "Ajuan perpanjangan sedang menunggu persetujuan Admin.";
        } else if (lastExt?.status === "disetujui") {
          alasanTidakBisa = "Batas perpanjangan untuk pinjaman ini sudah digunakan.";
        }

        return {
          id: p.id,
          kode_pinjaman: p.kode_pinjaman ?? buatKodeTransaksiHistoris("PNJ", p.tanggal_pinjam, p.id),
          status: statusPinjaman,
          jalur: p.jalur,
          tanggal_pinjam: p.tanggal_pinjam.toISOString(),
          tanggal_jatuh_tempo: p.tanggal_jatuh_tempo.toISOString(),
          tanggal_kembali: p.tanggal_kembali?.toISOString() ?? null,
          buku_id: p.eksemplar.buku_id,
          judul: p.eksemplar.buku.judul,
          penulis: p.eksemplar.buku.penulis,
          kategori_nama: p.eksemplar.buku.kategori.nama,
          cover_url: p.eksemplar.buku.cover_url,
          kode_barcode: p.eksemplar.kode_barcode,
          ajuan_perpanjangan_terakhir: lastExt,
          bisa_diperpanjang: alasanTidakBisa === null,
          alasan_tidak_bisa_perpanjang: alasanTidakBisa,
          denda_nominal: dendaBerjalan,
        };
      }),
      reservasi: reservasi.map((r) => ({
        id: r.id,
        kode_reservasi: r.kode_reservasi,
        kode_antrean:
          r.kode_antrean ??
          (r.jenis === "antre"
            ? buatKodeTransaksiHistoris("ANT", r.created_at, r.id)
            : null),
        jenis: r.jenis,
        status: r.status,
        posisi_antrean: posisiMap[r.id] ?? null,
        total_antrean: totalAntreanMap[r.buku_id] ?? null,
        waktu_tenggat: r.waktu_tenggat?.toISOString() ?? null,
        alasan_batal: r.alasan_batal,
        created_at: r.created_at.toISOString(),
        buku_id: r.buku_id,
        judul: r.buku.judul,
        penulis: r.buku.penulis,
        kategori_nama: r.buku.kategori.nama,
        cover_url: r.buku.cover_url,
        kode_barcode: r.eksemplar?.kode_barcode ?? null,
      })),
      denda: denda.map((d) => ({
        id: d.id,
        nominal: d.nominal,
        jumlah_hari_terlambat: d.jumlah_hari_terlambat,
        status: d.status,
        judul_buku: d.pinjaman.eksemplar.buku.judul,
        created_at: d.created_at.toISOString(),
      })),
      perpanjangan,
    });
  } catch (err) {
    console.error("Pinjaman saya GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat aktivitas peminjaman.");
  }
}
