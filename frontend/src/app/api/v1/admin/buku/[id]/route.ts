import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { invalidateCatalogCache } from "@/server/catalog";

const updateBookSchema = z.object({
  judul: z.string().trim().min(1).optional(),
  penulis: z.string().trim().min(1).optional(),
  penerbit: z.string().trim().min(1).optional(),
  tahun_terbit: z.number().int().min(1900).max(2100).optional(),
  isbn: z.string().trim().min(3).optional(),
  nomor_panggil: z.string().trim().optional(),
  sinopsis: z.string().trim().min(1).optional(),
  cover_url: z.string().trim().min(1).optional(),
  kategori_id: z.string().min(1).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateBookSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Data pembaruan buku tidak valid.");
    }

    const existing = await prisma.buku.findUnique({ where: { id } });
    if (!existing) {
      return problemResponse(404, "NOT_FOUND", "Buku Tidak Ditemukan", "Koleksi buku tidak ditemukan.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.buku.update({ where: { id }, data: parsed.data });
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "ubah_buku",
        pesan_commit: `Memperbarui metadata buku "${res.judul}"`,
        tabel: "buku",
        entitas_id: res.id,
      });
      return res;
    });

    invalidateCatalogCache();
    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("Admin buku PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui buku.");
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { id } = await context.params;
    const activeLoan = await prisma.pinjaman.findFirst({
      where: { eksemplar: { buku_id: id }, status: { in: ["aktif", "terlambat"] } },
    });
    if (activeLoan) {
      return problemResponse(409, "ACTIVE_LOAN", "Tidak Dapat Dihapus", "Masih ada eksemplar buku yang sedang dipinjam.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.eksemplar.updateMany({
        where: { buku_id: id },
        data: { deleted_at: new Date() },
      });
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "arsip_buku",
        pesan_commit: `Mengarsipkan seluruh eksemplar buku ID ${id}`,
        tabel: "buku",
        entitas_id: id,
      });
    });

    invalidateCatalogCache();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin buku DELETE error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menghapus buku.");
  }
}
