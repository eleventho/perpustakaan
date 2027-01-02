import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { emitRealtimeEvent } from "@/server/realtime";
import { punyaAksesSesi } from "@/server/akses-sesi";
import { normalisasi_uid_rfid } from "@/lib/uid-rfid";

type RouteContext = { params: Promise<{ slug: string }> };
const nomorIndukSchema = z.string().trim().min(1).max(128);
const inputSchema = z.discriminatedUnion("aksi", [
  z.object({
    aksi: z.enum(["input", "ubah"]),
    peserta_id: z.string().min(1),
    buku_id: z.string().min(1).nullable().optional(),
    judul_buku: z.string().trim().min(1).max(200),
    penulis_buku: z.string().trim().max(160).nullable().optional(),
    halaman_dari: z.number().int().positive(),
    halaman_sampai: z.number().int().positive(),
  }).refine((data) => data.halaman_sampai >= data.halaman_dari, {
    path: ["halaman_sampai"],
    message: "Halaman sampai harus sama atau lebih besar dari halaman awal.",
  }),
  z.object({
    aksi: z.literal("hapus"),
    peserta_id: z.string().min(1),
  }),
]);

export async function GET(request: NextRequest, context: RouteContext) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const nomorInduk = request.nextUrl.searchParams.get("nomor_induk");
    const uidRfid = request.nextUrl.searchParams.get("uid_rfid");
    const uidRfidNormal = uidRfid ? normalisasi_uid_rfid(uidRfid) : null;
    const parsedNomor = uidRfid === null
      ? nomorIndukSchema.safeParse(nomorInduk)
      : null;
    if (
      (uidRfid !== null && (!uidRfidNormal || nomorInduk !== null)) ||
      (uidRfid === null && !parsedNomor?.success)
    ) {
      hasil = "validasi";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Identitas Tidak Valid",
        uidRfid !== null
          ? "UID RFID tidak valid."
          : "Masukkan nomor induk warga."
      );
    }

    const { slug } = await context.params;
    const sesi = await prisma.sesiLiterasi.findFirst({
      where: { slug, deleted_at: null },
      select: { id: true, status: true },
    });
    if (!sesi) {
      hasil = "tidak_ditemukan";
      return problemResponse(404, "NOT_FOUND", "Sesi Tidak Ditemukan", "Sesi Pekan Literasi tidak ditemukan.");
    }
    if (sesi.status !== "aktif") {
      hasil = "konflik";
      return problemResponse(409, "SESSION_CLOSED", "Sesi Sudah Selesai", "Input bacaan tidak tersedia setelah sesi selesai.");
    }
    if (!punyaAksesSesi(request, auth, "literasi", slug)) {
      hasil = "kode_diperlukan";
      return problemResponse(
        403,
        "KODE_AKSES_DIPERLUKAN",
        "PIN Sesi Diperlukan",
        "Verifikasi PIN sesi sebelum memindai kartu peserta."
      );
    }

    const peserta = await prisma.pesertaLiterasi.findFirst({
      where: {
        sesi_id: sesi.id,
        pengguna: uidRfidNormal
          ? { uid_rfid: uidRfidNormal }
          : {
              nomor_induk: {
                equals: parsedNomor?.data ?? "",
                mode: "insensitive",
              },
            },
      },
      select: {
        id: true,
        status: true,
        buku_id: true,
        judul_buku: true,
        penulis_buku: true,
        halaman_dari: true,
        halaman_sampai: true,
        metode: true,
        waktu_input: true,
        pengguna: {
          select: {
            id: true,
            nama_lengkap: true,
            nomor_induk: true,
            jabatan: true,
            kelas: true,
            jurusan: true,
          },
        },
        penginput: { select: { nama_lengkap: true } },
      },
    });
    if (!peserta) {
      hasil = "tidak_ditemukan";
      return problemResponse(
        404,
        "NOT_FOUND",
        "Warga Tidak Ditemukan",
        uidRfidNormal
          ? "Kartu RFID tidak cocok dengan peserta pada sesi ini."
          : "Nomor induk tidak cocok dengan peserta sesi ini."
      );
    }

    hasil = "berhasil";
    return NextResponse.json({
      data: {
        ...peserta,
        waktu_input: peserta.waktu_input?.toISOString() ?? null,
      },
    });
  } catch (error) {
    console.error("Admin peserta Pekan Literasi scan GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memeriksa kartu warga.");
  } finally {
    metric("literasi.peserta.kartu_diperiksa", 1, { outcome: hasil });
    metric("literasi.peserta.kartu_diperiksa.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }
    const { slug } = await context.params;
    const parsed = inputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(422, "VALIDATION_ERROR", "Data Bacaan Tidak Valid", parsed.error.issues[0]?.message ?? "Periksa kembali data bacaan.");
    }

    const sesi = await prisma.sesiLiterasi.findFirst({
      where: { slug, deleted_at: null },
      select: { id: true, status: true },
    });
    if (!sesi) {
      hasil = "tidak_ditemukan";
      return problemResponse(404, "NOT_FOUND", "Sesi Tidak Ditemukan", "Sesi Pekan Literasi tidak ditemukan.");
    }
    if (sesi.status !== "aktif") {
      hasil = "konflik";
      return problemResponse(409, "SESSION_CLOSED", "Sesi Sudah Selesai", "Data bacaan tidak dapat diubah setelah sesi selesai.");
    }
    if (!punyaAksesSesi(request, auth, "literasi", slug)) {
      hasil = "kode_diperlukan";
      return problemResponse(
        403,
        "KODE_AKSES_DIPERLUKAN",
        "PIN Sesi Diperlukan",
        "Verifikasi PIN sesi sebelum mengubah data bacaan."
      );
    }

    const peserta = await prisma.pesertaLiterasi.findFirst({
      where: { id: parsed.data.peserta_id, sesi_id: sesi.id },
      select: {
        id: true,
        pengguna_id: true,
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
      return problemResponse(404, "NOT_FOUND", "Peserta Tidak Ditemukan", "Peserta tidak termasuk dalam sesi ini.");
    }

    const buku = parsed.data.aksi === "hapus" || !parsed.data.buku_id
      ? null
      : await prisma.buku.findUnique({
          where: { id: parsed.data.buku_id },
          select: { id: true, judul: true, penulis: true },
        });
    if (parsed.data.aksi !== "hapus" && parsed.data.buku_id && !buku) {
      hasil = "validasi";
      return problemResponse(422, "BOOK_NOT_FOUND", "Buku Tidak Ditemukan", "Pilih buku dari katalog atau hapus pilihan buku.");
    }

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
    const sekarang = new Date();
    const dataSesudah = parsed.data.aksi === "hapus"
      ? {
          status: "tidak_hadir" as const,
          buku_id: null,
          judul_buku: null,
          penulis_buku: null,
          halaman_dari: null,
          halaman_sampai: null,
          metode: null,
          diinput_oleh_id: null,
          waktu_input: null,
        }
      : {
          status: "hadir" as const,
          buku_id: buku?.id ?? null,
          judul_buku: parsed.data.judul_buku,
          penulis_buku: parsed.data.penulis_buku?.trim() || buku?.penulis || null,
          halaman_dari: parsed.data.halaman_dari,
          halaman_sampai: parsed.data.halaman_sampai,
          metode: "kiosk" as const,
          diinput_oleh_id: auth.pengguna.id,
          waktu_input: sekarang,
        };

    const tersimpan = await prisma.$transaction(async (tx) => {
      const sesiTerkunci = await tx.$queryRaw<Array<{ status: string; deleted_at: Date | null }>>`
        SELECT "status", "deleted_at"
        FROM "sesi_literasi"
        WHERE "id" = ${sesi.id}
        FOR UPDATE
      `;
      if (!sesiTerkunci[0] || sesiTerkunci[0].status !== "aktif" || sesiTerkunci[0].deleted_at) {
        return false;
      }
      await tx.pesertaLiterasi.update({ where: { id: peserta.id }, data: dataSesudah });
      await tx.riwayatLiterasi.create({
        data: {
          peserta_id: peserta.id,
          diubah_oleh_id: auth.pengguna.id,
          aksi: parsed.data.aksi,
          metode: parsed.data.aksi === "hapus" ? peserta.metode : "kiosk",
          data_sebelum: sebelum as Prisma.InputJsonValue,
          data_sesudah: parsed.data.aksi === "hapus"
            ? { status: "tidak_hadir" }
            : {
                ...dataSesudah,
                waktu_input: sekarang.toISOString(),
              },
        },
      });
      return true;
    });
    if (!tersimpan) {
      hasil = "konflik";
      return problemResponse(409, "SESSION_CLOSED", "Sesi Sudah Selesai", "Data bacaan tidak dapat diubah setelah sesi selesai.");
    }

    emitRealtimeEvent({
      topic: "literasi",
      action: "updated",
      pengguna_id: peserta.pengguna_id,
      entity_id: peserta.id,
    });
    hasil = "berhasil";
    metric(`literasi.peserta.${parsed.data.aksi}`, 1, { outcome: hasil, metode: "kiosk" });
    return NextResponse.json({ data: { peserta_id: peserta.id, status: dataSesudah.status } });
  } catch (error) {
    console.error("Admin peserta Pekan Literasi PATCH error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menyimpan data bacaan.");
  } finally {
    metric("literasi.peserta.diperbarui.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
