import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  kunciTanggalDatabase,
  tanggalDatabase,
  tanggalValid,
} from "@/lib/kalender-operasional";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { catatAuditCommit } from "@/server/audit";
import { problemResponse } from "@/server/errors";
import { emitRealtimeEvent } from "@/server/realtime";

const perubahanAgendaSchema = z
  .object({
    tanggal: z.string().optional(),
    judul: z.string().trim().min(1).max(120).optional(),
    catatan: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0);

type AgendaContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: AgendaContext) {
  const mulai = performance.now();
  let outcome = "error";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      outcome = "tidak_berwenang";
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      outcome = "json_tidak_valid";
      return problemResponse(
        400,
        "INVALID_JSON",
        "Format Tidak Valid",
        "Isi permintaan agenda harus berupa JSON yang valid."
      );
    }
    const parsed = perubahanAgendaSchema.safeParse(body);
    if (
      !parsed.success ||
      (parsed.data.tanggal !== undefined && !tanggalValid(parsed.data.tanggal))
    ) {
      outcome = "validasi_gagal";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.success
          ? "Tanggal agenda harus menggunakan format YYYY-MM-DD."
          : parsed.error.issues[0]?.message || "Perubahan agenda tidak valid."
      );
    }

    const { id } = await context.params;
    const hasil = await prisma.$transaction(async (tx) => {
      const sebelum = await tx.agendaOperasional.findFirst({
        where: { id, dihapus_pada: null },
      });
      if (!sebelum) return null;

      const diperbarui = await tx.agendaOperasional.update({
        where: { id },
        data: {
          ...(parsed.data.tanggal
            ? { tanggal: tanggalDatabase(parsed.data.tanggal) }
            : {}),
          ...(parsed.data.judul !== undefined
            ? { judul: parsed.data.judul }
            : {}),
          ...(parsed.data.catatan !== undefined
            ? { catatan: parsed.data.catatan }
            : {}),
          diubah_oleh_id: auth.pengguna.id,
        },
      });
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran:
          auth.pengguna.is_admin_master ||
          auth.pengguna.peran.includes("admin_master")
            ? "admin_master"
            : "admin",
        aksi: "ubah_agenda_operasional",
        pesan_commit: `Mengubah agenda "${sebelum.judul}"`,
        tabel: "agenda_operasional",
        entitas_id: id,
        data_lama: {
          tanggal: kunciTanggalDatabase(sebelum.tanggal),
          judul: sebelum.judul,
          catatan: sebelum.catatan,
        },
        data_baru: {
          tanggal: kunciTanggalDatabase(diperbarui.tanggal),
          judul: diperbarui.judul,
          catatan: diperbarui.catatan,
        },
      });
      return diperbarui;
    });

    if (!hasil) {
      outcome = "tidak_ditemukan";
      return problemResponse(
        404,
        "AGENDA_NOT_FOUND",
        "Agenda Tidak Ditemukan",
        "Agenda tidak ditemukan atau sudah dibatalkan."
      );
    }

    emitRealtimeEvent({
      topic: "kalender_operasional",
      action: "updated",
      entity_id: id,
    });
    outcome = "success";
    return NextResponse.json({
      data: {
        id: hasil.id,
        tanggal: kunciTanggalDatabase(hasil.tanggal),
        judul: hasil.judul,
        catatan: hasil.catatan,
        updated_at: hasil.updated_at.toISOString(),
      },
    });
  } catch (error) {
    console.error("Admin kalender operasional agenda PATCH error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memperbarui agenda operasional."
    );
  } finally {
    metric("kalender_operasional.agenda.mutasi", 1, { outcome });
    metric(
      "kalender_operasional.agenda.durasi_ms",
      performance.now() - mulai,
      { outcome }
    );
  }
}

export async function DELETE(_request: NextRequest, context: AgendaContext) {
  const mulai = performance.now();
  let outcome = "error";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      outcome = "tidak_berwenang";
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    const { id } = await context.params;
    const sekarang = new Date();
    const agenda = await prisma.$transaction(async (tx) => {
      const sebelum = await tx.agendaOperasional.findFirst({
        where: { id, dihapus_pada: null },
      });
      if (!sebelum) return null;

      const dihapus = await tx.agendaOperasional.update({
        where: { id },
        data: {
          dihapus_pada: sekarang,
          dihapus_oleh_id: auth.pengguna.id,
          diubah_oleh_id: auth.pengguna.id,
        },
      });
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran:
          auth.pengguna.is_admin_master ||
          auth.pengguna.peran.includes("admin_master")
            ? "admin_master"
            : "admin",
        aksi: "hapus_agenda_operasional",
        pesan_commit: `Membatalkan agenda "${sebelum.judul}"`,
        tabel: "agenda_operasional",
        entitas_id: id,
        data_lama: {
          tanggal: kunciTanggalDatabase(sebelum.tanggal),
          judul: sebelum.judul,
          catatan: sebelum.catatan,
        },
        data_baru: {
          dihapus_pada: sekarang.toISOString(),
          dihapus_oleh_id: auth.pengguna.id,
        },
      });
      return dihapus;
    });

    if (!agenda) {
      outcome = "tidak_ditemukan";
      return problemResponse(
        404,
        "AGENDA_NOT_FOUND",
        "Agenda Tidak Ditemukan",
        "Agenda tidak ditemukan atau sudah dibatalkan."
      );
    }

    emitRealtimeEvent({
      topic: "kalender_operasional",
      action: "deleted",
      entity_id: id,
    });
    outcome = "success";
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Admin kalender operasional agenda DELETE error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal membatalkan agenda operasional."
    );
  } finally {
    metric("kalender_operasional.agenda.mutasi", 1, { outcome });
    metric(
      "kalender_operasional.agenda.durasi_ms",
      performance.now() - mulai,
      { outcome }
    );
  }
}
