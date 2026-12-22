import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { keteranganWarga } from "@/lib/pengguna";
import { hitungDendaBerjalan } from "@/server/denda-keterlambatan";

export async function GET() {
  const mulai = performance.now();
  let hasil: "berhasil" | "tidak_berwenang" | "gagal" = "gagal";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sekarang = new Date();
    const [list, pinjamanTerlambat, kebijakan] = await Promise.all([
      prisma.denda.findMany({
        include: {
          pengguna: {
            select: {
              id: true,
              nama_lengkap: true,
              nomor_induk: true,
              jabatan: true,
              kelas: true,
              jurusan: true,
            },
          },
          pinjaman: { include: { eksemplar: { include: { buku: true } } } },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.pinjaman.findMany({
        where: {
          status: { in: ["aktif", "terlambat"] },
          tanggal_kembali: null,
          tanggal_jatuh_tempo: { lt: sekarang },
        },
        select: {
          id: true,
          tanggal_jatuh_tempo: true,
          denda: { select: { status: true } },
          pengguna: {
            select: {
              nama_lengkap: true,
              nomor_induk: true,
              jabatan: true,
              kelas: true,
              jurusan: true,
            },
          },
          eksemplar: {
            select: {
              kode_barcode: true,
              buku: { select: { judul: true } },
            },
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
        nama_peminjam: item.pengguna.nama_lengkap,
        nomor_induk: item.pengguna.nomor_induk,
        keterangan_warga: keteranganWarga(item.pengguna),
        judul_buku: item.eksemplar.buku.judul,
        kode_barcode: item.eksemplar.kode_barcode,
        tanggal_jatuh_tempo: item.tanggal_jatuh_tempo.toISOString(),
        ...rincian,
      }];
    });

    hasil = "berhasil";
    return NextResponse.json({
      data: list
        .filter((d) => !pinjamanBerjalanIds.has(d.pinjaman_id))
        .map((d) => ({
          id: d.id,
          nama_peminjam: d.pengguna.nama_lengkap,
          nomor_induk: d.pengguna.nomor_induk,
          keterangan_warga: keteranganWarga(d.pengguna),
          judul_buku: d.pinjaman.eksemplar.buku.judul,
          kode_barcode: d.pinjaman.eksemplar.kode_barcode,
          jumlah_hari_terlambat: d.jumlah_hari_terlambat,
          nominal: d.nominal,
          status: d.status,
          dilunasi_pada: d.dilunasi_pada?.toISOString() ?? null,
          created_at: d.created_at.toISOString(),
        })),
      denda_berjalan: dendaBerjalan,
    });
  } catch (err) {
    console.error("Admin denda GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data denda.");
  } finally {
    metric("admin.denda.dibaca", 1, { outcome: hasil });
    metric("admin.denda.dibaca.duration_ms", performance.now() - mulai, {
      outcome: hasil,
    });
  }
}
