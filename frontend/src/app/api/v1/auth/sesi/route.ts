import { NextResponse } from "next/server";
import { ambilSesiAktif } from "@/server/auth";
import { prisma } from "@/server/prisma";
import { hitungHariTerlambat24Jam } from "@/server/denda-keterlambatan";

export async function GET() {
  try {
    const sesi = await ambilSesiAktif({
      izinkanWajibGantiPassword: true,
    });
    if (!sesi) {
      return NextResponse.json({ pengguna: null }, { status: 200 });
    }

    const u = sesi.pengguna;
    if (u.wajib_ganti_password) {
      return NextResponse.json({
        pengguna: {
          id: u.id,
          konteks_peran_aktif: sesi.konteks_peran_aktif,
          nomor_induk: u.nomor_induk,
          nama_lengkap: u.nama_lengkap,
          peran: u.peran,
          is_admin_master: u.is_admin_master,
          wajib_ganti_password: true,
        },
      });
    }

    const [dendaAgg, reservasiAktif, pinjamanAktif, kebijakan] = await Promise.all([
      prisma.denda.aggregate({
        where: {
          pengguna_id: u.id,
          status: "belum_lunas",
          nominal: { gt: 0 },
        },
        _sum: { nominal: true },
      }),
      prisma.reservasi.findFirst({
        where: { pengguna_id: u.id, status: { in: ["menunggu", "siap_diambil"] } },
        select: {
          id: true,
          kode_reservasi: true,
          jenis: true,
          status: true,
          buku_id: true,
          waktu_tenggat: true,
          buku: { select: { judul: true, penulis: true } },
          eksemplar: { select: { kode_barcode: true } },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.pinjaman.findFirst({
        where: { pengguna_id: u.id, status: { in: ["aktif", "terlambat"] } },
        select: {
          id: true,
          status: true,
          tanggal_pinjam: true,
          tanggal_jatuh_tempo: true,
          eksemplar: {
            select: {
              kode_barcode: true,
              buku_id: true,
              buku: { select: { judul: true } },
            },
          },
          denda: { select: { nominal: true, status: true } },
        },
        orderBy: { tanggal_pinjam: "desc" },
      }),
      prisma.kebijakanSistem.findUnique({
        where: { id: "default" },
        select: { denda_per_hari: true },
      }),
    ]);
    const sekarang = new Date();
    const hariTerlambat = pinjamanAktif
      ? hitungHariTerlambat24Jam(
          pinjamanAktif.tanggal_jatuh_tempo,
          sekarang
        )
      : 0;
    const dendaTercatatUntukPinjaman =
      pinjamanAktif?.denda?.status === "belum_lunas"
        ? pinjamanAktif.denda.nominal
        : 0;
    const dendaBerjalan =
      hariTerlambat * (kebijakan?.denda_per_hari ?? 500);

    return NextResponse.json({
      pengguna: {
        id: u.id,
        konteks_peran_aktif: sesi.konteks_peran_aktif,
        nomor_induk: u.nomor_induk,
        nama_lengkap: u.nama_lengkap,
        email: u.email,
        nomor_telepon: u.nomor_telepon,
        email_terverifikasi_pada: u.email_terverifikasi_pada?.toISOString() ?? null,
        foto_url: (u as { foto_url?: string | null }).foto_url ?? null,
        animasi_ascii_beranda: u.animasi_ascii_beranda,
        jabatan: u.jabatan,
        kelas: u.kelas,
        jurusan: u.jurusan,
        peran: u.peran,
        is_admin_master: u.is_admin_master,
        status_blokir: u.status_blokir,
        wajib_ganti_password: u.wajib_ganti_password,
        denda_aktif:
          (dendaAgg._sum.nominal ?? 0) -
          dendaTercatatUntukPinjaman +
          dendaBerjalan,
        reservasi_aktif: reservasiAktif
          ? {
              id: reservasiAktif.id,
              kode_reservasi: reservasiAktif.kode_reservasi,
              jenis: reservasiAktif.jenis,
              status: reservasiAktif.status,
              buku_id: reservasiAktif.buku_id,
              buku_judul: reservasiAktif.buku.judul,
              buku_penulis: reservasiAktif.buku.penulis,
              kode_barcode: reservasiAktif.eksemplar?.kode_barcode ?? null,
              waktu_tenggat: reservasiAktif.waktu_tenggat?.toISOString() ?? null,
            }
          : null,
        pinjaman_aktif: pinjamanAktif
          ? {
              id: pinjamanAktif.id,
              status: hariTerlambat > 0 ? "terlambat" : "aktif",
              buku_id: pinjamanAktif.eksemplar.buku_id,
              buku_judul: pinjamanAktif.eksemplar.buku.judul,
              kode_barcode: pinjamanAktif.eksemplar.kode_barcode,
              tanggal_pinjam: pinjamanAktif.tanggal_pinjam.toISOString(),
              tanggal_jatuh_tempo: pinjamanAktif.tanggal_jatuh_tempo.toISOString(),
            }
          : null,
      },
    });
  } catch (err) {
    console.error("Session fetch error:", err);
    return NextResponse.json({ pengguna: null }, { status: 200 });
  }
}
