import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { emitRealtimeEvent } from "@/server/realtime";
import { ALASAN_LAPORAN_LABEL_MAP } from "@/lib/review-report";
import { buatSnapshotUlasan } from "@/server/ulasan-snapshot";

const laporSchema = z.object({
  alasan: z.enum([
    "kata_kasar",
    "konten_tidak_pantas",
    "spoiler",
    "tidak_relevan",
    "spam",
    "privasi",
    "lainnya",
  ]),
  deskripsi: z
    .string()
    .trim()
    .max(500, "Deskripsi alasan maksimal 500 karakter")
    .optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(
        401,
        "UNAUTHORIZED",
        "Belum Masuk",
        "Silakan masuk terlebih dahulu untuk melaporkan ulasan."
      );
    }

    const { id: ulasanId } = await context.params;
    const body = await request.json();
    const parsed = laporSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Format laporan tidak valid."
      );
    }

    const { alasan, deskripsi } = parsed.data;
    if (alasan === "lainnya" && (!deskripsi || deskripsi.length < 5)) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Deskripsi Diperlukan",
        "Jelaskan alasan pelaporan minimal 5 karakter."
      );
    }

    const penggunaPelapor = await prisma.pengguna.findUnique({
      where: { id: sesi.pengguna.id },
      select: { blokir_laporan_ulasan_hingga: true },
    });
    if (
      penggunaPelapor?.blokir_laporan_ulasan_hingga &&
      penggunaPelapor.blokir_laporan_ulasan_hingga > new Date()
    ) {
      return problemResponse(
        403,
        "REPORTING_RESTRICTED",
        "Fitur Pelaporan Dibatasi",
        `Anda dapat mengirim laporan ulasan kembali setelah ${penggunaPelapor.blokir_laporan_ulasan_hingga.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}.`
      );
    }

    const ulasan = await prisma.ulasan.findUnique({
      where: { id: ulasanId },
      include: {
        buku: {
          select: {
            id: true,
            slug: true,
            judul: true,
            penulis: true,
            isbn: true,
            nomor_panggil: true,
            cover_url: true,
          },
        },
        pengguna: {
          select: {
            id: true,
            nama_lengkap: true,
            nomor_induk: true,
            jabatan: true,
            kelas: true,
            jurusan: true,
            foto_url: true,
          },
        },
      },
    });

    if (!ulasan || ulasan.disembunyikan || ulasan.dihapus_pada) {
      return problemResponse(
        404,
        "REVIEW_NOT_FOUND",
        "Ulasan Tidak Ditemukan",
        "Ulasan yang dilaporkan tidak ditemukan atau sudah ditangani."
      );
    }

    if (ulasan.pengguna_id === sesi.pengguna.id) {
      return problemResponse(
        400,
        "SELF_REPORT_FORBIDDEN",
        "Tidak Dapat Melaporkan",
        "Anda tidak dapat melaporkan ulasan Anda sendiri."
      );
    }

    const existing = await prisma.laporanUlasan.findUnique({
      where: {
        ulasan_id_pelapor_id: {
          ulasan_id: ulasanId,
          pelapor_id: sesi.pengguna.id,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return problemResponse(
        409,
        "DUPLICATE_REPORT",
        "Sudah Dilaporkan",
        "Anda sudah melaporkan ulasan ini sebelumnya. Laporan sedang ditinjau admin."
      );
    }

    const kebijakan = await prisma.kebijakanSistem.findUnique({ where: { id: "default" } });
    const batasLaporan = kebijakan?.batas_laporan_ulasan_hari ?? 3;
    const todayKey = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const todayStart = new Date(`${todayKey}T00:00:00+07:00`);
    const laporanHariIni = await prisma.laporanUlasan.count({
      where: { pelapor_id: sesi.pengguna.id, created_at: { gte: todayStart } },
    });
    if (laporanHariIni >= batasLaporan) {
      return problemResponse(
        429,
        "DAILY_REPORT_LIMIT",
        "Batas Laporan Harian",
        `Anda sudah mencapai batas ${batasLaporan} laporan ulasan per hari.`
      );
    }

    const alasanText = ALASAN_LAPORAN_LABEL_MAP[alasan];

    const created = await prisma.$transaction(async (tx) => {
      const laporan = await tx.laporanUlasan.create({
        data: {
          ulasan_id: ulasanId,
          pelapor_id: sesi.pengguna.id,
          alasan,
          deskripsi: deskripsi || null,
          status: "menunggu",
          ulasan_snapshot: buatSnapshotUlasan(ulasan),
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
            judul: "Laporan Ulasan Masuk",
            pesan: `${sesi.pengguna.nama_lengkap} melaporkan ulasan pada buku "${ulasan.buku.judul}" - Alasan: ${alasanText}.`,
            tautan: `/admin/notifikasi/laporan/${laporan.id}`,
          })),
        });
      }

      return laporan;
    });

    emitRealtimeEvent({
      topic: "notifikasi",
      action: "created",
      target_peran: "admin",
    });

    return NextResponse.json(
      {
        ok: true,
        data: {
          id: created.id,
          status: created.status,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Laporan ulasan POST error:", err);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal mengirim laporan ulasan."
    );
  }
}
