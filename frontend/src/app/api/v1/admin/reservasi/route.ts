import { NextRequest } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { createRequestProfiler } from "@/server/perf";
import { keteranganWarga } from "@/lib/pengguna";
import type { Prisma } from "@prisma/client";
import { metric } from "@vercel/functions";

export async function GET(request: NextRequest) {
  const perf = createRequestProfiler("GET", "/api/v1/admin/reservasi");
  const startedAt = performance.now();
  let outcome = "error";
  try {
    const auth = await requireAdmin();
    perf.markAuthDone();
    if ("error" in auth) {
      outcome = "unauthorized";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sp = request.nextUrl.searchParams;
    const page = Math.max(Number(sp.get("page") || "1"), 1);
    const limit = Math.min(Math.max(Number(sp.get("limit") || "25"), 1), 100);
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const status = (sp.get("status") || "").trim();
    const kategori = (sp.get("kategori") || "").trim();
    const statusValid = [
      "semua",
      "aktif",
      "dipromosikan",
      "menunggu",
      "siap_diambil",
      "selesai",
      "batal",
      "ditolak",
      "kedaluwarsa",
    ];
    if (
      (status && !statusValid.includes(status)) ||
      (kategori && !["antrean", "pengajuan"].includes(kategori)) ||
      (["aktif", "dipromosikan"].includes(status) && kategori !== "antrean")
    ) {
      outcome = "invalid_filter";
      return problemResponse(422, "VALIDATION_ERROR", "Filter Tidak Valid", "Kategori atau status reservasi tidak dikenal.");
    }

    const kondisiKategori: Prisma.ReservasiWhereInput | null =
      kategori === "antrean"
        ? status === "aktif"
          ? { jenis: "antre", status: "menunggu" }
          : status === "dipromosikan"
            ? { jenis: "pengajuan", kode_antrean: { not: null } }
            : { OR: [{ jenis: "antre" }, { kode_antrean: { not: null } }] }
        : kategori === "pengajuan"
          ? { jenis: "pengajuan" }
          : null;
    const kondisiStatus: Prisma.ReservasiWhereInput | null =
      status && !["semua", "aktif", "dipromosikan"].includes(status)
        ? {
            status: status as
              | "menunggu"
              | "siap_diambil"
              | "selesai"
              | "batal"
              | "ditolak"
              | "kedaluwarsa",
          }
        : null;

    const where: Prisma.ReservasiWhereInput = {
      AND: [
        ...(kondisiKategori ? [kondisiKategori] : []),
        ...(kondisiStatus ? [kondisiStatus] : []),
        ...(q
          ? [{
            OR: [
              { kode_reservasi: { contains: q, mode: "insensitive" as const } },
              { kode_antrean: { contains: q, mode: "insensitive" as const } },
              { pengguna: { nama_lengkap: { contains: q, mode: "insensitive" as const } } },
              { pengguna: { nomor_induk: { contains: q, mode: "insensitive" as const } } },
              { buku: { judul: { contains: q, mode: "insensitive" as const } } },
            ],
          }]
          : []),
      ],
    };

    const [list, total] = await perf.trackQuery("reservasi.list+count", () =>
      Promise.all([
        prisma.reservasi.findMany({
          where,
          select: {
            id: true,
            kode_reservasi: true,
            kode_antrean: true,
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
      kode_antrean: r.kode_antrean,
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

    outcome = "success";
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
    outcome = "error";
    console.error("Admin reservasi GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data pengajuan.");
  } finally {
    metric("admin.reservasi.list", 1, { outcome });
    metric("admin.reservasi.list.duration_ms", performance.now() - startedAt, { outcome });
  }
}
