import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";

const perpanjanganSchema = z.object({
  durasi_hari_diminta: z.number().int().min(1).max(14).default(7),
  alasan: z.string().trim().min(5, "Alasan perpanjangan minimal 5 karakter"),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const { id: pinjamanId } = await context.params;
    const body = await request.json();
    const parsed = perpanjanganSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Data perpanjangan tidak valid."
      );
    }

    const pinjaman = await prisma.pinjaman.findUnique({
      where: { id: pinjamanId },
      include: { eksemplar: { include: { buku: true } } },
    });

    if (!pinjaman || pinjaman.pengguna_id !== sesi.pengguna.id) {
      return problemResponse(404, "NOT_FOUND", "Pinjaman Tidak Ditemukan", "Data pinjaman tidak ditemukan.");
    }

    if (pinjaman.status !== "aktif") {
      return problemResponse(
        409,
        "INVALID_STATE",
        "Tidak Dapat Diperpanjang",
        "Hanya pinjaman berstatus aktif (belum terlambat/selesai) yang dapat diajukan perpanjangan."
      );
    }

    const dendaBelumLunas = await prisma.denda.findFirst({
      where: { pengguna_id: sesi.pengguna.id, status: "belum_lunas" },
    });
    if (dendaBelumLunas) {
      return problemResponse(403, "UNPAID_FINE", "Denda Belum Lunas", "Lunasi denda terlebih dahulu.");
    }

    const existingPending = await prisma.ajuanPerpanjangan.findFirst({
      where: { pinjaman_id: pinjaman.id, status: "menunggu" },
    });
    if (existingPending) {
      return problemResponse(
        409,
        "ALREADY_REQUESTED",
        "Ajuan Sedang Diproses",
        "Anda sudah memiliki pengajuan perpanjangan yang menunggu persetujuan."
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const ajuan = await tx.ajuanPerpanjangan.create({
        data: {
          pinjaman_id: pinjaman.id,
          pengguna_id: sesi.pengguna.id,
          durasi_hari_diminta: parsed.data.durasi_hari_diminta,
          alasan: parsed.data.alasan,
          status: "menunggu",
        },
      });

      // Notifikasi ke seluruh admin dan admin_master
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
            judul: "Ajuan Perpanjangan Pinjaman",
            pesan: `${sesi.pengguna.nama_lengkap} mengajukan perpanjangan +${parsed.data.durasi_hari_diminta} hari untuk "${pinjaman.eksemplar.buku.judul}".`,
            tautan: `/admin/peminjaman?ajuan=${ajuan.id}`,
          })),
        });
      }

      await catatAuditCommit(tx, {
        pengguna_id: sesi.pengguna.id,
        konteks_peran: "warga",
        aksi: "ajuan_perpanjangan",
        pesan_commit: `${sesi.pengguna.nomor_induk} mengajukan perpanjangan +${parsed.data.durasi_hari_diminta} hari`,
        tabel: "ajuan_perpanjangan",
        entitas_id: ajuan.id,
      });

      return ajuan;
    });

    emitRealtimeEvent({ topic: "perpanjangan", action: "created", pengguna_id: sesi.pengguna.id, entity_id: created.id });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "admin" });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Perpanjangan POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mengajukan perpanjangan.");
  }
}
