import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { keteranganWarga } from "@/lib/pengguna";
import { invalidateCatalogCache } from "@/server/catalog";

const ulasanSchema = z.object({
  buku_id: z.string().min(1, "buku_id wajib diisi"),
  rating: z.number().int().min(1).max(5),
  komentar: z.string().trim().min(3, "Ulasan minimal 3 karakter").max(500, "Ulasan maksimal 500 karakter"),
});

export async function GET(request: NextRequest) {
  try {
    const saya = request.nextUrl.searchParams.get("saya");
    if (saya === "1") {
      const sesi = await ambilSesiAktif();
      if (!sesi) {
        return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
      }

      const params = request.nextUrl.searchParams;
      const bukuId = params.get("buku_id");
      const pageValue = Number(params.get("page") || "1");
      const limitValue = Number(params.get("limit") || "20");
      const page =
        Number.isSafeInteger(pageValue) && pageValue > 0 ? Math.min(pageValue, 10000) : 1;
      const limit =
        Number.isSafeInteger(limitValue) && limitValue > 0
          ? Math.min(limitValue, 100)
          : 20;
      const where = {
        pengguna_id: sesi.pengguna.id,
        dihapus_pada: null,
        ...(bukuId ? { buku_id: bukuId } : {}),
      };
      const [myReviews, total] = await Promise.all([
        prisma.ulasan.findMany({
          where,
        include: {
          buku: {
            select: {
              id: true,
              slug: true,
              judul: true,
              penulis: true,
              cover_url: true,
              kategori: { select: { nama: true, slug: true } },
            },
          },
        },
        orderBy: { created_at: "desc" },
          skip: bukuId ? 0 : (page - 1) * limit,
          take: bukuId ? 1 : limit,
        }),
        prisma.ulasan.count({ where }),
      ]);

      return NextResponse.json({
        data: myReviews.map((u) => ({
          id: u.id,
          buku_id: u.buku_id,
          slug: u.buku.slug,
          judul_buku: u.buku.judul,
          penulis_buku: u.buku.penulis,
          cover_url: u.buku.cover_url,
          kategori_nama: u.buku.kategori.nama,
          kategori_slug: u.buku.kategori.slug,
          rating: u.rating,
          komentar: u.komentar,
          tanggal: u.created_at.toISOString(),
        })),
        pagination: {
          page,
          limit,
          total,
          total_pages: Math.max(Math.ceil(total / limit), 1),
        },
      });
    }

    const bukuId = request.nextUrl.searchParams.get("buku_id");
    if (!bukuId) {
      return problemResponse(400, "MISSING_PARAM", "Parameter Kurang", "Parameter buku_id wajib diisi.");
    }

    const pageValue = Number(request.nextUrl.searchParams.get("page") || "1");
    const limitValue = Number(request.nextUrl.searchParams.get("limit") || "20");
    const page =
      Number.isSafeInteger(pageValue) && pageValue > 0 ? Math.min(pageValue, 10000) : 1;
    const limit =
      Number.isSafeInteger(limitValue) && limitValue > 0
        ? Math.min(limitValue, 100)
        : 20;
    const where = { buku_id: bukuId, disembunyikan: false, dihapus_pada: null };
    const [items, aggregate] = await Promise.all([
      prisma.ulasan.findMany({
        where,
        include: {
          pengguna: {
            select: {
              id: true,
              nama_lengkap: true,
              jabatan: true,
              kelas: true,
              jurusan: true,
              foto_url: true,
            },
          },
        },
        orderBy: { created_at: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.ulasan.aggregate({
        where,
        _count: { _all: true },
        _avg: { rating: true },
      }),
    ]);

    const total = aggregate._count._all;
    const rata = aggregate._avg.rating
      ? Number(aggregate._avg.rating.toFixed(1))
      : 0;

    return NextResponse.json({
      buku_id: bukuId,
      rating_rata: rata,
      total_ulasan: total,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(Math.ceil(total / limit), 1),
      },
      data: items.map((u) => ({
        id: u.id,
        pengguna_id: u.pengguna_id,
        nama_pengulas: u.pengguna.nama_lengkap,
        foto_pengulas: u.pengguna.foto_url ?? null,
        kelas_atau_unit: keteranganWarga(u.pengguna),
        rating: u.rating,
        komentar: u.komentar,
        tanggal: u.created_at.toISOString(),
      })),
    });
  } catch (err) {
    console.error("Ulasan GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat ulasan.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk untuk mengirim ulasan.");
    }

    const penggunaCheck = await prisma.pengguna.findUnique({
      where: { id: sesi.pengguna.id },
      select: { blokir_ulasan_hingga: true },
    });
    if (penggunaCheck?.blokir_ulasan_hingga && penggunaCheck.blokir_ulasan_hingga > new Date()) {
      return problemResponse(
        403,
        "REVIEW_RESTRICTED",
        "Akses Ulasan Dibatasi",
        `Akses menulis ulasan Anda dibatasi sementara hingga ${penggunaCheck.blokir_ulasan_hingga.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}.`
      );
    }

    const body = await request.json();
    const parsed = ulasanSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Format ulasan tidak valid."
      );
    }

    const { buku_id, rating, komentar } = parsed.data;

    const existingReview = await prisma.ulasan.findUnique({
      where: {
        pengguna_id_buku_id: {
          pengguna_id: sesi.pengguna.id,
          buku_id,
        },
      },
      select: { id: true, dihapus_pada: true },
    });
    if (existingReview?.dihapus_pada) {
      return problemResponse(
        409,
        "REVIEW_ARCHIVED",
        "Ulasan Diarsipkan",
        "Ulasan ini sedang diarsipkan oleh Admin. Hubungi petugas perpustakaan jika Anda ingin mengirim ulang."
      );
    }
    if (!existingReview) {
      const kebijakan = await prisma.kebijakanSistem.findUnique({ where: { id: "default" } });
      const batasUlasan = kebijakan?.batas_ulasan_hari ?? 10;
      const todayKey = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      const todayStart = new Date(`${todayKey}T00:00:00+07:00`);
      const ulasanHariIni = await prisma.ulasan.count({
        where: { pengguna_id: sesi.pengguna.id, created_at: { gte: todayStart } },
      });
      if (ulasanHariIni >= batasUlasan) {
        return problemResponse(
          429,
          "DAILY_REVIEW_LIMIT",
          "Batas Ulasan Harian",
          `Anda sudah mencapai batas ${batasUlasan} ulasan baru per hari.`
        );
      }
    }

    const ulasan = await prisma.ulasan.upsert({
      where: {
        pengguna_id_buku_id: {
          pengguna_id: sesi.pengguna.id,
          buku_id,
        },
      },
      update: { rating, komentar },
      create: {
        pengguna_id: sesi.pengguna.id,
        buku_id,
        rating,
        komentar,
      },
      include: {
        pengguna: {
          select: {
            id: true,
            nama_lengkap: true,
            jabatan: true,
            kelas: true,
            jurusan: true,
            foto_url: true,
          },
        },
      },
    });

    invalidateCatalogCache();
    return NextResponse.json(
      {
        data: {
          id: ulasan.id,
          pengguna_id: ulasan.pengguna_id,
          nama_pengulas: ulasan.pengguna.nama_lengkap,
          foto_pengulas: ulasan.pengguna.foto_url ?? null,
          kelas_atau_unit: keteranganWarga(ulasan.pengguna),
          rating: ulasan.rating,
          komentar: ulasan.komentar,
          tanggal: ulasan.created_at.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Ulasan POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menyimpan ulasan.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const bukuId = request.nextUrl.searchParams.get("buku_id");
    if (!bukuId) {
      return problemResponse(400, "MISSING_PARAM", "Parameter Kurang", "Parameter buku_id wajib diisi.");
    }

    const deleted = await prisma.ulasan.deleteMany({
      where: {
        pengguna_id: sesi.pengguna.id,
        buku_id: bukuId,
      },
    });

    if (deleted.count > 0) invalidateCatalogCache();
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Ulasan DELETE error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menghapus ulasan.");
  }
}
