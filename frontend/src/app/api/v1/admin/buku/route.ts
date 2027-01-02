import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { invalidateCatalogCache } from "@/server/catalog";
import { metric } from "@vercel/functions";
import { buatSlugBukuUnik } from "@/lib/slug-buku";
import { isValidDdcCode } from "@/lib/ddc";
import { resolveDdcReview } from "@/lib/ddc-review";
import { createIsbnInputSchema, isbnSudahDipakai } from "@/lib/isbn";

const kodeDdcSchema = z.preprocess(
  (value) => (value === "" ? null : value),
  z
    .union([
      z.string().trim().refine(isValidDdcCode, {
        message: "Kode DDC harus berupa angka tiga digit, dengan desimal opsional.",
      }),
      z.null(),
    ])
    .optional()
);

const sumberKodeDdcSchema = z.preprocess(
  (value) => (value === "" ? null : value),
  z.union([z.string().trim().min(1).max(500), z.null()]).optional()
);

const nomorPanggilSchema = z.preprocess(
  (value) => typeof value === "string" ? value.trim() || null : value,
  z.union([z.string().max(120), z.null()]).optional()
);

const createBookSchema = z.object({
  judul: z.string().trim().min(1),
  penulis: z.string().trim().min(1),
  penerbit: z.string().trim().min(1),
  tahun_terbit: z.number().int().min(1900).max(2100),
  isbn: createIsbnInputSchema,
  nomor_panggil: nomorPanggilSchema,
  kode_ddc: kodeDdcSchema,
  status_ddc: z.enum(["belum_ditinjau", "terverifikasi"]).default("belum_ditinjau"),
  sumber_kode_ddc: sumberKodeDdcSchema,
  sinopsis: z.string().trim().min(1),
  cover_url: z.string().trim().min(1),
  kategori_id: z.string().min(1),
});

const statusDdcFilterSchema = z.enum(["belum_ditinjau", "terverifikasi"]).optional();
const archiveFilterSchema = z.enum(["semua", "aktif", "arsip"]).default("semua");

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const searchParams = request.nextUrl.searchParams;
    const pageValue = Number(searchParams.get("page") || "1");
    const limitValue = Number(searchParams.get("limit") || "25");
    const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const limit =
      Number.isSafeInteger(limitValue) && limitValue > 0
        ? Math.min(limitValue, 100)
        : 25;
    const q = (searchParams.get("q") || "").trim().slice(0, 100);
    const statusDdcResult = statusDdcFilterSchema.safeParse(
      searchParams.get("status_ddc") ?? undefined
    );
    if (!statusDdcResult.success) {
      return problemResponse(
        400,
        "INVALID_DDC_STATUS_FILTER",
        "Filter DDC Tidak Valid",
        "Status DDC harus berupa belum_ditinjau atau terverifikasi."
      );
    }
    const statusDdc = statusDdcResult.data;
    const archiveResult = archiveFilterSchema.safeParse(
      searchParams.get("status_arsip") ?? undefined
    );
    if (!archiveResult.success) {
      return problemResponse(
        400,
        "INVALID_ARCHIVE_FILTER",
        "Filter Arsip Tidak Valid",
        "Status arsip harus berupa semua, aktif, atau arsip."
      );
    }
    const archiveFilter = archiveResult.data;
    const where = {
      ...(archiveFilter === "aktif" ? { archived_at: null } : {}),
      ...(archiveFilter === "arsip" ? { archived_at: { not: null } } : {}),
      ...(statusDdc ? { status_ddc: statusDdc } : {}),
      ...(q
        ? {
            OR: [
              { judul: { contains: q, mode: "insensitive" as const } },
              { penulis: { contains: q, mode: "insensitive" as const } },
              { isbn: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [books, categories, total] = await Promise.all([
      prisma.buku.findMany({
        where,
        include: {
          kategori: true,
          _count: {
            select: {
              eksemplar: { where: { deleted_at: null } },
            },
          },
        },
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.kategori.findMany({ orderBy: { nama: "asc" } }),
      prisma.buku.count({ where }),
    ]);
    const bookIds = books.map((book) => book.id);
    const availableCounts =
      bookIds.length > 0
        ? await prisma.eksemplar.groupBy({
            by: ["buku_id"],
            where: {
              buku_id: { in: bookIds },
              deleted_at: null,
              status: "tersedia",
            },
            _count: { _all: true },
          })
        : [];
    const availableByBook = new Map(
      availableCounts.map((count) => [count.buku_id, count._count._all])
    );

    return NextResponse.json({
      data: books.map((b) => ({
        id: b.id,
        judul: b.judul,
        penulis: b.penulis,
        penerbit: b.penerbit,
        tahun: b.tahun_terbit,
        isbn: b.isbn,
        nomor_panggil: b.nomor_panggil ?? "-",
        kode_ddc: b.kode_ddc,
        status_ddc: b.status_ddc,
        archived_at: b.archived_at,
        sumber_kode_ddc: b.sumber_kode_ddc,
        ddc_diverifikasi_pada: b.ddc_diverifikasi_pada,
        sinopsis: b.sinopsis,
        cover_url: b.cover_url,
        kategori_id: b.kategori_id,
        kategori_nama: b.kategori.nama,
        total_eksemplar: b._count.eksemplar,
        eksemplar_tersedia: availableByBook.get(b.id) ?? 0,
      })),
      kategori: categories,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (err) {
    console.error("Admin buku GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat daftar buku.");
  }
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  let outcome = "error";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = createBookSchema.safeParse(body);
    if (!parsed.success) {
      const ddcIssue = parsed.error.issues.find((issue) =>
        ["kode_ddc", "status_ddc", "sumber_kode_ddc"].includes(String(issue.path[0]))
      );
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        ddcIssue?.message ?? "Data buku tidak lengkap."
      );
    }

    const ddcReview = resolveDdcReview(
      {
        kode_ddc: null,
        status_ddc: "belum_ditinjau",
        sumber_kode_ddc: null,
        ddc_diverifikasi_pada: null,
      },
      parsed.data
    );
    if (!ddcReview.valid) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", ddcReview.message);
    }

    const bookData = parsed.data;
    const bookIsbn = typeof bookData.isbn === "string" ? bookData.isbn : null;

    const created = await prisma.$transaction(async (tx) => {
      if (bookIsbn !== null && await isbnSudahDipakai(tx, bookIsbn)) {
        return { conflict: "ISBN sudah digunakan." as const };
      }

      const slug = await buatSlugBukuUnik(bookData.judul, async (candidate) =>
        Boolean(
          await tx.buku.findUnique({
            where: { slug: candidate },
            select: { id: true },
          })
        )
      );
      const book = await tx.buku.create({
        data: {
          ...bookData,
          isbn: bookIsbn,
          slug,
          ...ddcReview.state,
        },
      });
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "tambah_buku",
        pesan_commit: `Menambahkan metadata judul buku "${book.judul}"`,
        tabel: "buku",
        entitas_id: book.id,
      });

      return { book };
    });

    if ("conflict" in created && typeof created.conflict === "string") {
      return problemResponse(409, "ISBN_ALREADY_USED", "ISBN Sudah Digunakan", created.conflict);
    }

    invalidateCatalogCache();
    outcome = "success";
    return NextResponse.json({ data: created.book }, { status: 201 });
  } catch (err) {
    console.error("Admin buku POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menambahkan buku (pastikan ISBN unik).");
  } finally {
    metric("katalog.buku.created", 1, { outcome });
    metric("katalog.buku.create.duration_ms", performance.now() - startedAt, {
      outcome,
    });
  }
}
