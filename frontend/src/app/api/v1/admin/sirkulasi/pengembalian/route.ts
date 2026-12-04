import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { promosikanAntreanFIFO } from "@/server/fifo";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";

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

    const eksemplar = await prisma.eksemplar.findFirst({
      where: { kode_barcode: { equals: kode_barcode, mode: "insensitive" }, deleted_at: null },
      include: { buku: true },
    });

    if (!eksemplar) {
      return problemResponse(404, "COPY_NOT_FOUND", "Eksemplar Tidak Ditemukan", `Barcode ${kode_barcode} tidak terdaftar.`);
    }

    const pinjaman = await prisma.pinjaman.findFirst({
      where: { eksemplar_id: eksemplar.id, status: { in: ["aktif", "terlambat"] } },
      include: { pengguna: true },
    });

    if (!pinjaman) {
      return problemResponse(409, "NO_ACTIVE_LOAN", "Tidak Sedang Dipinjam", `Eksemplar ${eksemplar.kode_barcode} tidak memiliki pinjaman aktif.`);
    }

    const kebijakan = await prisma.kebijakanSistem.findUnique({ where: { id: "default" } });
    const tarifPerHari = kebijakan?.denda_per_hari ?? 500;

    const now = new Date();
    const msPerDay = 24 * 60 * 60 * 1000;
    const diffDays = Math.floor((now.setHours(0, 0, 0, 0) - new Date(pinjaman.tanggal_jatuh_tempo).setHours(0, 0, 0, 0)) / msPerDay);
    const hariTerlambat = Math.max(0, diffDays);
    const dendaNominal = hariTerlambat * tarifPerHari;

    const hasil = await prisma.$transaction(async (tx) => {
      await tx.pinjaman.update({
        where: { id: pinjaman.id },
        data: {
          status: "selesai",
          tanggal_kembali: new Date(),
        },
      });

      let dendaCreated = null;
      if (dendaNominal > 0) {
        dendaCreated = await tx.denda.create({
          data: {
            pengguna_id: pinjaman.pengguna_id,
            pinjaman_id: pinjaman.id,
            jumlah_hari_terlambat: hariTerlambat,
            nominal: dendaNominal,
            status: "belum_lunas",
          },
        });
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

      await tx.notifikasi.create({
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

      return { denda: dendaCreated, antrean_dipromosikan: !!promoted };
    });

    emitRealtimeEvent({ topic: "pinjaman", action: "updated" });
    emitRealtimeEvent({ topic: "eksemplar", action: "updated" });
    emitRealtimeEvent({ topic: "reservasi", action: "updated" });
    emitRealtimeEvent({ topic: "denda", action: "updated" });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "all" });
    invalidateCatalogCache();

    return NextResponse.json({
      ok: true,
      hari_terlambat: hariTerlambat,
      denda_nominal: dendaNominal,
      ...hasil,
    });
  } catch (err) {
    console.error("Pengembalian error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses pengembalian buku.");
  }
}
