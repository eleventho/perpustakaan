import { metric } from "@vercel/functions";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  let outcome = "error";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      outcome = "unauthorized";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const params = request.nextUrl.searchParams;
    const status = params.get("status") || "menunggu";
    const allowed = ["menunggu", "disetujui", "ditolak"];
    const statusFilter = allowed.includes(status) ? status : "menunggu";
    const pageValue = Number(params.get("page") || "1");
    const limitValue = Number(params.get("limit") || "25");
    const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const limit =
      Number.isSafeInteger(limitValue) && limitValue > 0
        ? Math.min(limitValue, 100)
        : 25;
    const q = (params.get("q") || "").trim().slice(0, 100);
    const ajuanId = (params.get("id") || "").trim().slice(0, 100);
    const where: Prisma.AjuanPerpanjanganWhereInput = ajuanId
      ? { id: ajuanId }
      : {
          status: statusFilter as "menunggu" | "disetujui" | "ditolak",
          ...(q
            ? {
                OR: [
                  { pengguna: { nama_lengkap: { contains: q, mode: "insensitive" } } },
                  { pengguna: { nomor_induk: { contains: q, mode: "insensitive" } } },
                  {
                    pinjaman: {
                      eksemplar: {
                        kode_barcode: { contains: q, mode: "insensitive" },
                      },
                    },
                  },
                  {
                    pinjaman: {
                      eksemplar: {
                        buku: { judul: { contains: q, mode: "insensitive" } },
                      },
                    },
                  },
                ],
              }
            : {}),
        };

    const [rows, total] = await Promise.all([
      prisma.ajuanPerpanjangan.findMany({
        where,
        select: {
          id: true,
          pinjaman_id: true,
          durasi_hari_diminta: true,
          durasi_hari_disetujui: true,
          alasan: true,
          status: true,
          created_at: true,
          pengguna: { select: { nama_lengkap: true, nomor_induk: true } },
          pinjaman: {
            select: {
              tanggal_jatuh_tempo: true,
              eksemplar: {
                select: {
                  kode_barcode: true,
                  buku: { select: { judul: true } },
                },
              },
            },
          },
        },
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.ajuanPerpanjangan.count({ where }),
    ]);

    outcome = "success";
    return NextResponse.json({
      data: rows.map((row) => ({
        id: row.id,
        pinjaman_id: row.pinjaman_id,
        nama_peminjam: row.pengguna.nama_lengkap,
        nomor_induk: row.pengguna.nomor_induk,
        judul_buku: row.pinjaman.eksemplar.buku.judul,
        kode_barcode: row.pinjaman.eksemplar.kode_barcode,
        durasi_hari_diminta: row.durasi_hari_diminta,
        durasi_hari_disetujui: row.durasi_hari_disetujui,
        alasan: row.alasan,
        status: row.status,
        tanggal_jatuh_tempo: row.pinjaman.tanggal_jatuh_tempo.toISOString(),
        created_at: row.created_at.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (error) {
    console.error("Admin perpanjangan GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat pengajuan perpanjangan.");
  } finally {
    metric("admin.perpanjangan.list", 1, { outcome });
    metric("admin.perpanjangan.list.duration_ms", performance.now() - startedAt, { outcome });
  }
}
