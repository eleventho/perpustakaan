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

    const [
      totalJudul,
      totalEksemplar,
      eksemplarTersedia,
      pinjamanAktif,
      pinjamanTerlambat,
      reservasiMenunggu,
      dendaBelumLunas,
      totalWarga,
      recentAudits,
      topBooks,
    ] = await Promise.all([
      prisma.buku.count(),
      prisma.eksemplar.count({ where: { deleted_at: null } }),
      prisma.eksemplar.count({ where: { deleted_at: null, status: "tersedia" } }),
      prisma.pinjaman.count({ where: { status: "aktif" } }),
      prisma.pinjaman.count({ where: { status: "terlambat" } }),
      prisma.reservasi.count({ where: { status: { in: ["menunggu", "siap_diambil"] } } }),
      prisma.denda.aggregate({ where: { status: "belum_lunas" }, _sum: { nominal: true }, _count: true }),
      prisma.pengguna.count({ where: { deleted_at: null } }),
      prisma.logAudit.findMany({
        take: 8,
        orderBy: { created_at: "desc" },
        include: { pengguna: { select: { nama_lengkap: true, nomor_induk: true } } },
      }),
      prisma.buku.findMany({
        take: 5,
        include: {
          kategori: true,
          eksemplar: {
            where: { deleted_at: null },
            include: { _count: { select: { pinjaman: true } } },
          },
        },
      }),
    ]);

    const bukuPopuler = topBooks
      .map((b) => ({
        id: b.id,
        judul: b.judul,
        penulis: b.penulis,
        kategori_nama: b.kategori.nama,
        total_dipinjam: b.eksemplar.reduce((acc, e) => acc + e._count.pinjaman, 0),
        tersedia: b.eksemplar.filter((e) => e.status === "tersedia").length,
      }))
      .sort((a, b) => b.total_dipinjam - a.total_dipinjam);

    return NextResponse.json({
      kpi: {
        total_judul: totalJudul,
        total_eksemplar: totalEksemplar,
        eksemplar_tersedia: eksemplarTersedia,
        pinjaman_aktif: pinjamanAktif,
        pinjaman_terlambat: pinjamanTerlambat,
        reservasi_aktif: reservasiMenunggu,
        denda_belum_lunas_count: dendaBelumLunas._count,
        denda_belum_lunas_nominal: dendaBelumLunas._sum.nominal ?? 0,
        total_warga: totalWarga,
      },
      recent_audits: recentAudits.map((a) => ({
        id: a.id,
        kode_commit: a.kode_commit,
        aksi: a.aksi,
        pesan_commit: a.pesan_commit,
        konteks_peran: a.konteks_peran,
        pelaku: a.pengguna?.nama_lengkap ?? "Sistem",
        created_at: a.created_at.toISOString(),
      })),
      buku_populer: bukuPopuler,
    });
  } catch (err) {
    console.error("Admin dashboard GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat ringkasan dashboard.");
  }
}
