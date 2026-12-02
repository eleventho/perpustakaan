import { NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const [pinjaman, ajuanPerpanjangan] = await Promise.all([
      prisma.pinjaman.findMany({
        include: {
          pengguna: { select: { id: true, nama_lengkap: true, nomor_induk: true, kelas_atau_jabatan: true } },
          eksemplar: { include: { buku: true } },
          denda: true,
        },
        orderBy: { tanggal_pinjam: "desc" },
      }),
      prisma.ajuanPerpanjangan.findMany({
        include: {
          pengguna: { select: { id: true, nama_lengkap: true, nomor_induk: true, kelas_atau_jabatan: true } },
          pinjaman: { include: { eksemplar: { include: { buku: true } } } },
        },
        orderBy: { created_at: "desc" },
      }),
    ]);

    return NextResponse.json({
      pinjaman: pinjaman.map((p) => ({
        id: p.id,
        status: p.status,
        jalur: p.jalur,
        nama_peminjam: p.pengguna.nama_lengkap,
        nomor_induk: p.pengguna.nomor_induk,
        kelas_atau_jabatan: p.pengguna.kelas_atau_jabatan,
        judul_buku: p.eksemplar.buku.judul,
        kode_barcode: p.eksemplar.kode_barcode,
        tanggal_pinjam: p.tanggal_pinjam.toISOString(),
        tanggal_jatuh_tempo: p.tanggal_jatuh_tempo.toISOString(),
        tanggal_kembali: p.tanggal_kembali?.toISOString() ?? null,
        denda_total: p.denda.reduce((s, d) => s + d.nominal, 0),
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
    });
  } catch (err) {
    console.error("Admin peminjaman GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data peminjaman.");
  }
}
