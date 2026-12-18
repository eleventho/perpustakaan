import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { emitRealtimeEvent } from "@/server/realtime";

type RouteContext = { params: Promise<{ pesertaId: string }> };
const inputSchema = z.object({
  judul_buku: z.string().trim().min(1).max(200),
  penulis_buku: z.string().trim().max(160).nullable().optional(),
  buku_id: z.string().min(1).nullable().optional(),
  halaman_dari: z.number().int().positive(),
  halaman_sampai: z.number().int().positive(),
}).refine((data) => data.halaman_sampai >= data.halaman_dari, {
  path: ["halaman_sampai"],
  message: "Halaman sampai harus sama atau lebih besar dari halaman awal.",
});

export async function PATCH(request: NextRequest, context: RouteContext) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const sesiAktif = await ambilSesiAktif();
    if (!sesiAktif || !sesiAktif.pengguna.peran.includes("warga")) {
      hasil = "tidak_berwenang";
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }
    if (sesiAktif.pengguna.jabatan === "siswa") {
      hasil = "tidak_berwenang";
      return problemResponse(403, "FORBIDDEN", "Akses Tidak Tersedia", "Input mandiri hanya tersedia untuk Guru dan Staf.");
    }
    const { pesertaId } = await context.params;
    const parsed = inputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(422, "VALIDATION_ERROR", "Data Bacaan Tidak Valid", parsed.error.issues[0]?.message ?? "Periksa kembali data bacaan.");
    }

    const peserta = await prisma.pesertaLiterasi.findFirst({
      where: {
        id: pesertaId,
        pengguna_id: sesiAktif.pengguna.id,
        sesi: { status: "aktif", deleted_at: null },
      },
      select: {
        id: true,
        sesi_id: true,
        sesi: { select: { slug: true } },
        status: true,
        buku_id: true,
        judul_buku: true,
        penulis_buku: true,
        halaman_dari: true,
        halaman_sampai: true,
        metode: true,
        diinput_oleh_id: true,
        waktu_input: true,
      },
    });
    if (!peserta) {
      hasil = "tidak_ditemukan";
      return problemResponse(404, "NOT_FOUND", "Sesi Tidak Tersedia", "Sesi sudah selesai atau Anda bukan peserta sesi ini.");
    }
    const buku = parsed.data.buku_id
      ? await prisma.buku.findUnique({ where: { id: parsed.data.buku_id }, select: { id: true, penulis: true } })
      : null;
    if (parsed.data.buku_id && !buku) {
      hasil = "validasi";
      return problemResponse(422, "BOOK_NOT_FOUND", "Buku Tidak Ditemukan", "Pilih buku dari katalog atau hapus pilihan buku.");
    }

    const sekarang = new Date();
    const sebelum = {
      status: peserta.status,
      buku_id: peserta.buku_id,
      judul_buku: peserta.judul_buku,
      penulis_buku: peserta.penulis_buku,
      halaman_dari: peserta.halaman_dari,
      halaman_sampai: peserta.halaman_sampai,
      metode: peserta.metode,
      diinput_oleh_id: peserta.diinput_oleh_id,
      waktu_input: peserta.waktu_input?.toISOString() ?? null,
    };
    const dataSesudah = {
      status: "hadir" as const,
      buku_id: buku?.id ?? null,
      judul_buku: parsed.data.judul_buku,
      penulis_buku: parsed.data.penulis_buku?.trim() || buku?.penulis || null,
      halaman_dari: parsed.data.halaman_dari,
      halaman_sampai: parsed.data.halaman_sampai,
      metode: "mandiri" as const,
      diinput_oleh_id: sesiAktif.pengguna.id,
      waktu_input: sekarang,
    };
    const tersimpan = await prisma.$transaction(async (tx) => {
      const sesiTerkunci = await tx.$queryRaw<Array<{ status: string; deleted_at: Date | null }>>`
        SELECT "status", "deleted_at"
        FROM "sesi_literasi"
        WHERE "id" = ${peserta.sesi_id}
        FOR UPDATE
      `;
      if (!sesiTerkunci[0] || sesiTerkunci[0].status !== "aktif" || sesiTerkunci[0].deleted_at) {
        return false;
      }
      await tx.pesertaLiterasi.update({ where: { id: peserta.id }, data: dataSesudah });
      await tx.riwayatLiterasi.create({
        data: {
          peserta_id: peserta.id,
          diubah_oleh_id: sesiAktif.pengguna.id,
          aksi: peserta.status === "hadir" ? "ubah" : "input",
          metode: "mandiri",
          data_sebelum: sebelum as Prisma.InputJsonValue,
          data_sesudah: { ...dataSesudah, waktu_input: sekarang.toISOString() },
        },
      });
      return true;
    });
    if (!tersimpan) {
      hasil = "konflik";
      return problemResponse(409, "SESSION_CLOSED", "Sesi Sudah Selesai", "Sesi sudah selesai dan bacaan tidak dapat diubah.");
    }

    emitRealtimeEvent({
      topic: "literasi",
      action: "updated",
      pengguna_id: sesiAktif.pengguna.id,
      entity_id: peserta.id,
    });
    hasil = "berhasil";
    metric("literasi.peserta.mandiri", 1, { outcome: hasil });
    return NextResponse.json({ data: { status: "hadir", waktu_input: sekarang.toISOString() } });
  } catch (error) {
    console.error("Profil Pekan Literasi PATCH error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menyimpan bacaan.");
  } finally {
    metric("literasi.peserta.mandiri.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
