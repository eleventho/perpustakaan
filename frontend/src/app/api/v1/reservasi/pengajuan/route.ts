import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";

const pengajuanSchema = z.object({
  buku_id: z.string().min(1, "buku_id wajib diisi"),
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
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "buku_id wajib diisi.");
    }

    const { buku_id } = parsed.data;
    const pengguna = sesi.pengguna;

    if (pengguna.status_blokir !== "normal") {
      return problemResponse(
        403,
        "USER_BLOCKED",
        "Akun Terblokir",
        "Akun Anda sedang dalam masa pemblokiran sirkulasi sehingga tidak dapat mengajukan peminjaman."
      );
    }

    const dendaBelumLunas = await prisma.denda.findFirst({
      where: { pengguna_id: pengguna.id, status: "belum_lunas" },
    });
    if (dendaBelumLunas) {
      return problemResponse(
        403,
        "UNPAID_FINE",
        "Denda Belum Lunas",
        "Anda memiliki denda keterlambatan yang belum dilunasi. Lunasi denda di meja sirkulasi terlebih dahulu."
      );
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
        "Anda sudah memiliki pinjaman atau pengajuan/antrean aktif. Selesaikan terlebih dahulu sebelum mengajukan buku lain."
      );
    }

    const kebijakan = await prisma.kebijakanSistem.findUnique({ where: { id: "default" } });
    const batasJam = kebijakan?.batas_pengambilan_jam ?? 24;

    const result = await prisma.$transaction(async (tx) => {
      const eksemplarTersedia = await tx.eksemplar.findFirst({
        where: { buku_id, status: "tersedia", deleted_at: null },
        include: { buku: true },
        orderBy: { kode_barcode: "asc" },
      });

      if (!eksemplarTersedia) {
        throw new Error("NO_AVAILABLE_COPY");
      }

      const kodeReservasi = `RSV-${Date.now().toString().slice(-6)}`;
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
          waktu_tenggat: waktuTenggat,
        },
        include: { buku: true, eksemplar: true },
      });

      await tx.notifikasi.create({
        data: {
          pengguna_id: pengguna.id,
          target_peran: "warga",
          judul: "Pengajuan Peminjaman Berhasil",
          pesan: `Buku "${eksemplarTersedia.buku.judul}" (${eksemplarTersedia.kode_barcode}) disisihkan untuk Anda dengan kode ${kodeReservasi}. Ambil dalam ${batasJam} jam.`,
          tautan: "/profil?tab=antrean",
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
            pesan: `${pengguna.nama_lengkap} (${pengguna.nomor_induk}) mengajukan peminjaman buku "${eksemplarTersedia.buku.judul}" (${eksemplarTersedia.kode_barcode}).`,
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
        data_baru: { kode_reservasi: kodeReservasi, kode_barcode: eksemplarTersedia.kode_barcode },
      });

      return reservasi;
    });

    emitRealtimeEvent({ topic: "reservasi", action: "created", pengguna_id: pengguna.id, entity_id: result.id });
    emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: result.eksemplar_id ?? undefined });
    invalidateCatalogCache();
    emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: pengguna.id, target_peran: "warga" });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "admin" });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "NO_AVAILABLE_COPY") {
      return problemResponse(
        409,
        "NO_AVAILABLE_COPY",
        "Stok Habis",
        "Seluruh eksemplar buku sedang tidak tersedia. Silakan gunakan fitur Antre Buku."
      );
    }
    console.error("Pengajuan POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mengajukan peminjaman.");
  }
}
