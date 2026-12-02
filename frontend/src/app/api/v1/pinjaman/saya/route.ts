import { NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET() {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const userId = sesi.pengguna.id;

    const [pinjaman, reservasi, denda, perpanjangan] = await Promise.all([
      prisma.pinjaman.findMany({
        where: { pengguna_id: userId },
        include: {
          eksemplar: {
            include: {
              buku: { include: { kategori: true } },
            },
          },
          perpanjangan: { orderBy: { created_at: "desc" }, take: 1 },
          denda: true,
        },
        orderBy: { tanggal_pinjam: "desc" },
      }),
      prisma.reservasi.findMany({
        where: { pengguna_id: userId },
        include: {
          buku: { include: { kategori: true } },
          eksemplar: true,
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.denda.findMany({
        where: { pengguna_id: userId },
        include: {
          pinjaman: { include: { eksemplar: { include: { buku: true } } } },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.ajuanPerpanjangan.findMany({
        where: { pengguna_id: userId },
        orderBy: { created_at: "desc" },
      }),
    ]);

    // Hitung posisi antrean jika ada antrean menunggu
    const antreanMenunggu = reservasi.filter((r) => r.jenis === "antre" && r.status === "menunggu");
    const posisiMap: Record<string, number> = {};
    for (const r of antreanMenunggu) {
      const ahead = await prisma.reservasi.count({
        where: {
          buku_id: r.buku_id,
          jenis: "antre",
          status: "menunggu",
          created_at: { lte: r.created_at },
        },
      });
      posisiMap[r.id] = ahead;
    }

    return NextResponse.json({
      pinjaman: pinjaman.map((p) => ({
        id: p.id,
        status: p.status,
        jalur: p.jalur,
        tanggal_pinjam: p.tanggal_pinjam.toISOString(),
        tanggal_jatuh_tempo: p.tanggal_jatuh_tempo.toISOString(),
        tanggal_kembali: p.tanggal_kembali?.toISOString() ?? null,
        buku_id: p.eksemplar.buku_id,
        judul: p.eksemplar.buku.judul,
        penulis: p.eksemplar.buku.penulis,
        kategori_nama: p.eksemplar.buku.kategori.nama,
        cover_url: p.eksemplar.buku.cover_url,
        kode_barcode: p.eksemplar.kode_barcode,
        ajuan_perpanjangan_terakhir: p.perpanjangan[0] ?? null,
      })),
      reservasi: reservasi.map((r) => ({
        id: r.id,
        kode_reservasi: r.kode_reservasi,
        jenis: r.jenis,
        status: r.status,
        posisi_antrean: posisiMap[r.id] ?? null,
        waktu_tenggat: r.waktu_tenggat?.toISOString() ?? null,
        alasan_batal: r.alasan_batal,
        created_at: r.created_at.toISOString(),
        buku_id: r.buku_id,
        judul: r.buku.judul,
        penulis: r.buku.penulis,
        kategori_nama: r.buku.kategori.nama,
        cover_url: r.buku.cover_url,
        kode_barcode: r.eksemplar?.kode_barcode ?? null,
      })),
      denda: denda.map((d) => ({
        id: d.id,
        nominal: d.nominal,
        jumlah_hari_terlambat: d.jumlah_hari_terlambat,
        status: d.status,
        judul_buku: d.pinjaman.eksemplar.buku.judul,
        created_at: d.created_at.toISOString(),
      })),
      perpanjangan,
    });
  } catch (err) {
    console.error("Pinjaman saya GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat aktivitas peminjaman.");
  }
}
