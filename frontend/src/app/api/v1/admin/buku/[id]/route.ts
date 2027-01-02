import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { invalidateCatalogCache } from "@/server/catalog";
import { isValidDdcCode } from "@/lib/ddc";
import { resolveDdcReview } from "@/lib/ddc-review";
import { isbnInputSchema, isbnSudahDipakai } from "@/lib/isbn";
import { arsipkanBuku } from "@/server/buku-lifecycle";

const kodeDdcSchema = z.preprocess(
  (value) => (value === "" ? null : value),
  z
    .union([
      z.string().trim().refine(isValidDdcCode, {
        message: "Kode DDC harus berupa angka tiga digit, dengan desimal opsional.",
      }),
      z.null(),
    ])
    .optional()
);

const sumberKodeDdcSchema = z.preprocess(
  (value) => (value === "" ? null : value),
  z.union([z.string().trim().min(1).max(500), z.null()]).optional()
);

const nomorPanggilSchema = z.preprocess(
  (value) => typeof value === "string" ? value.trim() || null : value,
  z.union([z.string().max(120), z.null()]).optional()
);

const updateBookSchema = z.object({
  judul: z.string().trim().min(1).optional(),
  penulis: z.string().trim().min(1).optional(),
  penerbit: z.string().trim().min(1).optional(),
  tahun_terbit: z.number().int().min(1900).max(2100).optional(),
  isbn: isbnInputSchema.optional(),
  nomor_panggil: nomorPanggilSchema,
  kode_ddc: kodeDdcSchema,
  status_ddc: z.enum(["belum_ditinjau", "terverifikasi"]).optional(),
  sumber_kode_ddc: sumberKodeDdcSchema,
  sinopsis: z.string().trim().optional(),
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
      const ddcIssue = parsed.error.issues.find((issue) =>
        ["kode_ddc", "status_ddc", "sumber_kode_ddc"].includes(String(issue.path[0]))
      );
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        ddcIssue?.message ?? "Data pembaruan buku tidak valid."
      );
    }

    const existing = await prisma.buku.findUnique({ where: { id } });
    if (!existing) {
      return problemResponse(404, "NOT_FOUND", "Buku Tidak Ditemukan", "Koleksi buku tidak ditemukan.");
    }

    const ddcReview = resolveDdcReview(existing, parsed.data);
    if (!ddcReview.valid) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", ddcReview.message);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const isbn = parsed.data.isbn;
      if (
        typeof isbn === "string" &&
        await isbnSudahDipakai(tx, isbn, id)
      ) {
        return { conflict: "ISBN sudah digunakan." as const };
      }

      const res = await tx.buku.update({
        where: { id },
        data: {
          ...parsed.data,
          ...ddcReview.state,
        },
      });
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "ubah_buku",
        pesan_commit: `Memperbarui metadata buku "${res.judul}"`,
        tabel: "buku",
        entitas_id: res.id,
        data_lama: {
          kode_ddc: existing.kode_ddc,
          status_ddc: existing.status_ddc,
          sumber_kode_ddc: existing.sumber_kode_ddc,
        },
        data_baru: {
          kode_ddc: res.kode_ddc,
          status_ddc: res.status_ddc,
          sumber_kode_ddc: res.sumber_kode_ddc,
        },
      });
      return { book: res };
    });

    if ("conflict" in updated && typeof updated.conflict === "string") {
      return problemResponse(409, "ISBN_ALREADY_USED", "ISBN Sudah Digunakan", updated.conflict);
    }

    invalidateCatalogCache();
    return NextResponse.json({ data: updated.book });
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
    const result = await arsipkanBuku(
      id,
      auth.pengguna.id,
      auth.pengguna.is_admin_master
    );
    if (!result.ok) {
      if (result.reason === "not_found") {
        return problemResponse(404, "NOT_FOUND", "Buku Tidak Ditemukan", "Koleksi buku tidak ditemukan.");
      }
      if (result.reason === "already_archived") {
        return problemResponse(409, "BOOK_ALREADY_ARCHIVED", "Buku Sudah Diarsipkan", "Buku ini sudah berada dalam Arsip.");
      }
      return problemResponse(409, "ACTIVE_LOAN", "Tidak Dapat Diarsipkan", "Masih ada eksemplar buku yang sedang dipinjam.");
    }

    return NextResponse.json({
      ok: true,
      reservasi_dibatalkan: result.jumlahReservasiDibatalkan,
    });
  } catch (err) {
    console.error("Admin buku DELETE archive error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mengarsipkan buku.");
  }
}
