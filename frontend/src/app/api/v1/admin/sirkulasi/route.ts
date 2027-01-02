import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { buatKodeTransaksiHistoris } from "@/server/kode-transaksi";
import { hitungHariTerlambat24Jam } from "@/server/denda-keterlambatan";
import { keteranganWarga } from "@/lib/pengguna";
import { normalisasi_uid_rfid } from "@/lib/uid-rfid";

export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  let hasil = "gagal";
  const params = request.nextUrl.searchParams;
  const q = (params.get("q") || "").trim();
  const barcode = params.get("barcode") || "";
  let wargaId = (params.get("warga_id") || "").trim().slice(0, 100);
  const reservasiId = (params.get("reservasi_id") || "").trim().slice(0, 100);
  const uidRfidRaw = (params.get("uid_rfid") || "").trim();
  const mode = barcode
    ? "QR Code"
    : uidRfidRaw
      ? "rfid"
      : wargaId || reservasiId
        ? "tautan"
        : "daftar";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "ditolak";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    if (uidRfidRaw) {
      const uidRfid = normalisasi_uid_rfid(uidRfidRaw);
      if (!uidRfid) {
        hasil = "validasi";
        return problemResponse(
          422,
          "RFID_UID_INVALID",
          "Format Kartu Tidak Valid",
          "UID RFID tidak sesuai format yang didukung."
        );
      }
      const member = await prisma.pengguna.findFirst({
        where: {
          uid_rfid: uidRfid,
          deleted_at: null,
          peran: { has: "warga" },
        },
        select: { id: true },
      });
      if (!member) {
        hasil = "kartu_tidak_dikenal";
        return problemResponse(
          404,
          "MEMBER_NOT_FOUND",
          "Kartu Tidak Terdaftar",
          "UID RFID tidak terdaftar pada data warga."
        );
      }
      wargaId = member.id;
    }

    const jabatanCari = ["siswa", "guru", "staf"].find(
      (nilai) => nilai === q.toLowerCase()
    );

    if (barcode) {
      const eksemplar = await prisma.eksemplar.findFirst({
        where: { kode_barcode: { equals: barcode }, deleted_at: null },
        include: {
          buku: { include: { kategori: true } },
          reservasi: {
            where: { status: "siap_diambil" },
            include: { pengguna: { select: { id: true, nama_lengkap: true, nomor_induk: true } } },
            take: 1,
          },
          pinjaman: {
            where: { status: { in: ["aktif", "terlambat"] } },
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
            },
            take: 1,
          },
        },
      });

      if (!eksemplar) {
        hasil = "tidak_ditemukan";
        return problemResponse(404, "COPY_NOT_FOUND", "Eksemplar Tidak Ditemukan", `QR Code ${barcode} tidak terdaftar.`);
      }

      hasil = "berhasil";
      return NextResponse.json({
        eksemplar: {
          id: eksemplar.id,
          kode_barcode: eksemplar.kode_barcode,
          lokasi_rak: eksemplar.lokasi_rak,
          status: eksemplar.status,
          buku_id: eksemplar.buku_id,
          judul: eksemplar.buku.judul,
          penulis: eksemplar.buku.penulis,
          cover_url: eksemplar.buku.cover_url,
          reservasi_aktif: eksemplar.reservasi[0]
            ? {
                id: eksemplar.reservasi[0].id,
                kode_reservasi: eksemplar.reservasi[0].kode_reservasi,
                pengguna_id: eksemplar.reservasi[0].pengguna.id,
                nama_lengkap: eksemplar.reservasi[0].pengguna.nama_lengkap,
                nomor_induk: eksemplar.reservasi[0].pengguna.nomor_induk,
                durasi_hari: eksemplar.reservasi[0].durasi_hari,
                waktu_tenggat: eksemplar.reservasi[0].waktu_tenggat?.toISOString() ?? null,
              }
            : null,
          pinjaman_aktif: eksemplar.pinjaman[0]
            ? {
                id: eksemplar.pinjaman[0].id,
                kode_pinjaman:
                  eksemplar.pinjaman[0].kode_pinjaman ??
                  buatKodeTransaksiHistoris(
                    "PNJ",
                    eksemplar.pinjaman[0].tanggal_pinjam,
                    eksemplar.pinjaman[0].id
                  ),
                pengguna_id: eksemplar.pinjaman[0].pengguna.id,
                nama_lengkap: eksemplar.pinjaman[0].pengguna.nama_lengkap,
                nomor_induk: eksemplar.pinjaman[0].pengguna.nomor_induk,
                keterangan_warga: keteranganWarga(eksemplar.pinjaman[0].pengguna),
                tanggal_pinjam: eksemplar.pinjaman[0].tanggal_pinjam.toISOString(),
                tanggal_jatuh_tempo: eksemplar.pinjaman[0].tanggal_jatuh_tempo.toISOString(),
                status: eksemplar.pinjaman[0].status,
              }
            : null,
        },
      });
    }

    const pencarianTertarget = Boolean(wargaId || reservasiId);
    const [wargaList, pinjamanAktif, reservasiSiap, kebijakan] = await Promise.all([
      prisma.pengguna.findMany({
        where: {
          deleted_at: null,
          ...(wargaId ? { id: wargaId } : {}),
          ...(reservasiId
            ? {
                reservasi: {
                  some: {
                    id: reservasiId,
                    status: { in: ["menunggu", "siap_diambil"] },
                  },
                },
              }
            : {}),
          ...(!pencarianTertarget && q
            ? {
                OR: [
                  { nama_lengkap: { contains: q, mode: "insensitive" } },
                  { nomor_induk: { contains: q, mode: "insensitive" } },
                  { kelas: { contains: q, mode: "insensitive" } },
                  { jurusan: { contains: q, mode: "insensitive" } },
                  ...(jabatanCari ? [{ jabatan: jabatanCari as "siswa" | "guru" | "staf" }] : []),
                ],
              }
            : {}),
        },
        include: {
          denda: { where: { status: "belum_lunas" } },
          pinjaman: {
            where: { status: { in: ["aktif", "terlambat"] } },
            include: { denda: { select: { nominal: true, status: true } } },
          },
          reservasi: {
            where: {
              status: { in: ["menunggu", "siap_diambil"] },
              ...(reservasiId ? { id: reservasiId } : {}),
            },
            include: { buku: true, eksemplar: true },
          },
        },
        orderBy: { nama_lengkap: "asc" },
        take: pencarianTertarget ? 1 : 20,
      }),
      prisma.pinjaman.findMany({
        where: { status: { in: ["aktif", "terlambat"] } },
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
          eksemplar: { include: { buku: true } },
          denda: { select: { nominal: true, status: true } },
        },
        orderBy: { tanggal_jatuh_tempo: "asc" },
      }),
      prisma.reservasi.findMany({
        where: { status: "siap_diambil" },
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
          buku: true,
          eksemplar: true,
        },
        orderBy: { waktu_tenggat: "asc" },
      }),
      prisma.kebijakanSistem.findUnique({
        where: { id: "default" },
        select: { durasi_pinjam_hari: true, denda_per_hari: true },
      }),
    ]);
    const sekarang = new Date();
    const tarifPer24Jam = kebijakan?.denda_per_hari ?? 500;

    hasil = "berhasil";
    return NextResponse.json({
      warga: wargaList.map((w) => ({
        id: w.id,
        nomor_induk: w.nomor_induk,
        nama_lengkap: w.nama_lengkap,
        keterangan_warga: keteranganWarga(w),
        status_blokir: w.status_blokir,
        denda_aktif:
          w.pinjaman.reduce(
            (total, pinjaman) =>
              total +
              hitungHariTerlambat24Jam(
                pinjaman.tanggal_jatuh_tempo,
                sekarang
              ) *
                tarifPer24Jam,
            0
          ) +
          w.denda.reduce(
            (total, denda) =>
              total +
              (w.pinjaman.some((pinjaman) => pinjaman.id === denda.pinjaman_id)
                ? 0
                : denda.nominal),
            0
          ),
        pinjaman_aktif_count: w.pinjaman.length,
        reservasi_aktif: w.reservasi[0]
          ? {
              id: w.reservasi[0].id,
              kode_reservasi: w.reservasi[0].kode_reservasi,
              jenis: w.reservasi[0].jenis,
              status: w.reservasi[0].status,
              buku_judul: w.reservasi[0].buku.judul,
              kode_barcode: w.reservasi[0].eksemplar?.kode_barcode ?? null,
              durasi_hari: w.reservasi[0].durasi_hari,
              waktu_tenggat: w.reservasi[0].waktu_tenggat?.toISOString() ?? null,
            }
          : null,
      })),
      pinjaman_aktif: pinjamanAktif.map((p) => ({
        id: p.id,
        pengguna_id: p.pengguna.id,
        kode_pinjaman:
          p.kode_pinjaman ?? buatKodeTransaksiHistoris("PNJ", p.tanggal_pinjam, p.id),
        nama_peminjam: p.pengguna.nama_lengkap,
        nomor_induk: p.pengguna.nomor_induk,
        keterangan_warga: keteranganWarga(p.pengguna),
        judul_buku: p.eksemplar.buku.judul,
        kode_barcode: p.eksemplar.kode_barcode,
        tanggal_pinjam: p.tanggal_pinjam.toISOString(),
        tanggal_jatuh_tempo: p.tanggal_jatuh_tempo.toISOString(),
        status:
          hitungHariTerlambat24Jam(p.tanggal_jatuh_tempo, sekarang) > 0
            ? "terlambat"
            : "aktif",
        denda_nominal:
          hitungHariTerlambat24Jam(p.tanggal_jatuh_tempo, sekarang) *
          tarifPer24Jam,
      })),
      reservasi_siap: reservasiSiap.map((r) => ({
        id: r.id,
        kode_reservasi: r.kode_reservasi,
        nama_peminjam: r.pengguna.nama_lengkap,
        nomor_induk: r.pengguna.nomor_induk,
        judul_buku: r.buku.judul,
        kode_barcode: r.eksemplar?.kode_barcode ?? "-",
        durasi_hari: r.durasi_hari,
        waktu_tenggat: r.waktu_tenggat?.toISOString() ?? null,
      })),
      kebijakan: { durasi_pinjam_hari: kebijakan?.durasi_pinjam_hari ?? 7 },
    });
  } catch (err) {
    hasil = "gagal";
    console.error("Admin sirkulasi GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data meja sirkulasi.");
  } finally {
    metric("sirkulasi.get", 1, { mode, hasil });
    metric("sirkulasi.get.durasi_ms", performance.now() - startedAt, { mode, hasil });
  }
}
