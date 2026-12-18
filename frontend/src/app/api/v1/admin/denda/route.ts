import { NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { keteranganWarga } from "@/lib/pengguna";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const list = await prisma.denda.findMany({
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
    });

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
    });
  } catch (err) {
    console.error("Admin denda GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data denda.");
  }
}
