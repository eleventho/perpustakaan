import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { hapusPermanenBuku } from "@/server/buku-lifecycle";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { id } = await context.params;
    const result = await hapusPermanenBuku(
      id,
      auth.pengguna.id,
      auth.pengguna.is_admin_master
    );
    if (!result.ok) {
      if (result.reason === "not_found") {
        return problemResponse(404, "NOT_FOUND", "Buku Tidak Ditemukan", "Koleksi buku tidak ditemukan.");
      }
      if (result.reason === "active_loan") {
        return problemResponse(409, "ACTIVE_LOAN", "Tidak Dapat Dihapus Permanen", "Masih ada eksemplar buku yang sedang dipinjam.");
      }
      if (result.reason === "not_archived") {
        return problemResponse(409, "BOOK_NOT_ARCHIVED", "Buku Belum Diarsipkan", "Arsipkan buku terlebih dahulu sebelum menghapusnya permanen.");
      }
      return problemResponse(
        409,
        "BOOK_HAS_HISTORY",
        "Riwayat Buku Harus Dipertahankan",
        `Buku tidak dapat dihapus permanen karena memiliki: ${result.blockers?.join(", ")}. Arsipkan buku bila ingin menyembunyikannya dari katalog warga.`
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Admin permanent book delete POST error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menghapus permanen buku.");
  }
}
