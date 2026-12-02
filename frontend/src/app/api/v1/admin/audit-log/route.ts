import { NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const logs = await prisma.logAudit.findMany({
      include: {
        pengguna: { select: { nama_lengkap: true, nomor_induk: true } },
      },
      orderBy: { created_at: "desc" },
      take: 100,
    });

    return NextResponse.json({
      data: logs.map((l) => ({
        id: l.id,
        kode_commit: l.kode_commit,
        aksi: l.aksi,
        pesan_commit: l.pesan_commit,
        konteks_peran: l.konteks_peran,
        tabel: l.tabel,
        entitas_id: l.entitas_id,
        pelaku_nama: l.pengguna?.nama_lengkap ?? "Sistem",
        pelaku_nomor_induk: l.pengguna?.nomor_induk ?? "-",
        created_at: l.created_at.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Admin audit-log GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat log audit.");
  }
}
