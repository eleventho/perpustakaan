import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET(request: NextRequest) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }
    const rawQuery = request.nextUrl.searchParams.get("q") || "";
    const q = rawQuery.trim().slice(0, 100);
    if (q.length < 2) {
      hasil = "berhasil";
      return NextResponse.json({ data: [] });
    }
    const books = await prisma.buku.findMany({
      where: {
        OR: [
          { judul: { contains: q, mode: "insensitive" } },
          { penulis: { contains: q, mode: "insensitive" } },
          { eksemplar: { some: { kode_barcode: { equals: rawQuery }, deleted_at: null } } },
        ],
      },
      select: {
        id: true,
        judul: true,
        penulis: true,
        eksemplar: {
          where: { kode_barcode: { equals: rawQuery }, deleted_at: null },
          select: { kode_barcode: true },
          take: 1,
        },
      },
      orderBy: [{ judul: "asc" }, { id: "asc" }],
      take: 10,
    });
    hasil = "berhasil";
    return NextResponse.json({
      data: books.map((buku) => ({
        id: buku.id,
        judul: buku.judul,
        penulis: buku.penulis,
        cocok_barcode: buku.eksemplar[0]?.kode_barcode ?? null,
      })),
    });
  } catch (error) {
    console.error("Admin Pekan Literasi buku GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mencari buku.");
  } finally {
    metric("literasi.katalog.dicari", 1, { outcome: hasil });
    metric("literasi.katalog.dicari.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
