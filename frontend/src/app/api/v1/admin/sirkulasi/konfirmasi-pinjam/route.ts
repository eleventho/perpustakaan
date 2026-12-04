import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";

const konfirmasiSchema = z.object({
  pengguna_id: z.string().min(1),
  kode_barcode: z.string().trim().min(1),
  durasi_hari: z.number().int().min(1).max(30).default(7),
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

    const [warga, eksemplar] = await Promise.all([
      prisma.pengguna.findUnique({ where: { id: pengguna_id } }),
      prisma.eksemplar.findFirst({
        where: { kode_barcode: { equals: kode_barcode, mode: "insensitive" }, deleted_at: null },
        include: { buku: true },
      }),
    ]);

    if (!warga || warga.deleted_at) {
      return problemResponse(404, "USER_NOT_FOUND", "Warga Tidak Ditemukan", "Data anggota tidak ditemukan.");
    }
    if (!eksemplar) {
      return problemResponse(404, "COPY_NOT_FOUND", "Eksemplar Tidak Ditemukan", `Barcode ${kode_barcode} tidak terdaftar.`);
    }

    if (warga.status_blokir !== "normal") {
      return problemResponse(403, "USER_BLOCKED", "Akun Terblokir", "Warga sedang dalam masa pemblokiran sirkulasi.");
    }

    const denda = await prisma.denda.findFirst({
      where: { pengguna_id: warga.id, status: "belum_lunas" },
    });
    if (denda) {
      return problemResponse(403, "UNPAID_FINE", "Denda Belum Lunas", "Warga memiliki denda belum lunas.");
    }

    const pinjamanAktif = await prisma.pinjaman.findFirst({
      where: { pengguna_id: warga.id, status: { in: ["aktif", "terlambat"] } },
    });
    if (pinjamanAktif) {
      return problemResponse(409, "ACTIVE_LOAN_EXISTS", "Sudah Meminjam", "Warga sudah memiliki 1 pinjaman aktif.");
    }

    if (eksemplar.status === "dipinjam" || eksemplar.status === "rusak" || eksemplar.status === "hilang") {
      return problemResponse(
        409,
        "COPY_UNAVAILABLE",
        "Eksemplar Tidak Tersedia",
        `Eksemplar ${eksemplar.kode_barcode} berstatus ${eksemplar.status}.`
      );
    }

    let reservasiTerkaitId: string | null = null;
    let jalur = "langsung_offline";

    if (eksemplar.status === "direservasi") {
      const resv = await prisma.reservasi.findFirst({
        where: { eksemplar_id: eksemplar.id, status: "siap_diambil" },
      });
      if (!resv || resv.pengguna_id !== warga.id) {
        return problemResponse(
          409,
          "COPY_RESERVED_OTHER",
          "Eksemplar Direservasi Warga Lain",
          "Eksemplar buku tidak dapat dipinjam. Buku ini sedang dialokasikan untuk pengajuan peminjaman warga lain. Silakan pilih eksemplar buku lain yang tersedia."
        );
      }
      reservasiTerkaitId = resv.id;
      jalur = "reservasi_online";
    } else {
      // Pastikan warga tidak punya reservasi siap_diambil untuk buku lain
      const resvLain = await prisma.reservasi.findFirst({
        where: { pengguna_id: warga.id, status: "siap_diambil" },
      });
      if (resvLain) {
        return problemResponse(
          409,
          "OTHER_RESERVATION_ACTIVE",
          "Memiliki Pengajuan Lain",
          "Warga memiliki pengajuan peminjaman aktif pada eksemplar lain."
        );
      }
    }

    const tanggalPinjam = new Date();
    const tanggalJatuhTempo = new Date(tanggalPinjam.getTime() + durasi_hari * 24 * 60 * 60 * 1000);

    const pinjaman = await prisma.$transaction(async (tx) => {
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
          pesan: `Anda meminjam "${eksemplar.buku.judul}" (${eksemplar.kode_barcode}). Jatuh tempo: ${tanggalJatuhTempo.toLocaleDateString("id-ID")}.`,
          tautan: "/profil?tab=peminjaman",
        },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "konfirmasi_pinjam",
        pesan_commit: `Serah terima ${eksemplar.kode_barcode} ke ${warga.nomor_induk} (${durasi_hari} hari)`,
        tabel: "pinjaman",
        entitas_id: created.id,
      });

      return created;
    });

    emitRealtimeEvent({ topic: "pinjaman", action: "created", pengguna_id: pinjaman.pengguna_id, entity_id: pinjaman.id });
    emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: pinjaman.eksemplar_id });
    emitRealtimeEvent({ topic: "reservasi", action: "updated", pengguna_id: pinjaman.pengguna_id });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: pinjaman.pengguna_id, target_peran: "warga" });
    invalidateCatalogCache();

    return NextResponse.json({ data: pinjaman }, { status: 201 });
  } catch (err) {
    console.error("Konfirmasi pinjam error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses konfirmasi peminjaman.");
  }
}
