import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { tanggalDatabase, tanggalValid } from "@/lib/kalender-operasional";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { catatAuditCommit } from "@/server/audit";
import { problemResponse } from "@/server/errors";
import { emitRealtimeEvent } from "@/server/realtime";

const agendaSchema = z.object({
  tanggal: z.string(),
  judul: z.string().trim().min(1).max(120),
  catatan: z.string().trim().max(2000).default(""),
});

export async function POST(request: NextRequest) {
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
    const parsed = agendaSchema.safeParse(body);
    if (!parsed.success || !tanggalValid(parsed.data?.tanggal ?? "")) {
      outcome = "validasi_gagal";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.success
          ? "Tanggal agenda harus menggunakan format YYYY-MM-DD."
          : parsed.error.issues[0]?.message || "Data agenda tidak valid."
      );
    }

    const tanggal = tanggalDatabase(parsed.data.tanggal);
    const agenda = await prisma.$transaction(async (tx) => {
      const dibuat = await tx.agendaOperasional.create({
        data: {
          tanggal,
          judul: parsed.data.judul,
          catatan: parsed.data.catatan,
          dibuat_oleh_id: auth.pengguna.id,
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
        aksi: "buat_agenda_operasional",
        pesan_commit: `Membuat agenda "${dibuat.judul}" pada ${parsed.data.tanggal}`,
        tabel: "agenda_operasional",
        entitas_id: dibuat.id,
        data_baru: {
          tanggal: parsed.data.tanggal,
          judul: dibuat.judul,
          catatan: dibuat.catatan,
        },
      });
      return dibuat;
    });

    emitRealtimeEvent({
      topic: "kalender_operasional",
      action: "created",
      entity_id: agenda.id,
    });
    outcome = "success";
    return NextResponse.json(
      {
        data: {
          id: agenda.id,
          tanggal: parsed.data.tanggal,
          judul: agenda.judul,
          catatan: agenda.catatan,
          updated_at: agenda.updated_at.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin kalender operasional agenda POST error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal membuat agenda operasional."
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
