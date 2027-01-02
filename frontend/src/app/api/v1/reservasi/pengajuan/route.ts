import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";
import { buatKodeTransaksi } from "@/server/kode-transaksi";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { durasiHariReservasiSchema } from "@/server/durasi-pinjaman";
import { metric } from "@vercel/functions";
import {
  prosesPengajuanKedaluwarsaMenjelangAksi,
  terbitkanKedaluwarsaBatch,
  type HasilKedaluwarsa,
} from "@/server/pengingat-pengajuan";
import {
  cariSesiOpnameBelumTuntas,
  kunciTransaksiOpname,
} from "@/server/opname/lock";

const pengajuanSchema = z.object({
  buku_id: z.string().min(1, "buku_id wajib diisi"),
  durasi_hari: durasiHariReservasiSchema,
});

export async function POST(request: NextRequest) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk untuk mengajukan peminjaman.");
    }

    const body = await request.json();
    const parsed = pengajuanSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "buku_id wajib diisi dan durasi_hari harus berupa bilangan bulat 1 sampai 14.");
    }

    const { buku_id, durasi_hari } = parsed.data;
    const penggunaId = sesi.pengguna.id;
    const [buku, kebijakan] = await Promise.all([
      prisma.buku.findFirst({
        where: { id: buku_id, archived_at: null },
        select: { id: true, judul: true },
      }),
      prisma.kebijakanSistem.findUnique({
        where: { id: "default" },
        select: { batas_pengambilan_jam: true },
      }),
    ]);

    let kedaluwarsaDiproses: HasilKedaluwarsa[] = [];
    const hasilTransaksi = await prisma.$transaction(async (tx) => {
      await kunciTransaksiOpname(tx);
      const sesiOpname = await cariSesiOpnameBelumTuntas(tx);
      if (sesiOpname) {
        metric("sirkulasi.pengajuan.ditahan_opname", 1, {
          hasil: "ditolak",
        });
        return {
          error: {
            status: 409,
            code: "SESI_OPNAME_BERLANGSUNG",
            title: "Pengajuan Ditahan",
            detail: `Pengajuan peminjaman ditahan selama sesi stock opname "${sesiOpname.judul}" belum dituntaskan.`,
          },
        };
      }

      kedaluwarsaDiproses = await prosesPengajuanKedaluwarsaMenjelangAksi(
        tx,
        { pengguna_id: penggunaId, buku_id }
      );

      const pengguna = await tx.pengguna.findUnique({
        where: { id: penggunaId },
        select: {
          id: true,
          nama_lengkap: true,
          nomor_induk: true,
          status_blokir: true,
          deleted_at: true,
        },
      });
      if (!pengguna || pengguna.deleted_at) {
        return { error: { status: 401, code: "UNAUTHORIZED", title: "Sesi Tidak Berlaku", detail: "Silakan masuk kembali." } };
      }
      if (pengguna.status_blokir !== "normal") {
        return { error: { status: 403, code: "USER_BLOCKED", title: "Akun Terblokir", detail: "Akun Anda sedang dalam masa pemblokiran sirkulasi sehingga tidak dapat mengajukan peminjaman." } };
      }

      const [dendaBelumLunas, pinjamanAktif, reservasiAktif] = await Promise.all([
        tx.denda.findFirst({
          where: {
            pengguna_id: pengguna.id,
            status: "belum_lunas",
            nominal: { gt: 0 },
          },
          select: { id: true },
        }),
        tx.pinjaman.findFirst({ where: { pengguna_id: pengguna.id, status: { in: ["aktif", "terlambat"] } }, select: { id: true } }),
        tx.reservasi.findFirst({ where: { pengguna_id: pengguna.id, status: { in: ["menunggu", "siap_diambil"] } }, select: { id: true } }),
      ]);
      if (dendaBelumLunas) {
        return { error: { status: 403, code: "UNPAID_FINE", title: "Denda Belum Lunas", detail: "Anda memiliki denda keterlambatan yang belum dilunasi. Lunasi denda di meja sirkulasi terlebih dahulu." } };
      }
      if (pinjamanAktif || reservasiAktif) {
        return { error: { status: 409, code: "ACTIVE_TRANSACTION_EXISTS", title: "Batas 1 Buku Aktif", detail: "Anda sudah memiliki pinjaman atau pengajuan/antrean aktif. Selesaikan terlebih dahulu sebelum mengajukan buku lain." } };
      }

      if (!buku) {
        return { error: { status: 404, code: "BOOK_NOT_FOUND", title: "Buku Tidak Ditemukan", detail: "Koleksi buku tidak ditemukan." } };
      }

      await kunciBukuSirkulasi(tx, buku_id);
      const bukuAktif = await tx.buku.findFirst({
        where: { id: buku_id, archived_at: null },
        select: { id: true },
      });
      if (!bukuAktif) {
        return { error: { status: 404, code: "BOOK_NOT_FOUND", title: "Buku Tidak Ditemukan", detail: "Koleksi buku tidak ditemukan." } };
      }

      const batasJam = kebijakan?.batas_pengambilan_jam ?? 24;
      const eksemplarTersedia = await tx.eksemplar.findFirst({
        where: { buku_id, status: "tersedia", deleted_at: null },
        select: { id: true, kode_barcode: true },
        orderBy: { kode_barcode: "asc" },
      });
      if (!eksemplarTersedia) {
        return { error: { status: 409, code: "NO_AVAILABLE_COPY", title: "Stok Habis", detail: "Seluruh eksemplar buku sedang tidak tersedia. Silakan gunakan fitur Antre Buku." } };
      }

      const promoted = await promosikanAntreanFIFO(tx, buku_id, eksemplarTersedia.id);
      if (promoted) {
        return {
          error: { status: 409, code: "FIFO_PRIORITY", title: "Antrean Mendapat Giliran", detail: "Eksemplar ini sudah dialokasikan kepada anggota yang lebih dahulu mengantre." },
          promoted,
        };
      }

      const kodeReservasi = buatKodeTransaksi("RSV");
      const waktuTenggat = new Date(Date.now() + batasJam * 60 * 60 * 1000);

      await tx.eksemplar.update({
        where: { id: eksemplarTersedia.id },
        data: { status: "direservasi" },
      });

      const reservasi = await tx.reservasi.create({
        data: {
          kode_reservasi: kodeReservasi,
          pengguna_id: pengguna.id,
          buku_id,
          eksemplar_id: eksemplarTersedia.id,
          jenis: "pengajuan",
          status: "siap_diambil",
          durasi_hari,
          waktu_tenggat: waktuTenggat,
        },
        include: { buku: true, eksemplar: true },
      });

      await tx.notifikasi.create({
        data: {
          pengguna_id: pengguna.id,
          target_peran: "warga",
          judul: "Pengajuan Peminjaman Berhasil",
          pesan: `Buku "${buku.judul}" (${eksemplarTersedia.kode_barcode}) disisihkan untuk Anda dengan kode ${kodeReservasi}. Ambil dalam ${batasJam} jam.`,
          tautan: "/profil?tab=peminjaman&subtab=pengajuan",
        },
      });

      const admins = await tx.pengguna.findMany({
        where: {
          deleted_at: null,
          OR: [
            { is_admin_master: true },
            { peran: { hasSome: ["admin", "admin_master"] } },
          ],
        },
        select: { id: true },
      });

      if (admins.length > 0) {
        await tx.notifikasi.createMany({
          data: admins.map((adm) => ({
            pengguna_id: adm.id,
            target_peran: "admin",
            judul: "Pengajuan Peminjaman Baru",
            pesan: `${pengguna.nama_lengkap} (${pengguna.nomor_induk}) mengajukan peminjaman buku "${buku.judul}" (${eksemplarTersedia.kode_barcode}).`,
            tautan: `/admin/sirkulasi?warga=${pengguna.id}&reservasi=${reservasi.id}`,
          })),
        });
      }

      await catatAuditCommit(tx, {
        pengguna_id: pengguna.id,
        konteks_peran: "warga",
        aksi: "pengajuan_peminjaman",
        pesan_commit: `${pengguna.nomor_induk} mengajukan peminjaman ${eksemplarTersedia.kode_barcode}`,
        tabel: "reservasi",
        entitas_id: reservasi.id,
        data_baru: {
          kode_reservasi: kodeReservasi,
          kode_barcode: eksemplarTersedia.kode_barcode,
          durasi_hari,
        },
      });

      return { data: reservasi };
    }, { isolationLevel: "Serializable", timeout: 15_000 });

    terbitkanKedaluwarsaBatch(kedaluwarsaDiproses);

    if (hasilTransaksi.error) {
      if ("promoted" in hasilTransaksi && hasilTransaksi.promoted) {
        emitPromosiAntrean(
          hasilTransaksi.promoted.pengguna_id,
          hasilTransaksi.promoted.id,
          hasilTransaksi.promoted.eksemplar_id
        );
        invalidateCatalogCache();
      }
      return problemResponse(
        hasilTransaksi.error.status,
        hasilTransaksi.error.code,
        hasilTransaksi.error.title,
        hasilTransaksi.error.detail
      );
    }
    const result = hasilTransaksi.data;

    metric("sirkulasi.reservasi.durasi_diminta_hari", durasi_hari, {
      jenis: "pengajuan",
    });
    emitRealtimeEvent({ topic: "reservasi", action: "created", pengguna_id: penggunaId, entity_id: result.id });
    emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: result.eksemplar_id ?? undefined });
    invalidateCatalogCache();
    emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: penggunaId, target_peran: "warga" });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "admin" });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(
        409,
        "CONCURRENT_REQUEST",
        "Pengajuan Berubah",
        "Data baru saja berubah. Muat ulang halaman dan coba ajukan kembali."
      );
    }
    console.error("Pengajuan POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mengajukan peminjaman.");
  }
}
