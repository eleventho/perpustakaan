import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { ALASAN_LAPORAN_LABEL_MAP, formatKodeLaporan, type AlasanLaporanKey } from "@/lib/review-report";
import { bacaSnapshotUlasan } from "@/server/ulasan-snapshot";
import { buatRentangTanggalJakarta } from "@/server/date-range";

const statusSchema = z.enum(["semua", "menunggu", "selesai", "ditolak"]);

function batasBilangan(value: string | null, fallback: number, max: number) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth && auth.error) {
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    const params = request.nextUrl.searchParams;
    const page = batasBilangan(params.get("page"), 1, 10000);
    const limit = batasBilangan(params.get("limit"), 20, 100);
    const pencarian = params.get("q")?.trim().slice(0, 100) ?? "";
    const statusResult = statusSchema.safeParse(params.get("status") ?? "semua");
    const rentang = buatRentangTanggalJakarta(params.get("dari"), params.get("sampai"));

    if (!statusResult.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Filter Tidak Valid", "Status laporan tidak dikenal.");
    }
    if (!rentang) {
      return problemResponse(422, "VALIDATION_ERROR", "Periode Tidak Valid", "Masukkan rentang tanggal yang benar.");
    }

    const status = statusResult.data;
    const kodeLaporan = /^#?RPT-(\d{4})(\d{2})(\d{2})-([a-f\d]{1,4})$/i.exec(pencarian);
    const rentangKode = kodeLaporan
      ? buatRentangTanggalJakarta(
          `${kodeLaporan[1]}-${kodeLaporan[2]}-${kodeLaporan[3]}`,
          `${kodeLaporan[1]}-${kodeLaporan[2]}-${kodeLaporan[3]}`
        )
      : null;

    const where = {
      ...(status === "semua" ? {} : { status }),
      ...(rentang.mulai || rentang.selesaiEksklusif
        ? {
            created_at: {
              ...(rentang.mulai ? { gte: rentang.mulai } : {}),
              ...(rentang.selesaiEksklusif ? { lt: rentang.selesaiEksklusif } : {}),
            },
          }
        : {}),
      ...(pencarian
        ? {
            OR: [
              { id: { contains: pencarian, mode: "insensitive" as const } },
              { deskripsi: { contains: pencarian, mode: "insensitive" as const } },
              {
                pelapor: {
                  is: {
                    nama_lengkap: { contains: pencarian, mode: "insensitive" as const },
                  },
                },
              },
              {
                pelapor: {
                  is: {
                    nomor_induk: { contains: pencarian, mode: "insensitive" as const },
                  },
                },
              },
              {
                ulasan: {
                  is: {
                    komentar: { contains: pencarian, mode: "insensitive" as const },
                  },
                },
              },
              {
                ulasan: {
                  is: {
                    buku: {
                      is: {
                        judul: { contains: pencarian, mode: "insensitive" as const },
                      },
                    },
                  },
                },
              },
              ...(kodeLaporan && rentangKode
                ? [
                    {
                      AND: [
                        {
                          id: {
                            startsWith: kodeLaporan[4],
                            mode: "insensitive" as const,
                          },
                        },
                        {
                          created_at: {
                            gte: rentangKode.mulai!,
                            lt: rentangKode.selesaiEksklusif!,
                          },
                        },
                      ],
                    },
                  ]
                : []),
            ],
          }
        : {}),
    };

    const [reports, total, pendingCount] = await Promise.all([
      prisma.laporanUlasan.findMany({
        where,
        orderBy: [{ status: "asc" }, { created_at: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          pelapor: {
            select: {
              id: true,
              nama_lengkap: true,
              nomor_induk: true,
            },
          },
          ulasan: {
            select: {
              id: true,
              rating: true,
              komentar: true,
              disembunyikan: true,
              buku: {
                select: {
                  id: true,
                  slug: true,
                  judul: true,
                  cover_url: true,
                },
              },
              _count: {
                select: { laporan: true },
              },
            },
          },
        },
      }),
      prisma.laporanUlasan.count({ where }),
      prisma.laporanUlasan.count({ where: { status: "menunggu" } }),
    ]);

    return NextResponse.json({
      pending_count: pendingCount,
      data: reports.map((r) => {
        const snapshot = bacaSnapshotUlasan(r.ulasan_snapshot);
        const review = r.ulasan;
        return {
          id: r.id,
          kode_laporan: formatKodeLaporan(r.id, r.created_at),
          ulasan_id: r.ulasan_id ?? "",
          alasan: r.alasan,
          alasan_label: ALASAN_LAPORAN_LABEL_MAP[r.alasan as AlasanLaporanKey] ?? r.alasan,
          deskripsi: r.deskripsi,
          status: r.status,
          created_at: r.created_at.toISOString(),
          jumlah_laporan_ulasan: review?._count.laporan ?? 1,
          pelapor: {
            id: r.pelapor.id,
            nama_lengkap: r.pelapor.nama_lengkap,
            nomor_induk: r.pelapor.nomor_induk,
          },
          buku: {
            id: review?.buku.id ?? snapshot?.buku.id ?? "",
            judul: review?.buku.judul ?? snapshot?.buku.judul ?? "Buku tidak tersedia",
            cover_url: review?.buku.cover_url ?? snapshot?.buku.cover_url ?? "",
          },
          ulasan: {
            id: review?.id ?? snapshot?.ulasan.id ?? "",
            rating: snapshot?.ulasan.rating ?? review?.rating ?? 0,
            komentar: snapshot?.ulasan.komentar ?? review?.komentar ?? "Ulasan telah dihapus.",
            disembunyikan: review?.disembunyikan ?? true,
          },
        };
      }),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("Admin laporan GET error:", err);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal memuat daftar laporan ulasan."
    );
  }
}
