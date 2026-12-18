import { NextRequest } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { createRequestProfiler } from "@/server/perf";
import {
  hitungHariTerlambatKalenderWIB,
  waktuAwalHariWIB,
} from "@/server/denda-keterlambatan";

export async function GET(request: NextRequest) {
  const perf = createRequestProfiler("GET", "/api/v1/admin/peminjaman");
  try {
    const auth = await requireAdmin();
    perf.markAuthDone();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sp = request.nextUrl.searchParams;
    const page = Math.max(Number(sp.get("page") || "1"), 1);
    const limit = Math.min(Math.max(Number(sp.get("limit") || "25"), 1), 100);
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const status = (sp.get("status") || "").trim();
    const sekarang = new Date();
    const awalHariWIB = waktuAwalHariWIB(sekarang);

    const statusWhere =
      status === "terlambat"
        ? {
            OR: [
              { status: "aktif" as const, tanggal_jatuh_tempo: { lt: awalHariWIB } },
              { status: "terlambat" as const, tanggal_jatuh_tempo: { lt: awalHariWIB } },
            ],
          }
        : status === "aktif"
          ? {
              OR: [
                { status: "aktif" as const, tanggal_jatuh_tempo: { gte: awalHariWIB } },
                { status: "terlambat" as const, tanggal_jatuh_tempo: { gte: awalHariWIB } },
              ],
            }
          : status && status !== "semua"
            ? { status: status as "aktif" | "terlambat" | "selesai" }
            : null;
    const where = {
      AND: [
        ...(statusWhere ? [statusWhere] : []),
        ...(q
          ? [
              {
            OR: [
              { pengguna: { nama_lengkap: { contains: q, mode: "insensitive" as const } } },
              { pengguna: { nomor_induk: { contains: q, mode: "insensitive" as const } } },
              { eksemplar: { kode_barcode: { contains: q, mode: "insensitive" as const } } },
              { eksemplar: { buku: { judul: { contains: q, mode: "insensitive" as const } } } },
            ],
              },
            ]
          : []),
      ],
    };

    const [pinjaman, totalPinjaman, ajuanPerpanjangan, kebijakan] = await perf.trackQuery(
      "peminjaman.list+ajuan",
      () =>
        Promise.all([
          prisma.pinjaman.findMany({
            where,
            select: {
              id: true,
              status: true,
              jalur: true,
              tanggal_pinjam: true,
              tanggal_jatuh_tempo: true,
              tanggal_kembali: true,
              pengguna: {
                select: {
                  nama_lengkap: true,
                  nomor_induk: true,
                  kelas_atau_jabatan: true,
                },
              },
              eksemplar: {
                select: {
                  kode_barcode: true,
                  buku: { select: { judul: true } },
                },
              },
              denda: { select: { nominal: true } },
            },
            orderBy: [{ tanggal_pinjam: "desc" }, { id: "desc" }],
            skip: (page - 1) * limit,
            take: limit,
          }),
          prisma.pinjaman.count({ where }),
          prisma.ajuanPerpanjangan.findMany({
            where: { status: "menunggu" },
            select: {
              id: true,
              pinjaman_id: true,
              durasi_hari_diminta: true,
              durasi_hari_disetujui: true,
              alasan: true,
              status: true,
              catatan_admin: true,
              created_at: true,
              pengguna: {
                select: { nama_lengkap: true, nomor_induk: true },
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
            orderBy: { created_at: "desc" },
            take: 50,
          }),
          prisma.kebijakanSistem.findUnique({
            where: { id: "default" },
            select: { denda_per_hari: true },
          }),
        ])
    );
    const tarifPerHari = kebijakan?.denda_per_hari ?? 500;

    const payload = {
      pinjaman: pinjaman.map((p) => ({
        id: p.id,
        status:
          p.status !== "selesai" &&
          hitungHariTerlambatKalenderWIB(p.tanggal_jatuh_tempo, sekarang) > 0
            ? "terlambat"
            : p.status === "selesai"
              ? "selesai"
              : "aktif",
        jalur: p.jalur,
        nama_peminjam: p.pengguna.nama_lengkap,
        nomor_induk: p.pengguna.nomor_induk,
        kelas_atau_jabatan: p.pengguna.kelas_atau_jabatan,
        judul_buku: p.eksemplar.buku.judul,
        kode_barcode: p.eksemplar.kode_barcode,
        tanggal_pinjam: p.tanggal_pinjam.toISOString(),
        tanggal_jatuh_tempo: p.tanggal_jatuh_tempo.toISOString(),
        tanggal_kembali: p.tanggal_kembali?.toISOString() ?? null,
        denda_total:
          p.status === "selesai"
            ? p.denda?.nominal ?? 0
            : hitungHariTerlambatKalenderWIB(
                p.tanggal_jatuh_tempo,
                sekarang
              ) * tarifPerHari,
      })),
      ajuan_perpanjangan: ajuanPerpanjangan.map((a) => ({
        id: a.id,
        pinjaman_id: a.pinjaman_id,
        nama_peminjam: a.pengguna.nama_lengkap,
        nomor_induk: a.pengguna.nomor_induk,
        judul_buku: a.pinjaman.eksemplar.buku.judul,
        kode_barcode: a.pinjaman.eksemplar.kode_barcode,
        durasi_hari_diminta: a.durasi_hari_diminta,
        durasi_hari_disetujui: a.durasi_hari_disetujui,
        alasan: a.alasan,
        status: a.status,
        catatan_admin: a.catatan_admin,
        created_at: a.created_at.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total: totalPinjaman,
        total_pages: Math.max(Math.ceil(totalPinjaman / limit), 1),
      },
    };

    return perf.json(payload, 200, payload.pinjaman.length + payload.ajuan_perpanjangan.length);
  } catch (err) {
    console.error("Admin peminjaman GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data peminjaman.");
  }
}
