import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";

const antreSchema = z.object({
  buku_id: z.string().min(1, "buku_id wajib diisi"),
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
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "buku_id wajib diisi.");
    }

    const { buku_id } = parsed.data;
    const pengguna = sesi.pengguna;

    if (pengguna.status_blokir !== "normal") {
      return problemResponse(403, "USER_BLOCKED", "Akun Terblokir", "Akun Anda sedang terblokir.");
    }

    const dendaBelumLunas = await prisma.denda.findFirst({
      where: { pengguna_id: pengguna.id, status: "belum_lunas" },
    });
    if (dendaBelumLunas) {
      return problemResponse(403, "UNPAID_FINE", "Denda Belum Lunas", "Lunasi denda terlebih dahulu sebelum masuk antrean.");
    }

    const [pinjamanAktif, reservasiAktif] = await Promise.all([
      prisma.pinjaman.findFirst({
        where: { pengguna_id: pengguna.id, status: { in: ["aktif", "terlambat"] } },
      }),
      prisma.reservasi.findFirst({
        where: { pengguna_id: pengguna.id, status: { in: ["menunggu", "siap_diambil"] } },
      }),
    ]);

    if (pinjamanAktif || reservasiAktif) {
      return problemResponse(
        409,
        "ACTIVE_TRANSACTION_EXISTS",
        "Batas 1 Buku Aktif",
        "Anda sudah memiliki pinjaman atau pengajuan/antrean aktif."
      );
    }

    const buku = await prisma.buku.findUnique({
      where: { id: buku_id },
      include: { eksemplar: { where: { deleted_at: null } } },
    });
    if (!buku) {
      return problemResponse(404, "BOOK_NOT_FOUND", "Buku Tidak Ditemukan", "Koleksi buku tidak ditemukan.");
    }

    const tersediaCount = buku.eksemplar.filter((e) => e.status === "tersedia").length;
    if (tersediaCount > 0) {
      return problemResponse(
        409,
        "BOOK_AVAILABLE",
        "Buku Masih Tersedia",
        "Masih ada eksemplar yang tersedia. Gunakan tombol Ajukan Peminjaman."
      );
    }

    const antreanSaatIni = await prisma.reservasi.count({
      where: { buku_id, jenis: "antre", status: "menunggu" },
    });
    const maksAntrean = buku.eksemplar.length <= 5 ? 3 : 5;
    if (antreanSaatIni >= maksAntrean) {
      return problemResponse(409, "QUEUE_FULL", "Antrean Penuh", "Kuota antrean untuk buku ini sudah penuh.");
    }

    const reservasi = await prisma.$transaction(async (tx) => {
      const kodeReservasi = `ANT-${Date.now().toString().slice(-6)}`;
      const created = await tx.reservasi.create({
        data: {
          kode_reservasi: kodeReservasi,
          pengguna_id: pengguna.id,
          buku_id,
          jenis: "antre",
          status: "menunggu",
        },
        include: { buku: true },
      });

      await tx.notifikasi.create({
        data: {
          pengguna_id: pengguna.id,
          target_peran: "warga",
          judul: "Masuk Antrean Buku",
          pesan: `Anda masuk antrean #${antreanSaatIni + 1} untuk buku "${buku.judul}" (${kodeReservasi}).`,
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
      });

      return created;
    });

    emitRealtimeEvent({ topic: "reservasi", action: "created", pengguna_id: pengguna.id, entity_id: reservasi.id });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: pengguna.id, target_peran: "warga" });

    return NextResponse.json(
      { data: reservasi, posisi_antrean: antreanSaatIni + 1 },
      { status: 201 }
    );
  } catch (err) {
    console.error("Antre POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal masuk antrean.");
  }
}
