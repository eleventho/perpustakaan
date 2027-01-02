import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { buatKodeTransaksi } from "@/server/kode-transaksi";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { invalidateCatalogCache } from "@/server/catalog";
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

const antreSchema = z.object({
  buku_id: z.string().min(1, "buku_id wajib diisi"),
  durasi_hari: durasiHariReservasiSchema,
});

export async function POST(request: NextRequest) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk untuk masuk antrean buku.");
    }

    const body = await request.json();
    const parsed = antreSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "buku_id wajib diisi dan durasi_hari harus berupa bilangan bulat 1 sampai 14.");
    }

    const { buku_id, durasi_hari } = parsed.data;
    const penggunaId = sesi.pengguna.id;
    const buku = await prisma.buku.findFirst({
      where: { id: buku_id, archived_at: null },
      select: { id: true, judul: true },
    });

    let kedaluwarsaDiproses: HasilKedaluwarsa[] = [];
    const hasilTransaksi = await prisma.$transaction(async (tx) => {
      await kunciTransaksiOpname(tx);
      const sesiOpname = await cariSesiOpnameBelumTuntas(tx);
      if (sesiOpname) {
        metric("sirkulasi.antrean.ditahan_opname", 1, {
          hasil: "ditolak",
        });
        return {
          error: {
            status: 409,
            code: "SESI_OPNAME_BERLANGSUNG",
            title: "Antrean Ditahan",
            detail: `Pendaftaran antrean ditahan selama sesi stock opname "${sesiOpname.judul}" belum dituntaskan.`,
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
        return { error: { status: 403, code: "USER_BLOCKED", title: "Akun Terblokir", detail: "Akun Anda sedang terblokir." } };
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
        return { error: { status: 403, code: "UNPAID_FINE", title: "Denda Belum Lunas", detail: "Lunasi denda terlebih dahulu sebelum masuk antrean." } };
      }
      if (pinjamanAktif || reservasiAktif) {
        return { error: { status: 409, code: "ACTIVE_TRANSACTION_EXISTS", title: "Batas 1 Buku Aktif", detail: "Anda sudah memiliki pinjaman atau pengajuan/antrean aktif." } };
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

      const [jumlahEksemplar, tersediaCount, antreanSaatIni] = await Promise.all([
        tx.eksemplar.count({ where: { buku_id, deleted_at: null } }),
        tx.eksemplar.count({ where: { buku_id, deleted_at: null, status: "tersedia" } }),
        tx.reservasi.count({ where: { buku_id, jenis: "antre", status: "menunggu" } }),
      ]);
      if (tersediaCount > 0) {
        const eksemplarTersedia = await tx.eksemplar.findFirst({
          where: { buku_id, deleted_at: null, status: "tersedia" },
          select: { id: true },
          orderBy: { kode_barcode: "asc" },
        });
        const promoted = eksemplarTersedia
          ? await promosikanAntreanFIFO(tx, buku_id, eksemplarTersedia.id)
          : null;
        if (promoted) {
          return {
            error: { status: 409, code: "BOOK_AVAILABLE", title: "Buku Masih Tersedia", detail: "Antrean terdepan sudah mendapat giliran. Silakan ajukan peminjaman buku lain." },
            promoted,
          };
        }
        return { error: { status: 409, code: "BOOK_AVAILABLE", title: "Buku Masih Tersedia", detail: "Masih ada eksemplar yang tersedia. Gunakan tombol Ajukan Peminjaman." } };
      }

      const maksAntrean = jumlahEksemplar <= 5 ? 3 : 5;
      if (antreanSaatIni >= maksAntrean) {
        return { error: { status: 409, code: "QUEUE_FULL", title: "Antrean Penuh", detail: "Kuota antrean untuk buku ini sudah penuh." } };
      }

      const created = await tx.reservasi.create({
        data: {
          kode_reservasi: buatKodeTransaksi("RSV"),
          kode_antrean: buatKodeTransaksi("ANT"),
          pengguna_id: pengguna.id,
          buku_id,
          jenis: "antre",
          status: "menunggu",
          durasi_hari,
        },
        include: { buku: true },
      });

      await tx.notifikasi.create({
        data: {
          pengguna_id: pengguna.id,
          target_peran: "warga",
          judul: "Masuk Antrean Buku",
          pesan: `Anda masuk antrean #${antreanSaatIni + 1} untuk buku "${buku.judul}" (${created.kode_antrean}).`,
          tautan: "/profil?tab=antrean",
        },
      });

      await catatAuditCommit(tx, {
        pengguna_id: pengguna.id,
        konteks_peran: "warga",
        aksi: "masuk_antrean",
        pesan_commit: `${pengguna.nomor_induk} masuk antrean buku ${buku.judul}`,
        tabel: "reservasi",
        entitas_id: created.id,
        data_baru: { kode_antrean: created.kode_antrean, durasi_hari },
      });

      return { data: created, posisiAntrean: antreanSaatIni + 1 };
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
    const { data: reservasi, posisiAntrean } = hasilTransaksi;

    metric("sirkulasi.reservasi.durasi_diminta_hari", durasi_hari, {
      jenis: "antre",
    });
    emitRealtimeEvent({ topic: "reservasi", action: "created", pengguna_id: penggunaId, entity_id: reservasi.id });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: penggunaId, target_peran: "warga" });

    return NextResponse.json(
      { data: reservasi, posisi_antrean: posisiAntrean },
      { status: 201 }
    );
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(
        409,
        "CONCURRENT_REQUEST",
        "Antrean Berubah",
        "Data baru saja berubah. Muat ulang halaman dan coba masuk antrean kembali."
      );
    }
    console.error("Antre POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal masuk antrean.");
  }
}
