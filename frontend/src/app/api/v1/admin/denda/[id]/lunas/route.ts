import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { metric } from "@vercel/functions";

const lunasSchema = z.object({
  status: z.enum(["lunas", "dibebaskan"]).default("lunas"),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const mulai = performance.now();
  let hasil: "berhasil" | "ditolak" | "tidak_berwenang" | "gagal" = "gagal";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = lunasSchema.safeParse(body);
    const targetStatus = parsed.success ? parsed.data.status : "lunas";

    const denda = await prisma.denda.findUnique({
      where: { id },
      include: { pinjaman: { select: { status: true } } },
    });
    if (!denda || denda.status !== "belum_lunas") {
      hasil = "ditolak";
      return problemResponse(404, "NOT_FOUND", "Denda Tidak Ditemukan", "Denda tidak ditemukan atau sudah diselesaikan.");
    }
    if (denda.pinjaman.status !== "selesai") {
      hasil = "ditolak";
      return problemResponse(
        409,
        "PINJAMAN_BELUM_DIKEMBALIKAN",
        "Pinjaman Belum Diselesaikan",
        "Denda hanya dapat diselesaikan setelah buku dikembalikan atau kondisi rusak/hilang dikonfirmasi petugas."
      );
    }

    const notifikasi = await prisma.$transaction(async (tx) => {
      await tx.denda.update({
        where: { id: denda.id },
        data: { status: targetStatus, dilunasi_pada: new Date() },
      });

      const createdNotification = await tx.notifikasi.create({
        data: {
          pengguna_id: denda.pengguna_id,
          target_peran: "warga",
          judul: targetStatus === "lunas" ? "Denda Dilunasi" : "Denda Dibebaskan",
          pesan: `Denda sebesar Rp${denda.nominal.toLocaleString("id-ID")} telah dikonfirmasi ${targetStatus}.`,
          tautan: "/profil?tab=peminjaman",
        },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: `denda_${targetStatus}`,
        pesan_commit: `Admin menyelesaikan denda Rp${denda.nominal} (${targetStatus})`,
        tabel: "denda",
        entitas_id: denda.id,
      });
      return createdNotification;
    });

    emitRealtimeEvent({
      topic: "denda",
      action: "updated",
      pengguna_id: denda.pengguna_id,
      entity_id: denda.id,
    });
    emitRealtimeEvent({
      topic: "notifikasi",
      action: "created",
      pengguna_id: denda.pengguna_id,
      target_peran: "warga",
      entity_id: notifikasi.id,
    });
    metric("sirkulasi.denda.diselesaikan", 1, { status: targetStatus });
    hasil = "berhasil";

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Denda lunas error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui status denda.");
  } finally {
    metric("sirkulasi.denda.pelunasan.runs", 1, { outcome: hasil });
    metric("sirkulasi.denda.pelunasan.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
