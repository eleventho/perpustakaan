import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const status = request.nextUrl.searchParams.get("status") || "menunggu";
    const allowed = ["menunggu", "disetujui", "ditolak"];
    const statusFilter = allowed.includes(status) ? status : "menunggu";

    const rows = await prisma.ajuanPerpanjangan.findMany({
      where: { status: statusFilter as "menunggu" | "disetujui" | "ditolak" },
      include: {
        pengguna: { select: { nama_lengkap: true, nomor_induk: true } },
        pinjaman: {
          include: {
            eksemplar: { include: { buku: { select: { judul: true } } } },
          },
        },
      },
      orderBy: { created_at: "desc" },
    });

    return NextResponse.json({
      data: rows.map((row) => ({
        id: row.id,
        pinjaman_id: row.pinjaman_id,
        nama_peminjam: row.pengguna.nama_lengkap,
        nomor_induk: row.pengguna.nomor_induk,
        judul_buku: row.pinjaman.eksemplar.buku.judul,
        kode_barcode: row.pinjaman.eksemplar.kode_barcode,
        durasi_hari_diminta: row.durasi_hari_diminta,
        durasi_hari_disetujui: row.durasi_hari_disetujui,
        alasan: row.alasan,
        status: row.status,
        tanggal_jatuh_tempo: row.pinjaman.tanggal_jatuh_tempo.toISOString(),
        created_at: row.created_at.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Admin perpanjangan GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat pengajuan perpanjangan.");
  }
}
