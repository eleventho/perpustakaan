import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { catatAuditCommit } from "@/server/audit";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";
import { metric } from "@vercel/functions";
import { hitungHariTerlambatKalenderWIB } from "@/server/denda-keterlambatan";
import {
  prosesPengajuanKedaluwarsaMenjelangAksi,
  terbitkanKedaluwarsaBatch,
  type HasilKedaluwarsa,
} from "@/server/pengingat-pengajuan";

const kembaliSchema = z.object({
  kode_barcode: z.string().trim().min(1),
  kondisi: z.enum(["baik", "rusak", "hilang"]).default("baik"),
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = kembaliSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Barcode eksemplar wajib diisi.");
    }

    const { kode_barcode, kondisi } = parsed.data;

    let kedaluwarsaDiproses: HasilKedaluwarsa[] = [];
    const hasilTransaksi = await prisma.$transaction(async (tx) => {
      const eksemplar = await tx.eksemplar.findFirst({
        where: { kode_barcode: { equals: kode_barcode, mode: "insensitive" }, deleted_at: null },
        include: { buku: true },
      });
      if (!eksemplar) {
        return { error: { status: 404, code: "COPY_NOT_FOUND", title: "Eksemplar Tidak Ditemukan", detail: `Barcode ${kode_barcode} tidak terdaftar.` } };
      }

      kedaluwarsaDiproses = await prosesPengajuanKedaluwarsaMenjelangAksi(
        tx,
        { buku_id: eksemplar.buku_id }
      );

      await kunciBukuSirkulasi(tx, eksemplar.buku_id);

      const pinjaman = await tx.pinjaman.findFirst({
        where: { eksemplar_id: eksemplar.id, status: { in: ["aktif", "terlambat"] } },
        select: {
          id: true,
          pengguna_id: true,
          tanggal_jatuh_tempo: true,
        },
      });
      if (!pinjaman) {
        return { error: { status: 409, code: "NO_ACTIVE_LOAN", title: "Tidak Sedang Dipinjam", detail: `Eksemplar ${eksemplar.kode_barcode} tidak memiliki pinjaman aktif.` } };
      }

      const kebijakan = await tx.kebijakanSistem.findUnique({
        where: { id: "default" },
        select: { denda_per_hari: true },
      });
      const tarifPerHari = kebijakan?.denda_per_hari ?? 500;
      const waktuKembali = new Date();
      const hariTerlambat = hitungHariTerlambatKalenderWIB(
        pinjaman.tanggal_jatuh_tempo,
        waktuKembali
      );
      const dendaNominal = hariTerlambat * tarifPerHari;

      await tx.pinjaman.update({
        where: { id: pinjaman.id },
        data: {
          status: "selesai",
          tanggal_kembali: waktuKembali,
        },
      });

      await tx.ajuanPerpanjangan.updateMany({
        where: {
          pinjaman_id: pinjaman.id,
          status: "menunggu",
        },
        data: {
          status: "ditolak",
          catatan_admin: "Otomatis dibatalkan karena buku telah dikembalikan.",
          diproses_oleh: auth.pengguna.id,
        },
      });

      let dendaFinal = null;
      if (dendaNominal > 0) {
        const dendaAktif = await tx.denda.findUnique({
          where: { pinjaman_id: pinjaman.id },
        });
        if (!dendaAktif) {
          dendaFinal = await tx.denda.create({
            data: {
              pengguna_id: pinjaman.pengguna_id,
              pinjaman_id: pinjaman.id,
              jumlah_hari_terlambat: hariTerlambat,
              nominal: dendaNominal,
              status: "belum_lunas",
            },
          });
        } else if (dendaAktif.status === "belum_lunas") {
          dendaFinal = await tx.denda.update({
            where: { id: dendaAktif.id },
            data: {
              jumlah_hari_terlambat: hariTerlambat,
              nominal: dendaNominal,
            },
          });
        } else {
          dendaFinal = dendaAktif;
        }
      }

      let promoted = null;
      if (kondisi === "baik") {
        promoted = await promosikanAntreanFIFO(tx, eksemplar.buku_id, eksemplar.id);
      } else {
        await tx.eksemplar.update({
          where: { id: eksemplar.id },
          data: { status: kondisi },
        });
      }

      const notifikasi = await tx.notifikasi.create({
        data: {
          pengguna_id: pinjaman.pengguna_id,
          target_peran: "warga",
          judul: "Buku Dikembalikan",
          pesan:
            dendaNominal > 0
              ? `"${eksemplar.buku.judul}" telah dikembalikan dengan keterlambatan ${hariTerlambat} hari (Denda Rp${dendaNominal.toLocaleString("id-ID")}).`
              : `"${eksemplar.buku.judul}" telah dikembalikan tepat waktu. Terima kasih.`,
          tautan: "/profil?tab=riwayat",
        },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "pengembalian_buku",
        pesan_commit: `Pengembalian ${eksemplar.kode_barcode} (${kondisi})${dendaNominal > 0 ? ` + denda Rp${dendaNominal}` : ""}`,
        tabel: "pinjaman",
        entitas_id: pinjaman.id,
      });

      return {
        data: {
          hari_terlambat: hariTerlambat,
          denda_nominal: dendaNominal,
          denda: dendaFinal,
          antrean_dipromosikan: !!promoted,
          promoted,
          realtime: {
            pengguna_id: pinjaman.pengguna_id,
            pinjaman_id: pinjaman.id,
            denda_id: dendaFinal?.id ?? null,
            notifikasi_id: notifikasi.id,
          },
        },
      };
    }, { isolationLevel: "Serializable", timeout: 15_000 });

    terbitkanKedaluwarsaBatch(kedaluwarsaDiproses);

    if (hasilTransaksi.error) {
      return problemResponse(
        hasilTransaksi.error.status,
        hasilTransaksi.error.code,
        hasilTransaksi.error.title,
        hasilTransaksi.error.detail
      );
    }
    const { promoted, realtime, ...hasil } = hasilTransaksi.data;

    if (realtime.denda_id) {
      metric("sirkulasi.denda.final_ditetapkan", 1, {
        outcome: "success",
        kondisi,
      });
    }

    if (promoted) {
      emitPromosiAntrean(promoted.pengguna_id, promoted.id, promoted.eksemplar_id);
    }
    emitRealtimeEvent({
      topic: "pinjaman",
      action: "updated",
      pengguna_id: realtime.pengguna_id,
      entity_id: realtime.pinjaman_id,
    });
    emitRealtimeEvent({
      topic: "notifikasi",
      action: "created",
      pengguna_id: realtime.pengguna_id,
      target_peran: "warga",
      entity_id: realtime.notifikasi_id,
    });
    if (realtime.denda_id) {
      emitRealtimeEvent({
        topic: "denda",
        action: "updated",
        pengguna_id: realtime.pengguna_id,
        entity_id: realtime.denda_id,
      });
    }
    emitRealtimeEvent({ topic: "pinjaman", action: "updated" });
    emitRealtimeEvent({ topic: "eksemplar", action: "updated" });
    emitRealtimeEvent({ topic: "reservasi", action: "updated" });
    emitRealtimeEvent({ topic: "denda", action: "updated" });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "all" });
    invalidateCatalogCache();

    return NextResponse.json({
      ok: true,
      ...hasil,
    });
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(
        409,
        "CONCURRENT_REQUEST",
        "Pengembalian Berubah",
        "Status eksemplar baru saja berubah. Muat ulang transaksi dan coba kembali."
      );
    }
    console.error("Pengembalian error:", {
      name: err instanceof Error ? err.name : typeof err,
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
      code:
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : undefined,
    });
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses pengembalian buku.");
  }
}
