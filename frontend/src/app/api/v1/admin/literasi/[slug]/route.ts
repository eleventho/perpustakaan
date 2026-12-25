import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import {
  hapusCookieAksesSesi,
  punyaAksesSesi,
} from "@/server/akses-sesi";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }
    const { slug } = await context.params;
    const aksesSesi = await prisma.sesiLiterasi.findFirst({
      where: { slug, deleted_at: null },
      select: { id: true, status: true },
    });
    if (!aksesSesi) {
      hasil = "tidak_ditemukan";
      return problemResponse(404, "NOT_FOUND", "Sesi Tidak Ditemukan", "Sesi Pekan Literasi tidak ditemukan.");
    }
    if (
      aksesSesi.status === "aktif" &&
      !punyaAksesSesi(_request, auth, "literasi", slug)
    ) {
      hasil = "kode_diperlukan";
      return problemResponse(
        403,
        "KODE_AKSES_DIPERLUKAN",
        "Kode Akses Diperlukan",
        "Masukkan PIN sesi untuk membuka sesi Pekan Literasi yang sedang berlangsung."
      );
    }
    const sesi = await prisma.sesiLiterasi.findUnique({
      where: { id: aksesSesi.id },
      select: {
        id: true,
        slug: true,
        judul: true,
        status: true,
        created_at: true,
        selesai_pada: true,
        pembuat: { select: { nama_lengkap: true } },
        peserta: {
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
          orderBy: [{ pengguna: { nama_lengkap: "asc" } }, { id: "asc" }],
        },
      },
    });
    if (!sesi) {
      hasil = "tidak_ditemukan";
      return problemResponse(404, "NOT_FOUND", "Sesi Tidak Ditemukan", "Sesi Pekan Literasi tidak ditemukan.");
    }
    hasil = "berhasil";
    return NextResponse.json({
      data: {
        ...sesi,
        created_at: sesi.created_at.toISOString(),
        selesai_pada: sesi.selesai_pada?.toISOString() ?? null,
        peserta: sesi.peserta.map((peserta) => ({
          ...peserta,
          waktu_input: peserta.waktu_input?.toISOString() ?? null,
        })),
        ringkasan: {
          total: sesi.peserta.length,
          hadir: sesi.peserta.filter((peserta) => peserta.status === "hadir").length,
          tidak_hadir: sesi.peserta.filter((peserta) => peserta.status === "tidak_hadir").length,
        },
      },
    });
  } catch (error) {
    console.error("Admin Pekan Literasi detail GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat detail sesi.");
  } finally {
    metric("literasi.detail.dibaca", 1, { outcome: hasil });
    metric("literasi.detail.dibaca.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}

const selesaikanSchema = z.object({
  aksi: z.literal("selesaikan"),
  pin: z.string().regex(/^\d{4,12}$/),
});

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
    const parsed = selesaikanSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(422, "VALIDATION_ERROR", "Konfirmasi Tidak Valid", "Masukkan PIN untuk menyelesaikan sesi.");
    }

    const sesi = await prisma.sesiLiterasi.findFirst({
      where: { slug, deleted_at: null },
      select: { id: true, judul: true, status: true, pin_hash: true },
    });
    if (!sesi) {
      hasil = "tidak_ditemukan";
      return problemResponse(404, "NOT_FOUND", "Sesi Tidak Ditemukan", "Sesi Pekan Literasi tidak ditemukan.");
    }
    if (sesi.status !== "aktif") {
      hasil = "konflik";
      return problemResponse(409, "SESSION_CLOSED", "Sesi Sudah Selesai", "Sesi ini sudah ditutup.");
    }
    if (!(await bcrypt.compare(parsed.data.pin, sesi.pin_hash))) {
      hasil = "pin_salah";
      return problemResponse(403, "INVALID_PIN", "PIN Tidak Cocok", "Periksa kembali kode keamanan sesi.");
    }

    const selesai_pada = new Date();
    const diselesaikan = await prisma.$transaction(async (tx) => {
      const sesiTerkunci = await tx.$queryRaw<Array<{ status: string; deleted_at: Date | null }>>`
        SELECT "status", "deleted_at"
        FROM "sesi_literasi"
        WHERE "id" = ${sesi.id}
        FOR UPDATE
      `;
      if (!sesiTerkunci[0] || sesiTerkunci[0].status !== "aktif" || sesiTerkunci[0].deleted_at) {
        return false;
      }
      await tx.sesiLiterasi.update({
        where: { id: sesi.id },
        data: { status: "selesai", selesai_pada },
      });
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "selesaikan_sesi_literasi",
        pesan_commit: `Menyelesaikan sesi Pekan Literasi "${sesi.judul}".`,
        tabel: "sesi_literasi",
        entitas_id: sesi.id,
        data_lama: { status: sesi.status },
        data_baru: { status: "selesai", selesai_pada: selesai_pada.toISOString() },
      });
      return true;
    });
    if (!diselesaikan) {
      hasil = "konflik";
      return problemResponse(409, "SESSION_CLOSED", "Sesi Sudah Selesai", "Sesi ini sudah ditutup.");
    }
    emitRealtimeEvent({ topic: "literasi", action: "updated", target_peran: "all", entity_id: sesi.id });
    hasil = "berhasil";
    metric("literasi.sesi.diselesaikan", 1, { outcome: hasil });
    return await hapusCookieAksesSesi(
      NextResponse.json({ data: { status: "selesai", selesai_pada: selesai_pada.toISOString() } }),
      request,
      auth,
      "literasi",
      slug
    );
  } catch (error) {
    console.error("Admin Pekan Literasi PATCH error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menyelesaikan sesi.");
  } finally {
    metric("literasi.sesi.diselesaikan.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
