import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

function batasBilangan(value: string | null, fallback: number, max: number) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth && auth.error) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const params = request.nextUrl.searchParams;
    const page = batasBilangan(params.get("page"), 1, 10000);
    const limit = batasBilangan(params.get("limit"), 20, 100);
    const pencarian = params.get("q")?.trim().slice(0, 100) ?? "";
    const where: Prisma.PenggunaWhereInput = {
      deleted_at: null,
      peran: { hasSome: ["warga", "admin", "admin_master"] },
      ...(pencarian
        ? {
            OR: [
              { nama_lengkap: { contains: pencarian, mode: "insensitive" as const } },
              { nomor_induk: { contains: pencarian, mode: "insensitive" as const } },
              { kelas: { contains: pencarian, mode: "insensitive" as const } },
              { jurusan: { contains: pencarian, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [warga, total] = await Promise.all([
      prisma.pengguna.findMany({
        where,
        select: {
          id: true,
          nama_lengkap: true,
          nomor_induk: true,
          jabatan: true,
          kelas: true,
          jurusan: true,
          foto_url: true,
          _count: {
            select: {
              ulasan: { where: { dihapus_pada: null } },
            },
          },
        },
        orderBy: [{ nama_lengkap: "asc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.pengguna.count({ where }),
    ]);

    return NextResponse.json({
      data: warga.map((item) => ({
        id: item.id,
        nama_lengkap: item.nama_lengkap,
        nomor_induk: item.nomor_induk,
        jabatan: item.jabatan,
        kelas: item.kelas,
        jurusan: item.jurusan,
        foto_url: item.foto_url,
        jumlah_ulasan: item._count.ulasan,
      })),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Admin ulasan warga GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat daftar warga.");
  }
}
