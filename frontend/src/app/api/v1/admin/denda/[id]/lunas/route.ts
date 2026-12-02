import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";

const lunasSchema = z.object({
  status: z.enum(["lunas", "dibebaskan"]).default("lunas"),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = lunasSchema.safeParse(body);
    const targetStatus = parsed.success ? parsed.data.status : "lunas";

    const denda = await prisma.denda.findUnique({ where: { id } });
    if (!denda || denda.status !== "belum_lunas") {
      return problemResponse(404, "NOT_FOUND", "Denda Tidak Ditemukan", "Denda tidak ditemukan atau sudah diselesaikan.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.denda.update({
        where: { id: denda.id },
        data: { status: targetStatus, dilunasi_pada: new Date() },
      });

      await tx.notifikasi.create({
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
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Denda lunas error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui status denda.");
  }
}
