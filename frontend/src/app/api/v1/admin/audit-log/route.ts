import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sp = request.nextUrl.searchParams;
    const cursor = sp.get("cursor")?.trim() || null;
    const limit = Math.min(Math.max(Number(sp.get("limit") || "25"), 1), 100);
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const konteks = (sp.get("konteks") || "").trim();

    const where = {
      ...(q
        ? {
            OR: [
              { pesan_commit: { contains: q, mode: "insensitive" as const } },
              { aksi: { contains: q, mode: "insensitive" as const } },
              { kode_commit: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(konteks && konteks !== "semua" ? { konteks_peran: konteks } : {}),
    };

    const rawLogs = await prisma.logAudit.findMany({
      where,
      select: {
        id: true,
        kode_commit: true,
        aksi: true,
        pesan_commit: true,
        konteks_peran: true,
        tabel: true,
        entitas_id: true,
        created_at: true,
        pengguna: { select: { nama_lengkap: true, nomor_induk: true } },
      },
      orderBy: [{ created_at: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = rawLogs.length > limit;
    const logs = hasMore ? rawLogs.slice(0, limit) : rawLogs;
    const nextCursor = hasMore && logs.length > 0 ? logs[logs.length - 1].id : null;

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
      pagination: {
        next_cursor: nextCursor,
        has_more: hasMore,
      },
    });
  } catch (err) {
    console.error("Admin audit-log GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat log audit.");
  }
}
