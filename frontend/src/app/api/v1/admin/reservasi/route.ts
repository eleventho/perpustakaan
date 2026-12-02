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

    const list = await prisma.reservasi.findMany({
      include: {
        pengguna: { select: { id: true, nama_lengkap: true, nomor_induk: true, kelas_atau_jabatan: true } },
        buku: true,
        eksemplar: true,
      },
      orderBy: { created_at: "desc" },
    });

    return NextResponse.json({
      data: list.map((r) => ({
        id: r.id,
        kode_reservasi: r.kode_reservasi,
        jenis: r.jenis,
        status: r.status,
        nama_peminjam: r.pengguna.nama_lengkap,
        nomor_induk: r.pengguna.nomor_induk,
        kelas_atau_jabatan: r.pengguna.kelas_atau_jabatan,
        judul_buku: r.buku.judul,
        kode_barcode: r.eksemplar?.kode_barcode ?? null,
        waktu_tenggat: r.waktu_tenggat?.toISOString() ?? null,
        alasan_batal: r.alasan_batal,
        created_at: r.created_at.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Admin reservasi GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data reservasi.");
  }
}
