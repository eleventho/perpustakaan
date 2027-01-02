import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { arsipkanBuku } from "@/server/buku-lifecycle";

const archiveSchema = z.object({
  alasan: z.string().trim().max(300).optional(),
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

    const body = await request.json().catch(() => null);
    const parsed = archiveSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Alasan Tidak Valid", "Alasan arsip maksimal 300 karakter.");
    }

    const { id } = await context.params;
    const result = await arsipkanBuku(
      id,
      auth.pengguna.id,
      auth.pengguna.is_admin_master,
      parsed.data.alasan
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
  } catch (error) {
    console.error("Admin buku archive POST error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mengarsipkan buku.");
  }
}
