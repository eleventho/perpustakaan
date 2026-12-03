import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

function parseDateRange(dariParam: string | null, sampaiParam: string | null) {
  const now = new Date();
  const defaultDari = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const dari = dariParam ? new Date(`${dariParam}T00:00:00+07:00`) : defaultDari;
  const sampai = sampaiParam ? new Date(`${sampaiParam}T23:59:59+07:00`) : now;

  const validDari = Number.isNaN(dari.getTime()) ? defaultDari : dari;
  const validSampai = Number.isNaN(sampai.getTime()) ? now : sampai;

  return { dari: validDari, sampai: validSampai };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { dari, sampai } = parseDateRange(
      request.nextUrl.searchParams.get("dari"),
      request.nextUrl.searchParams.get("sampai")
    );

    const [
      pinjamanPeriode,
      reservasiKedaluwarsaCount,
      semuaEksemplar,
      semuaBuku,
      opnameTerakhir,
      wargaAktifCount,
      wargaBlokirList,
      dendaBelumLunas,
      dendaLunasPeriode,
    ] = await Promise.all([
      prisma.pinjaman.findMany({
        where: {
          tanggal_pinjam: { gte: dari, lte: sampai },
        },
        include: {
          pengguna: { select: { id: true, nama_lengkap: true, nomor_induk: true, kelas_atau_jabatan: true } },
          eksemplar: {
            include: {
              buku: { select: { id: true, judul: true, penulis: true } },
            },
          },
        },
      }),
      prisma.reservasi.count({
        where: {
          status: "kedaluwarsa",
          created_at: { gte: dari, lte: sampai },
        },
      }),
      prisma.eksemplar.findMany({
        where: { deleted_at: null },
        include: {
          buku: { select: { id: true, judul: true, nomor_panggil: true } },
        },
      }),
      prisma.buku.findMany({
        include: {
          eksemplar: {
            where: { deleted_at: null },
            include: {
              pinjaman: {
                orderBy: { tanggal_pinjam: "desc" },
                take: 1,
                select: { tanggal_pinjam: true },
              },
            },
          },
        },
      }),
      prisma.opnameSesi.findMany({
        orderBy: { dibuat_pada: "desc" },
        take: 5,
        include: {
          petugas: { select: { nama_lengkap: true } },
          detail: { select: { sudah_dipindai: true, status_fisik_temuan: true } },
        },
      }),
      prisma.pengguna.count({
        where: { deleted_at: null, peran: { has: "warga" } },
      }),
      prisma.pengguna.findMany({
        where: { deleted_at: null, status_blokir: { not: "normal" } },
        select: { id: true, nama_lengkap: true, nomor_induk: true, kelas_atau_jabatan: true, status_blokir: true },
      }),
      prisma.denda.findMany({
        where: { status: "belum_lunas" },
        include: {
          pengguna: { select: { id: true, nama_lengkap: true, nomor_induk: true } },
          pinjaman: {
            include: {
              eksemplar: { include: { buku: { select: { judul: true } } } },
            },
          },
        },
        orderBy: { nominal: "desc" },
      }),
      prisma.denda.findMany({
        where: {
          status: "lunas",
          dilunasi_pada: { gte: dari, lte: sampai },
        },
      }),
    ]);

    // 1. Sirkulasi
    const bukuCountMap = new Map<string, { buku_id: string; judul: string; penulis: string; total_pinjam: number }>();
    const peminjamCountMap = new Map<string, { pengguna_id: string; nama_lengkap: string; nomor_induk: string; kelas_atau_jabatan: string; total_pinjam: number }>();

    for (const p of pinjamanPeriode) {
      const b = p.eksemplar.buku;
      const existingB = bukuCountMap.get(b.id);
      if (existingB) {
        existingB.total_pinjam += 1;
      } else {
        bukuCountMap.set(b.id, {
          buku_id: b.id,
          judul: b.judul,
          penulis: b.penulis,
          total_pinjam: 1,
        });
      }

      const u = p.pengguna;
      const existingU = peminjamCountMap.get(u.id);
      if (existingU) {
        existingU.total_pinjam += 1;
      } else {
        peminjamCountMap.set(u.id, {
          pengguna_id: u.id,
          nama_lengkap: u.nama_lengkap,
          nomor_induk: u.nomor_induk,
          kelas_atau_jabatan: u.kelas_atau_jabatan,
          total_pinjam: 1,
        });
      }
    }

    const topBuku = Array.from(bukuCountMap.values())
      .sort((a, b) => b.total_pinjam - a.total_pinjam)
      .slice(0, 10);

    const topPeminjam = Array.from(peminjamCountMap.values())
      .sort((a, b) => b.total_pinjam - a.total_pinjam)
      .slice(0, 10);

    // 2. Inventaris & Dead Stock (tidak dipinjam > 90 hari atau belum pernah dipinjam)
    const batasDeadStock = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const deadStock = semuaBuku
      .filter((b) => {
        if (b.eksemplar.length === 0) return false;
        const latestLoan = b.eksemplar
          .flatMap((e) => e.pinjaman.map((p) => p.tanggal_pinjam.getTime()))
          .sort((a, bTime) => bTime - a)[0];
        return !latestLoan || latestLoan < batasDeadStock.getTime();
      })
      .map((b) => ({
        buku_id: b.id,
        judul: b.judul,
        penulis: b.penulis,
        total_eksemplar: b.eksemplar.length,
      }))
      .slice(0, 20);

    const statusEksemplarSummary = {
      total: semuaEksemplar.length,
      tersedia: semuaEksemplar.filter((e) => e.status === "tersedia").length,
      direservasi: semuaEksemplar.filter((e) => e.status === "direservasi").length,
      dipinjam: semuaEksemplar.filter((e) => e.status === "dipinjam").length,
      rusak: semuaEksemplar.filter((e) => e.status === "rusak").length,
      hilang: semuaEksemplar.filter((e) => e.status === "hilang").length,
    };

    const eksemplarBermasalah = semuaEksemplar
      .filter((e) => e.status === "rusak" || e.status === "hilang")
      .map((e) => ({
        id: e.id,
        kode_barcode: e.kode_barcode,
        judul: e.buku.judul,
        lokasi_rak: e.lokasi_rak,
        status: e.status,
      }));

    const ringkasanOpname = opnameTerakhir.map((s) => ({
      id: s.id,
      kode_sesi: s.kode_sesi,
      judul: s.judul,
      status: s.status,
      petugas: s.petugas.nama_lengkap,
      dibuat_pada: s.dibuat_pada.toISOString(),
      total_item: s.detail.length,
      sudah_dipindai: s.detail.filter((d) => d.sudah_dipindai).length,
      temuan_rusak: s.detail.filter((d) => d.status_fisik_temuan === "rusak").length,
      temuan_hilang: s.detail.filter((d) => d.status_fisik_temuan === "hilang").length,
    }));

    return NextResponse.json({
      periode: {
        dari: dari.toISOString(),
        sampai: sampai.toISOString(),
      },
      sirkulasi: {
        total_pinjaman: pinjamanPeriode.length,
        aktif: pinjamanPeriode.filter((p) => p.status === "aktif").length,
        terlambat: pinjamanPeriode.filter((p) => p.status === "terlambat").length,
        selesai: pinjamanPeriode.filter((p) => p.status === "selesai").length,
        reservasi_kedaluwarsa: reservasiKedaluwarsaCount,
        top_buku: topBuku,
      },
      inventaris: {
        status_eksemplar: statusEksemplarSummary,
        eksemplar_bermasalah: eksemplarBermasalah,
        dead_stock: deadStock,
        ringkasan_opname: ringkasanOpname,
      },
      keanggotaan: {
        total_warga: wargaAktifCount,
        total_diblokir: wargaBlokirList.length,
        daftar_diblokir: wargaBlokirList,
        top_peminjam: topPeminjam,
      },
      denda: {
        belum_lunas_count: dendaBelumLunas.length,
        belum_lunas_nominal: dendaBelumLunas.reduce((acc, d) => acc + d.nominal, 0),
        lunas_count: dendaLunasPeriode.length,
        lunas_nominal: dendaLunasPeriode.reduce((acc, d) => acc + d.nominal, 0),
        penunggak_aktif: dendaBelumLunas.slice(0, 20).map((d) => ({
          id: d.id,
          nama_lengkap: d.pengguna.nama_lengkap,
          nomor_induk: d.pengguna.nomor_induk,
          judul_buku: d.pinjaman.eksemplar.buku.judul,
          hari_terlambat: d.jumlah_hari_terlambat,
          nominal: d.nominal,
        })),
      },
    });
  } catch (err) {
    console.error("Admin laporan GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data laporan.");
  }
}
