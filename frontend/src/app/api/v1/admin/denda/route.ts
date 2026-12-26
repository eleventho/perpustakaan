import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { keteranganWarga } from "@/lib/pengguna";
import { hitungDendaBerjalan } from "@/server/denda-keterlambatan";

export async function GET(request: NextRequest) {
  const mulai = performance.now();
  let hasil: "berhasil" | "tidak_berwenang" | "gagal" = "gagal";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sekarang = new Date();
    const params = request.nextUrl.searchParams;
    const bacaHalaman = (nama: string) => {
      const nilai = Number(params.get(nama) || "1");
      return Number.isSafeInteger(nilai) && nilai > 0 ? nilai : 1;
    };
    const bacaBatas = (nama: string) => {
      const nilai = Number(params.get(nama) || "25");
      return Number.isSafeInteger(nilai) && nilai > 0 ? Math.min(nilai, 100) : 25;
    };
    const dendaPage = bacaHalaman("denda_page");
    const dendaLimit = bacaBatas("denda_limit");
    const berjalanPage = bacaHalaman("berjalan_page");
    const berjalanLimit = bacaBatas("berjalan_limit");
    const statusParsed = z
      .enum(["semua", "belum_lunas", "lunas", "dibebaskan"])
      .safeParse(params.get("denda_status") || "semua");
    if (!statusParsed.success) {
      hasil = "gagal";
      return problemResponse(
        400,
        "INVALID_FINE_STATUS",
        "Status Denda Tidak Valid",
        "Gunakan status semua, belum_lunas, lunas, atau dibebaskan."
      );
    }
    const kondisiTerlambat: Prisma.PinjamanWhereInput = {
      status: { in: ["aktif", "terlambat"] },
      tanggal_kembali: null,
      tanggal_jatuh_tempo: { lt: sekarang },
    };
    const kondisiDendaRiwayat: Prisma.DendaWhereInput = {
      pinjaman: { isNot: kondisiTerlambat },
    };
    const kondisiDendaTerfilter: Prisma.DendaWhereInput = {
      ...kondisiDendaRiwayat,
      ...(statusParsed.data === "semua" ? {} : { status: statusParsed.data }),
    };
    const kondisiDendaBerjalan: Prisma.PinjamanWhereInput = {
      ...kondisiTerlambat,
      OR: [
        { denda: { is: null } },
        { denda: { is: { status: "belum_lunas" } } },
      ],
    };

    const [
      list,
      totalDenda,
      pinjamanTerlambat,
      totalBerjalan,
      jumlahNominalDenda,
      jumlahNominalDiterima,
      pinjamanUntukRingkasan,
      kebijakan,
    ] = await Promise.all([
      prisma.denda.findMany({
        where: kondisiDendaTerfilter,
        select: {
          id: true,
          jumlah_hari_terlambat: true,
          nominal: true,
          status: true,
          dilunasi_pada: true,
          created_at: true,
          pengguna: {
            select: {
              nama_lengkap: true,
              nomor_induk: true,
              jabatan: true,
              kelas: true,
              jurusan: true,
            },
          },
          pinjaman: {
            select: {
              eksemplar: {
                select: {
                  kode_barcode: true,
                  buku: { select: { judul: true } },
                },
              },
            },
          },
        },
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
        skip: (dendaPage - 1) * dendaLimit,
        take: dendaLimit,
      }),
      prisma.denda.count({ where: kondisiDendaTerfilter }),
      prisma.pinjaman.findMany({
        where: kondisiDendaBerjalan,
        select: {
          id: true,
          tanggal_jatuh_tempo: true,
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
        orderBy: [{ tanggal_jatuh_tempo: "asc" }, { id: "asc" }],
        skip: (berjalanPage - 1) * berjalanLimit,
        take: berjalanLimit,
      }),
      prisma.pinjaman.count({ where: kondisiDendaBerjalan }),
      prisma.denda.aggregate({
        where: { ...kondisiDendaRiwayat, status: "belum_lunas" },
        _sum: { nominal: true },
      }),
      prisma.denda.aggregate({
        where: { status: "lunas" },
        _sum: { nominal: true },
      }),
      prisma.pinjaman.findMany({
        where: kondisiDendaBerjalan,
        select: { tanggal_jatuh_tempo: true },
      }),
      prisma.kebijakanSistem.findUnique({
        where: { id: "default" },
        select: { denda_per_hari: true },
      }),
    ]);

    const tarifPer24Jam = kebijakan?.denda_per_hari ?? 500;
    const dendaBerjalan = pinjamanTerlambat.flatMap((item) => {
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
    const totalBerjalanNominal = pinjamanUntukRingkasan.reduce(
      (total, item) =>
        total +
          (hitungDendaBerjalan(
            item.tanggal_jatuh_tempo,
            tarifPer24Jam,
            sekarang
          )?.nominal ?? 0),
      0
    );
    const totalNominalBelumLunas =
      (jumlahNominalDenda._sum.nominal ?? 0) + totalBerjalanNominal;
    const totalNominalDiterima = jumlahNominalDiterima._sum.nominal ?? 0;

    hasil = "berhasil";
    return NextResponse.json({
      data: list.map((d) => ({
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
      pagination: {
        denda: {
          page: dendaPage,
          limit: dendaLimit,
          total: totalDenda,
          total_pages: Math.max(Math.ceil(totalDenda / dendaLimit), 1),
        },
        denda_berjalan: {
          page: berjalanPage,
          limit: berjalanLimit,
          total: totalBerjalan,
          total_pages: Math.max(Math.ceil(totalBerjalan / berjalanLimit), 1),
        },
      },
      ringkasan: {
        total_belum_lunas: totalNominalBelumLunas,
        total_denda_diterima: totalNominalDiterima,
        total_denda: totalNominalBelumLunas + totalNominalDiterima,
      },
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
