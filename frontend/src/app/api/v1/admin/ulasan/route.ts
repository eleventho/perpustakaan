import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";
import { buatRentangTanggalJakarta } from "@/server/date-range";

const aksiSchema = z.enum([
  "ubah",
  "sembunyikan",
  "pulihkan",
  "arsipkan",
  "pulihkan_arsip",
]);
const ulasanIdsSchema = z.array(z.string().uuid()).min(1).max(100);

const ubahUlasanSchema = z.object({
  aksi: z.literal("ubah"),
  ulasan_ids: ulasanIdsSchema.length(1),
  rating: z.number().int().min(1).max(5),
  komentar: z.string().trim().min(3).max(500),
  alasan: z.string().trim().max(500).optional(),
});

const ubahStatusSchema = z.object({
  aksi: aksiSchema.exclude(["ubah"]),
  ulasan_ids: ulasanIdsSchema,
  alasan: z.string().trim().max(500).optional(),
});

const hapusPermanenSchema = z.object({
  ulasan_ids: ulasanIdsSchema,
  alasan: z.string().trim().max(500).optional(),
});

const urutanSchema = z.enum([
  "terbaru",
  "terlama",
  "rating_tertinggi",
  "rating_terendah",
  "laporan_terbanyak",
]);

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
    const status = params.get("status") ?? "semua";
    const ratingValue = Number(params.get("rating"));
    const rating = Number.isInteger(ratingValue) && ratingValue >= 1 && ratingValue <= 5
      ? ratingValue
      : undefined;
    const penggunaId = params.get("pengguna_id");
    const hanyaTerlapor = params.get("terlapor") === "1";
    const dari = params.get("dari");
    const sampai = params.get("sampai");
    const urutan = urutanSchema.safeParse(params.get("urutan") ?? "terbaru");
    const rentang = buatRentangTanggalJakarta(dari, sampai);

    if (!["semua", "tayang", "tersembunyi", "arsip"].includes(status)) {
      return problemResponse(422, "VALIDATION_ERROR", "Filter Tidak Valid", "Status ulasan tidak dikenal.");
    }
    if (penggunaId && !z.string().uuid().safeParse(penggunaId).success) {
      return problemResponse(422, "VALIDATION_ERROR", "Filter Tidak Valid", "ID warga tidak valid.");
    }
    if (!urutan.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Pengurutan Tidak Valid", "Urutan ulasan tidak dikenal.");
    }
    if (!rentang) {
      return problemResponse(422, "VALIDATION_ERROR", "Periode Tidak Valid", "Masukkan rentang tanggal yang benar.");
    }

    const where = {
      ...(status === "arsip"
        ? { dihapus_pada: { not: null } }
        : {
            dihapus_pada: null,
            ...(status === "tayang"
              ? { disembunyikan: false }
              : status === "tersembunyi"
                ? { disembunyikan: true }
                : {}),
          }),
      ...(rating ? { rating } : {}),
      ...(penggunaId ? { pengguna_id: penggunaId } : {}),
      ...(rentang.mulai || rentang.selesaiEksklusif
        ? {
            created_at: {
              ...(rentang.mulai ? { gte: rentang.mulai } : {}),
              ...(rentang.selesaiEksklusif ? { lt: rentang.selesaiEksklusif } : {}),
            },
          }
        : {}),
      ...(hanyaTerlapor ? { laporan: { some: {} } } : {}),
      ...(pencarian
        ? {
            OR: [
              { komentar: { contains: pencarian, mode: "insensitive" as const } },
              { pengguna: { nama_lengkap: { contains: pencarian, mode: "insensitive" as const } } },
              { pengguna: { nomor_induk: { contains: pencarian, mode: "insensitive" as const } } },
              { buku: { judul: { contains: pencarian, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };
    const orderByByMode: Record<z.infer<typeof urutanSchema>, Prisma.UlasanOrderByWithRelationInput[]> = {
      terbaru: [{ created_at: "desc" }, { id: "desc" }],
      terlama: [{ created_at: "asc" }, { id: "asc" }],
      rating_tertinggi: [{ rating: "desc" }, { created_at: "desc" }, { id: "desc" }],
      rating_terendah: [{ rating: "asc" }, { created_at: "desc" }, { id: "desc" }],
      laporan_terbanyak: [
        { laporan: { _count: "desc" } },
        { created_at: "desc" },
        { id: "desc" },
      ],
    };
    const orderBy = orderByByMode[urutan.data];

    const [ulasan, total] = await Promise.all([
      prisma.ulasan.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          pengguna: {
            select: {
              id: true,
              nama_lengkap: true,
              nomor_induk: true,
              jabatan: true,
              kelas: true,
              jurusan: true,
              foto_url: true,
            },
          },
          buku: {
            select: {
              id: true,
              slug: true,
              judul: true,
              penulis: true,
              cover_url: true,
            },
          },
          _count: { select: { laporan: true } },
        },
      }),
      prisma.ulasan.count({ where }),
    ]);

    return NextResponse.json({
      data: ulasan.map((item) => ({
        id: item.id,
        rating: item.rating,
        komentar: item.komentar,
        created_at: item.created_at.toISOString(),
        disembunyikan: item.disembunyikan,
        dihapus_pada: item.dihapus_pada?.toISOString() ?? null,
        jumlah_laporan: item._count.laporan,
        pembuat: item.pengguna,
        buku: item.buku,
      })),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Admin ulasan GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat daftar ulasan.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth && auth.error) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }
    if (!("pengguna" in auth)) {
      return problemResponse(403, "FORBIDDEN", "Akses Ditolak", "Hanya Admin yang dapat mengelola ulasan.");
    }

    const body: unknown = await request.json();
    const isEdit = typeof body === "object" && body !== null && "aksi" in body && body.aksi === "ubah";
    const parsed = isEdit ? ubahUlasanSchema.safeParse(body) : ubahStatusSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message ?? "Data perubahan ulasan tidak valid."
      );
    }

    const data = parsed.data;
    const now = new Date();
    const result = await prisma.$transaction(async (tx) => {
      const items = await tx.ulasan.findMany({
        where: { id: { in: data.ulasan_ids } },
        select: {
          id: true,
          pengguna_id: true,
          buku_id: true,
          rating: true,
          komentar: true,
          disembunyikan: true,
          dihapus_pada: true,
          buku: { select: { judul: true } },
        },
      });

      if (items.length !== data.ulasan_ids.length) {
        return {
          error: problemResponse(404, "REVIEW_NOT_FOUND", "Ulasan Tidak Ditemukan", "Sebagian ulasan tidak ditemukan."),
        };
      }

      for (const item of items) {
        if (data.aksi === "ubah" && item.dihapus_pada) {
          return {
            error: problemResponse(409, "REVIEW_ARCHIVED", "Ulasan Diarsipkan", "Pulihkan arsip sebelum mengubah isi ulasan."),
          };
        }
      }

      for (const item of items) {
        let perubahan: {
          rating?: number;
          komentar?: string;
          disembunyikan?: boolean;
          dihapus_pada?: Date | null;
        };
        let aksiAudit: string;
        let pesanAksi: string;

        if (data.aksi === "ubah") {
          perubahan = { rating: data.rating, komentar: data.komentar };
          aksiAudit = "ubah_ulasan_admin";
          pesanAksi = "mengubah isi ulasan";
        } else if (data.aksi === "sembunyikan") {
          perubahan = { disembunyikan: true };
          aksiAudit = "sembunyikan_ulasan_admin";
          pesanAksi = "menyembunyikan ulasan";
        } else if (data.aksi === "pulihkan") {
          perubahan = { disembunyikan: false };
          aksiAudit = "pulihkan_ulasan_admin";
          pesanAksi = "memulihkan tampilan ulasan";
        } else if (data.aksi === "arsipkan") {
          perubahan = { dihapus_pada: now };
          aksiAudit = "arsipkan_ulasan_admin";
          pesanAksi = "mengarsipkan ulasan";
        } else {
          perubahan = { dihapus_pada: null };
          aksiAudit = "pulihkan_arsip_ulasan_admin";
          pesanAksi = "memulihkan ulasan dari arsip";
        }

        const updated = await tx.ulasan.update({
          where: { id: item.id },
          data: perubahan,
          select: {
            rating: true,
            komentar: true,
            disembunyikan: true,
            dihapus_pada: true,
          },
        });

        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: aksiAudit,
          pesan_commit: `Admin ${auth.pengguna.nama_lengkap} ${pesanAksi} "${item.buku.judul}".${data.alasan ? ` Alasan: ${data.alasan}` : ""}`,
          tabel: "ulasan",
          entitas_id: item.id,
          data_lama: {
            rating: item.rating,
            komentar: item.komentar,
            disembunyikan: item.disembunyikan,
            dihapus_pada: item.dihapus_pada?.toISOString() ?? "",
          },
          data_baru: {
            rating: updated.rating,
            komentar: updated.komentar,
            disembunyikan: updated.disembunyikan,
            dihapus_pada: updated.dihapus_pada?.toISOString() ?? "",
          },
        });
      }

      return { ok: true, jumlah_diproses: items.length };
    });

    if ("error" in result && result.error) return result.error;
    invalidateCatalogCache();
    emitRealtimeEvent({ topic: "notifikasi", action: "updated", target_peran: "all" });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Admin ulasan PATCH error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui ulasan.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth && auth.error) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }
    if (!("pengguna" in auth)) {
      return problemResponse(403, "FORBIDDEN", "Akses Ditolak", "Hanya Admin yang dapat menghapus ulasan.");
    }

    const body: unknown = await request.json();
    const parsed = hapusPermanenSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message ?? "Data penghapusan ulasan tidak valid."
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const items = await tx.ulasan.findMany({
        where: { id: { in: parsed.data.ulasan_ids } },
        select: {
          id: true,
          rating: true,
          komentar: true,
          disembunyikan: true,
          dihapus_pada: true,
          buku: { select: { judul: true } },
        },
      });

      if (items.length !== parsed.data.ulasan_ids.length) {
        return {
          error: problemResponse(404, "REVIEW_NOT_FOUND", "Ulasan Tidak Ditemukan", "Sebagian ulasan tidak ditemukan."),
        };
      }

      for (const item of items) {
        await tx.laporanUlasan.updateMany({
          where: { ulasan_id: item.id },
          data: { ulasan_id: null },
        });
        await tx.ulasan.delete({ where: { id: item.id } });
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: "hapus_permanen_ulasan_admin",
          pesan_commit: `Admin ${auth.pengguna.nama_lengkap} menghapus permanen ulasan "${item.buku.judul}".${parsed.data.alasan ? ` Alasan: ${parsed.data.alasan}` : ""}`,
          tabel: "ulasan",
          entitas_id: item.id,
          data_lama: {
            rating: item.rating,
            komentar: item.komentar,
            disembunyikan: item.disembunyikan,
            dihapus_pada: item.dihapus_pada?.toISOString() ?? "",
          },
          data_baru: {
            status: "dihapus_permanen",
            alasan: parsed.data.alasan ?? "",
          },
        });
      }

      return { ok: true, jumlah_dihapus: items.length };
    });

    if ("error" in result && result.error) return result.error;
    invalidateCatalogCache();
    emitRealtimeEvent({ topic: "notifikasi", action: "updated", target_peran: "all" });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Admin ulasan DELETE error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menghapus ulasan secara permanen.");
  }
}
