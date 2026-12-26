import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { keteranganWarga } from "@/lib/pengguna";
import {
  bulanDariTanggal,
  bulanValid,
  rentangBulan,
  rentangTanggalWib,
  statusOperasional,
  tanggalDatabase,
  tanggalDalamBulan,
  tanggalValid,
  tanggalWibDariWaktu,
  tambahHari,
  TANGGAL_MULAI_BUKU_TAMU,
} from "@/lib/kalender-operasional";

export async function GET(request: NextRequest) {
  const mulai = performance.now();
  let outcome = "error";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      outcome = "tidak_berwenang";
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    const params = request.nextUrl.searchParams;
    const tanggal = params.get("tanggal");
    const hariIni = tanggalWibDariWaktu(new Date());

    if (tanggal !== null) {
      if (!tanggalValid(tanggal)) {
        outcome = "validasi_gagal";
        return problemResponse(
          400,
          "INVALID_DATE",
          "Tanggal Tidak Valid",
          "Gunakan tanggal dengan format YYYY-MM-DD."
        );
      }

      const tanggalDb = tanggalDatabase(tanggal);
      const { mulai: awalHari, sebelum: akhirHari } = rentangTanggalWib(tanggal);
      const [keanggotaan, kunjungan, agenda, penanda] = await Promise.all([
        tanggal >= TANGGAL_MULAI_BUKU_TAMU && tanggal <= hariIni
          ? prisma.keanggotaanWarga.findMany({
              where: {
                mulai_berlaku_pada: { lt: akhirHari },
                OR: [
                  { berakhir_pada: null },
                  { berakhir_pada: { gte: awalHari } },
                ],
              },
              select: {
                pengguna: {
                  select: {
                    id: true,
                    nomor_induk: true,
                    nama_lengkap: true,
                    jabatan: true,
                    kelas: true,
                    jurusan: true,
                  },
                },
              },
              orderBy: { mulai_berlaku_pada: "asc" },
            })
          : Promise.resolve([]),
        prisma.kunjunganTamu.findMany({
          where: { tanggal_operasional: tanggalDb },
          select: {
            id: true,
            pengguna_id: true,
            metode: true,
            sesi_kunjungan: true,
            waktu_kunjungan: true,
            dibatalkan_pada: true,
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
            admin: { select: { nama_lengkap: true } },
            pembatalan_admin: { select: { nama_lengkap: true } },
          },
          orderBy: [{ waktu_kunjungan: "asc" }, { id: "asc" }],
        }),
        prisma.agendaOperasional.findMany({
          where: { tanggal: tanggalDb, dihapus_pada: null },
          select: {
            id: true,
            tanggal: true,
            judul: true,
            catatan: true,
            created_at: true,
            updated_at: true,
            pembuat: { select: { nama_lengkap: true } },
            pengubah: { select: { nama_lengkap: true } },
          },
          orderBy: [{ created_at: "asc" }, { id: "asc" }],
        }),
        prisma.hariTanpaKunjungan.findUnique({
          where: { tanggal: tanggalDb },
          select: { tanggal: true },
        }),
      ]);

      const hadirPerWarga = new Map<
        string,
        { pagi: boolean; siang: boolean }
      >();
      for (const kunjunganItem of kunjungan) {
        if (kunjunganItem.dibatalkan_pada) continue;
        const sesi = hadirPerWarga.get(kunjunganItem.pengguna_id) ?? {
          pagi: false,
          siang: false,
        };
        sesi[kunjunganItem.sesi_kunjungan] = true;
        hadirPerWarga.set(kunjunganItem.pengguna_id, sesi);
      }

      const wargaUnik = new Map(
        keanggotaan.map(({ pengguna }) => [pengguna.id, pengguna])
      );
      const warga = Array.from(wargaUnik.values())
        .map((pengguna) => {
          const sesi = hadirPerWarga.get(pengguna.id) ?? {
            pagi: false,
            siang: false,
          };
          return {
            id: pengguna.id,
            nomor_induk: pengguna.nomor_induk,
            nama_lengkap: pengguna.nama_lengkap,
            keterangan_warga: keteranganWarga(pengguna),
            hadir: sesi.pagi || sesi.siang,
            sesi,
          };
        })
        .sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap, "id"));

      const jumlahHadir = hadirPerWarga.size;
      outcome = "success";
      return NextResponse.json({
        tanggal,
        status_operasional: statusOperasional(
          tanggal,
          hariIni,
          jumlahHadir,
          Boolean(penanda)
        ),
        penanda_tanpa_kunjungan: Boolean(penanda),
        summary: {
          jumlah_warga: warga.length,
          jumlah_hadir: warga.filter((anggota) => anggota.hadir).length,
          jumlah_tidak_hadir: warga.filter((anggota) => !anggota.hadir).length,
          jumlah_kunjungan: kunjungan.filter((item) => !item.dibatalkan_pada).length,
        },
        warga,
        kunjungan: kunjungan.map((item) => ({
          id: item.id,
          pengguna_id: item.pengguna_id,
          nama_lengkap: item.pengguna.nama_lengkap,
          nomor_induk: item.pengguna.nomor_induk,
          keterangan_warga: keteranganWarga(item.pengguna),
          metode: item.metode,
          sesi_kunjungan: item.sesi_kunjungan,
          waktu_kunjungan: item.waktu_kunjungan.toISOString(),
          admin_nama: item.admin.nama_lengkap,
          dibatalkan_pada: item.dibatalkan_pada?.toISOString() ?? null,
          dibatalkan_oleh_nama:
            item.pembatalan_admin?.nama_lengkap ?? null,
        })),
        agenda: agenda.map((item) => ({
          id: item.id,
          tanggal: tanggal,
          judul: item.judul,
          catatan: item.catatan,
          dibuat_oleh_nama: item.pembuat.nama_lengkap,
          diubah_oleh_nama: item.pengubah.nama_lengkap,
          created_at: item.created_at.toISOString(),
          updated_at: item.updated_at.toISOString(),
        })),
      });
    }

    const bulan = params.get("bulan") || bulanDariTanggal(hariIni);
    if (!bulanValid(bulan)) {
      outcome = "validasi_gagal";
      return problemResponse(
        400,
        "INVALID_MONTH",
        "Bulan Tidak Valid",
        "Gunakan bulan dengan format YYYY-MM."
      );
    }

    const rentang = rentangBulan(bulan);
    const tanggalAkhir = tambahHari(rentang.sebelumKey, -1);
    const [kunjungan, penanda, agenda] = await Promise.all([
      prisma.kunjunganTamu.groupBy({
        by: ["tanggal_operasional", "pengguna_id"],
        where: {
          tanggal_operasional: {
            gte: rentang.mulai,
            lte: tanggalDatabase(tanggalAkhir),
          },
          dibatalkan_pada: null,
        },
        _count: { _all: true },
      }),
      prisma.hariTanpaKunjungan.findMany({
        where: {
          tanggal: { gte: rentang.mulai, lte: tanggalDatabase(tanggalAkhir) },
        },
        select: { tanggal: true },
      }),
      prisma.agendaOperasional.findMany({
        where: {
          tanggal: { gte: rentang.mulai, lte: tanggalDatabase(tanggalAkhir) },
          dihapus_pada: null,
        },
        select: {
          id: true,
          tanggal: true,
          judul: true,
          catatan: true,
          created_at: true,
          updated_at: true,
          pembuat: { select: { nama_lengkap: true } },
          pengubah: { select: { nama_lengkap: true } },
        },
        orderBy: [{ tanggal: "asc" }, { created_at: "asc" }, { id: "asc" }],
      }),
    ]);

    const ringkasanTanggal = new Map<
      string,
      { jumlah_hadir: number; jumlah_kunjungan: number }
    >();
    for (const baris of kunjungan) {
      const kunci = baris.tanggal_operasional.toISOString().slice(0, 10);
      const ringkasan = ringkasanTanggal.get(kunci) ?? {
        jumlah_hadir: 0,
        jumlah_kunjungan: 0,
      };
      ringkasan.jumlah_hadir += 1;
      ringkasan.jumlah_kunjungan += baris._count._all;
      ringkasanTanggal.set(kunci, ringkasan);
    }
    const tanggalDenganPenanda = new Set(
      penanda.map((baris) => baris.tanggal.toISOString().slice(0, 10))
    );

    outcome = "success";
    return NextResponse.json({
      bulan,
      hari: tanggalDalamBulan(bulan).map((kunci) => {
        const ringkasan = ringkasanTanggal.get(kunci) ?? {
          jumlah_hadir: 0,
          jumlah_kunjungan: 0,
        };
        const adaPenanda = tanggalDenganPenanda.has(kunci);
        return {
          tanggal: kunci,
          ...ringkasan,
          penanda_tanpa_kunjungan: adaPenanda,
          status_operasional: statusOperasional(
            kunci,
            hariIni,
            ringkasan.jumlah_hadir,
            adaPenanda
          ),
          jumlah_agenda: agenda.filter(
            (item) => item.tanggal.toISOString().slice(0, 10) === kunci
          ).length,
        };
      }),
      agenda: agenda.map((item) => ({
        id: item.id,
        tanggal: item.tanggal.toISOString().slice(0, 10),
        judul: item.judul,
        catatan: item.catatan,
        dibuat_oleh_nama: item.pembuat.nama_lengkap,
        diubah_oleh_nama: item.pengubah.nama_lengkap,
        created_at: item.created_at.toISOString(),
        updated_at: item.updated_at.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Admin kalender operasional GET error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memuat kalender operasional."
    );
  } finally {
    metric("kalender_operasional.read", 1, { outcome });
    metric("kalender_operasional.read.duration_ms", performance.now() - mulai, {
      outcome,
    });
  }
}
