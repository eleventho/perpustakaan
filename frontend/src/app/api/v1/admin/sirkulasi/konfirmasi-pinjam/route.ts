import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";
import { buatKodeTransaksi } from "@/server/kode-transaksi";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import {
  durasiHariKonfirmasiSchema,
  tentukanDurasiHariPinjaman,
} from "@/server/durasi-pinjaman";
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

const konfirmasiSchema = z.object({
  pengguna_id: z.string().min(1),
  kode_barcode: z.string().trim().min(1),
  durasi_hari: durasiHariKonfirmasiSchema,
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = konfirmasiSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Data peminjaman tidak lengkap.");
    }

    const { pengguna_id, kode_barcode, durasi_hari } = parsed.data;

    let kedaluwarsaDiproses: HasilKedaluwarsa[] = [];
    const hasilTransaksi = await prisma.$transaction(async (tx) => {
      await kunciTransaksiOpname(tx);
      const sesiOpname = await cariSesiOpnameBelumTuntas(tx);
      if (sesiOpname) {
        metric("sirkulasi.pinjaman.ditahan_opname", 1, {
          hasil: "ditolak",
        });
        return {
          error: {
            status: 409,
            code: "SESI_OPNAME_BERLANGSUNG",
            title: "Peminjaman Ditahan",
            detail: `Peminjaman baru ditahan selama sesi stock opname "${sesiOpname.judul}" belum dituntaskan.`,
          },
        };
      }

      const eksemplarAwal = await tx.eksemplar.findFirst({
        where: { kode_barcode: { equals: kode_barcode, mode: "insensitive" }, deleted_at: null },
        select: { id: true, buku_id: true },
      });
      if (!eksemplarAwal) {
        return { error: { status: 404, code: "COPY_NOT_FOUND", title: "Eksemplar Tidak Ditemukan", detail: `Barcode ${kode_barcode} tidak terdaftar.` } };
      }

      kedaluwarsaDiproses = await prosesPengajuanKedaluwarsaMenjelangAksi(
        tx,
        { pengguna_id, buku_id: eksemplarAwal.buku_id }
      );

      const [warga, eksemplar] = await Promise.all([
        tx.pengguna.findUnique({ where: { id: pengguna_id } }),
        tx.eksemplar.findUnique({
          where: { id: eksemplarAwal.id },
          include: { buku: true },
        }),
      ]);
      if (!warga || warga.deleted_at) {
        return { error: { status: 404, code: "USER_NOT_FOUND", title: "Warga Tidak Ditemukan", detail: "Data anggota tidak ditemukan." } };
      }
      if (!eksemplar) {
        return { error: { status: 404, code: "COPY_NOT_FOUND", title: "Eksemplar Tidak Ditemukan", detail: `Barcode ${kode_barcode} tidak terdaftar.` } };
      }

      await kunciBukuSirkulasi(tx, eksemplar.buku_id);

      if (eksemplar.status === "tersedia") {
        const promoted = await promosikanAntreanFIFO(tx, eksemplar.buku_id, eksemplar.id);
        if (promoted) {
          return {
            error: { status: 409, code: "FIFO_PRIORITY", title: "Antrean Mendapat Giliran", detail: "Eksemplar ini sudah dialokasikan kepada anggota yang lebih dahulu mengantre." },
            promoted,
          };
        }
      }

      if (warga.status_blokir !== "normal") {
        return { error: { status: 403, code: "USER_BLOCKED", title: "Akun Terblokir", detail: "Warga sedang dalam masa pemblokiran sirkulasi." } };
      }

      const [denda, pinjamanAktif] = await Promise.all([
        tx.denda.findFirst({
          where: {
            pengguna_id: warga.id,
            status: "belum_lunas",
            nominal: { gt: 0 },
          },
          select: { id: true },
        }),
        tx.pinjaman.findFirst({ where: { pengguna_id: warga.id, status: { in: ["aktif", "terlambat"] } }, select: { id: true } }),
      ]);
      if (denda) {
        return { error: { status: 403, code: "UNPAID_FINE", title: "Denda Belum Lunas", detail: "Warga memiliki denda belum lunas." } };
      }
      if (pinjamanAktif) {
        return { error: { status: 409, code: "ACTIVE_LOAN_EXISTS", title: "Sudah Meminjam", detail: "Warga sudah memiliki 1 pinjaman aktif." } };
      }

      if (["dipinjam", "rusak", "hilang"].includes(eksemplar.status)) {
        return { error: { status: 409, code: "COPY_UNAVAILABLE", title: "Eksemplar Tidak Tersedia", detail: `Eksemplar ${eksemplar.kode_barcode} berstatus ${eksemplar.status}.` } };
      }

      let reservasiTerkaitId: string | null = null;
      let durasiHariDiminta: number | null = null;
      let jalur = "langsung_offline";

      if (eksemplar.status === "direservasi") {
        const resv = await tx.reservasi.findFirst({
          where: { eksemplar_id: eksemplar.id, status: "siap_diambil" },
          select: { id: true, pengguna_id: true, durasi_hari: true },
        });
        if (!resv || resv.pengguna_id !== warga.id) {
          return {
            error: {
              status: 409,
              code: "COPY_RESERVED_OTHER",
              title: "Eksemplar Direservasi Warga Lain",
              detail: "Eksemplar buku tidak dapat dipinjam. Buku ini sedang dialokasikan untuk pengajuan peminjaman warga lain. Silakan pilih eksemplar buku lain yang tersedia.",
            },
          };
        }
        reservasiTerkaitId = resv.id;
        durasiHariDiminta = resv.durasi_hari;
        jalur = "reservasi_online";
      } else {
        const resvLain = await tx.reservasi.findFirst({
          where: { pengguna_id: warga.id, status: "siap_diambil" },
          select: { id: true },
        });
        if (resvLain) {
          return { error: { status: 409, code: "OTHER_RESERVATION_ACTIVE", title: "Memiliki Pengajuan Lain", detail: "Warga memiliki pengajuan peminjaman aktif pada eksemplar lain." } };
        }
      }

      const kebijakan =
        durasi_hari === undefined && durasiHariDiminta === null
          ? await tx.kebijakanSistem.findUnique({
              where: { id: "default" },
              select: { durasi_pinjam_hari: true },
            })
          : null;
      const durasiDisetujui = tentukanDurasiHariPinjaman({
        durasi_hari_disetujui: durasi_hari,
        durasi_hari_diminta: durasiHariDiminta,
        durasi_standar_hari: kebijakan?.durasi_pinjam_hari ?? 7,
      });
      const tanggalPinjam = new Date();
      const tanggalJatuhTempo = new Date(tanggalPinjam.getTime() + durasiDisetujui * 24 * 60 * 60 * 1000);

      await tx.eksemplar.update({
        where: { id: eksemplar.id },
        data: { status: "dipinjam" },
      });

      if (reservasiTerkaitId) {
        await tx.reservasi.update({
          where: { id: reservasiTerkaitId },
          data: { status: "selesai" },
        });
      }

      const created = await tx.pinjaman.create({
        data: {
          kode_pinjaman: buatKodeTransaksi("PNJ"),
          pengguna_id: warga.id,
          eksemplar_id: eksemplar.id,
          reservasi_id: reservasiTerkaitId,
          jalur,
          tanggal_pinjam: tanggalPinjam,
          tanggal_jatuh_tempo: tanggalJatuhTempo,
          status: "aktif",
          petugas_id: auth.pengguna.id,
        },
      });

      await tx.notifikasi.create({
        data: {
          pengguna_id: warga.id,
          target_peran: "warga",
          judul: "Peminjaman Dikonfirmasi",
          pesan: `Anda meminjam "${eksemplar.buku.judul}" (${eksemplar.kode_barcode}) dengan kode peminjaman ${created.kode_pinjaman}. Jatuh tempo: ${tanggalJatuhTempo.toLocaleDateString("id-ID")}.`,
          tautan: "/profil?tab=peminjaman",
        },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "konfirmasi_pinjam",
        pesan_commit: `Serah terima ${eksemplar.kode_barcode} ke ${warga.nomor_induk} (${created.kode_pinjaman}, ${durasiDisetujui} hari)`,
        tabel: "pinjaman",
        entitas_id: created.id,
        data_baru: {
          kode_pinjaman: created.kode_pinjaman,
          kode_barcode: eksemplar.kode_barcode,
          durasi_hari_diminta: durasiHariDiminta,
          durasi_hari_disetujui: durasiDisetujui,
        },
      });

      return { data: { ...created, durasi_hari: durasiDisetujui } };
    }, { isolationLevel: "Serializable" });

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
    const pinjaman = hasilTransaksi.data;

    metric("sirkulasi.pinjaman.durasi_hari", pinjaman.durasi_hari, {
      jalur: pinjaman.jalur,
    });
    emitRealtimeEvent({ topic: "pinjaman", action: "created", pengguna_id: pinjaman.pengguna_id, entity_id: pinjaman.id });
    emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: pinjaman.eksemplar_id });
    emitRealtimeEvent({ topic: "reservasi", action: "updated", pengguna_id: pinjaman.pengguna_id });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: pinjaman.pengguna_id, target_peran: "warga" });
    invalidateCatalogCache();

    return NextResponse.json({ data: pinjaman }, { status: 201 });
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(
        409,
        "CONCURRENT_REQUEST",
        "Data Sirkulasi Berubah",
        "Data baru saja berubah. Muat ulang halaman dan pastikan identitas anggota serta barcode, lalu coba kembali."
      );
    }
    console.error("Konfirmasi pinjam error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses konfirmasi peminjaman.");
  }
}
