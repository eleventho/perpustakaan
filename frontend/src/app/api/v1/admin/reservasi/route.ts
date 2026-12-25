import { NextRequest } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { createRequestProfiler } from "@/server/perf";
import { keteranganWarga } from "@/lib/pengguna";

export async function GET(request: NextRequest) {
  const perf = createRequestProfiler("GET", "/api/v1/admin/reservasi");
  try {
    const auth = await requireAdmin();
    perf.markAuthDone();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sp = request.nextUrl.searchParams;
    const page = Math.max(Number(sp.get("page") || "1"), 1);
    const limit = Math.min(Math.max(Number(sp.get("limit") || "25"), 1), 100);
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const status = (sp.get("status") || "").trim();

    const where = {
      ...(status && status !== "semua"
        ? { status: status as "menunggu" | "siap_diambil" | "selesai" | "batal" | "ditolak" | "kedaluwarsa" }
        : {}),
      ...(q
        ? {
            OR: [
              { kode_reservasi: { contains: q, mode: "insensitive" as const } },
              { pengguna: { nama_lengkap: { contains: q, mode: "insensitive" as const } } },
              { pengguna: { nomor_induk: { contains: q, mode: "insensitive" as const } } },
              { buku: { judul: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [list, total] = await perf.trackQuery("reservasi.list+count", () =>
      Promise.all([
        prisma.reservasi.findMany({
          where,
          select: {
            id: true,
            kode_reservasi: true,
            jenis: true,
            status: true,
            waktu_tenggat: true,
            alasan_batal: true,
            created_at: true,
            pengguna: {
              select: {
                id: true,
                nama_lengkap: true,
                nomor_induk: true,
                jabatan: true,
                kelas: true,
                jurusan: true,
              },
            },
            buku: { select: { judul: true } },
            eksemplar: { select: { kode_barcode: true } },
          },
          orderBy: [{ created_at: "desc" }, { id: "desc" }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.reservasi.count({ where }),
      ])
    );

    const data = list.map((r) => ({
      id: r.id,
      kode_reservasi: r.kode_reservasi,
      jenis: r.jenis,
      status: r.status,
      nama_peminjam: r.pengguna.nama_lengkap,
      nomor_induk: r.pengguna.nomor_induk,
      keterangan_warga: keteranganWarga(r.pengguna),
      judul_buku: r.buku.judul,
      kode_barcode: r.eksemplar?.kode_barcode ?? null,
      waktu_tenggat: r.waktu_tenggat?.toISOString() ?? null,
      alasan_batal: r.alasan_batal,
      created_at: r.created_at.toISOString(),
    }));

    return perf.json(
      {
        data,
        pagination: {
          page,
          limit,
          total,
          total_pages: Math.max(Math.ceil(total / limit), 1),
        },
      },
      200,
      data.length
    );
  } catch (err) {
    console.error("Admin reservasi GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data pengajuan.");
  }
}
