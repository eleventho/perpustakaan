import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { pulihkanBuku } from "@/server/buku-lifecycle";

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
    const result = await pulihkanBuku(
      id,
      auth.pengguna.id,
      auth.pengguna.is_admin_master
    );
    if (!result.ok) {
      return result.reason === "not_found"
        ? problemResponse(404, "NOT_FOUND", "Buku Tidak Ditemukan", "Koleksi buku tidak ditemukan.")
        : problemResponse(409, "BOOK_NOT_ARCHIVED", "Buku Belum Diarsipkan", "Buku ini sudah aktif di katalog.");
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Admin buku restore POST error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memulihkan buku.");
  }
}
