import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { prisma } from "@/server/prisma";
import { hitungDendaBerjalan } from "@/server/denda-keterlambatan";

const BATAS_HARI = 30;
const MILIDETIK_PER_HARI = 24 * 60 * 60 * 1000;

export async function GET() {
  const mulai = performance.now();
  let hasil: "berhasil" | "tidak_berwenang" | "gagal" = "gagal";

  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      hasil = "tidak_berwenang";
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const sekarang = new Date();
    const batasWaktu = new Date(sekarang.getTime() - BATAS_HARI * MILIDETIK_PER_HARI);
    const [
      jumlahPengajuanTidakDiambil,
      pelanggaran,
      dendaAktif,
      dendaTerbaru,
      pinjamanTerlambat,
      kebijakan,
    ] = await Promise.all([
        prisma.pelanggaranPengajuan.count({
          where: {
            pengguna_id: sesi.pengguna.id,
            tercatat_pada: { gte: batasWaktu },
          },
        }),
        prisma.pelanggaranPengajuan.findMany({
          where: {
            pengguna_id: sesi.pengguna.id,
            tercatat_pada: { gte: batasWaktu },
          },
          select: {
            id: true,
            tercatat_pada: true,
            reservasi: {
              select: {
                kode_reservasi: true,
                buku: { select: { judul: true } },
              },
            },
          },
          orderBy: { tercatat_pada: "desc" },
          take: 10,
        }),
        prisma.denda.aggregate({
          where: {
            pengguna_id: sesi.pengguna.id,
            status: "belum_lunas",
          },
          _sum: { nominal: true },
        }),
        prisma.denda.findMany({
          where: { pengguna_id: sesi.pengguna.id },
          select: {
            id: true,
            nominal: true,
            jumlah_hari_terlambat: true,
            status: true,
            created_at: true,
            pinjaman: {
              select: {
                id: true,
                eksemplar: {
                  select: { buku: { select: { judul: true } } },
                },
              },
            },
          },
          orderBy: { created_at: "desc" },
          take: 10,
        }),
        prisma.pinjaman.findMany({
          where: {
            pengguna_id: sesi.pengguna.id,
            status: { in: ["aktif", "terlambat"] },
            tanggal_kembali: null,
            tanggal_jatuh_tempo: { lt: sekarang },
          },
          select: {
            id: true,
            tanggal_jatuh_tempo: true,
            denda: { select: { nominal: true, status: true } },
            eksemplar: {
              select: { buku: { select: { judul: true } } },
            },
          },
        }),
        prisma.kebijakanSistem.findUnique({
          where: { id: "default" },
          select: { denda_per_hari: true },
        }),
      ]);

    const tarifPer24Jam = kebijakan?.denda_per_hari ?? 500;
    const pinjamanBerjalanIds = new Set(pinjamanTerlambat.map((item) => item.id));
    const dendaBerjalan = pinjamanTerlambat.flatMap((item) => {
      if (item.denda && item.denda.status !== "belum_lunas") return [];

      const rincian = hitungDendaBerjalan(
        item.tanggal_jatuh_tempo,
        tarifPer24Jam,
        sekarang
      );
      if (!rincian) return [];

      return [{
        pinjaman_id: item.id,
        judul_buku: item.eksemplar.buku.judul,
        tanggal_jatuh_tempo: item.tanggal_jatuh_tempo.toISOString(),
        ...rincian,
      }];
    });
    const nominalTersimpanBerjalan = pinjamanTerlambat.reduce(
      (total, item) =>
        total +
        (item.denda?.status === "belum_lunas" ? item.denda.nominal : 0),
      0
    );
    const nominalBerjalan = dendaBerjalan.reduce(
      (total, item) => total + item.nominal,
      0
    );
    const dendaRiwayat = dendaTerbaru.filter(
      (item) => !pinjamanBerjalanIds.has(item.pinjaman.id)
    );

    hasil = "berhasil";
    return NextResponse.json({
      data: {
        status_blokir: sesi.pengguna.status_blokir,
        blokir_hingga: sesi.pengguna.blokir_hingga?.toISOString() ?? null,
        jumlah_pengajuan_tidak_diambil_30_hari: jumlahPengajuanTidakDiambil,
        batas_pengajuan_tidak_diambil: 3,
        pengajuan_tidak_diambil: pelanggaran.map((item) => ({
          id: item.id,
          tercatat_pada: item.tercatat_pada.toISOString(),
          kode_reservasi: item.reservasi.kode_reservasi,
          judul_buku: item.reservasi.buku.judul,
        })),
        total_denda_belum_lunas:
          (dendaAktif._sum.nominal ?? 0) -
          nominalTersimpanBerjalan +
          nominalBerjalan,
        denda_berjalan: dendaBerjalan,
        denda: dendaRiwayat.map((item) => ({
          id: item.id,
          nominal: item.nominal,
          jumlah_hari_terlambat: item.jumlah_hari_terlambat,
          status: item.status,
          created_at: item.created_at.toISOString(),
          judul_buku: item.pinjaman.eksemplar.buku.judul,
        })),
      },
    });
  } catch (error) {
    console.error("Pelanggaran profil GET error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memuat riwayat denda dan pengajuan tidak diambil."
    );
  } finally {
    metric("profil.pelanggaran.dibaca", 1, { outcome: hasil });
    metric("profil.pelanggaran.dibaca.duration_ms", performance.now() - mulai, {
      outcome: hasil,
    });
  }
}
