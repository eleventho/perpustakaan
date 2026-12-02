import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";

const createBookSchema = z.object({
  judul: z.string().trim().min(1),
  penulis: z.string().trim().min(1),
  penerbit: z.string().trim().min(1),
  tahun_terbit: z.number().int().min(1900).max(2100),
  isbn: z.string().trim().min(3),
  nomor_panggil: z.string().trim().optional(),
  sinopsis: z.string().trim().min(1),
  cover_url: z.string().trim().min(1),
  kategori_id: z.string().min(1),
  jumlah_eksemplar_awal: z.number().int().min(0).max(50).default(1),
});

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const [books, categories] = await Promise.all([
      prisma.buku.findMany({
        include: {
          kategori: true,
          eksemplar: { where: { deleted_at: null } },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.kategori.findMany({ orderBy: { nama: "asc" } }),
    ]);

    return NextResponse.json({
      data: books.map((b) => ({
        id: b.id,
        judul: b.judul,
        penulis: b.penulis,
        penerbit: b.penerbit,
        tahun: b.tahun_terbit,
        isbn: b.isbn,
        nomor_panggil: b.nomor_panggil ?? "-",
        sinopsis: b.sinopsis,
        cover_url: b.cover_url,
        kategori_id: b.kategori_id,
        kategori_nama: b.kategori.nama,
        total_eksemplar: b.eksemplar.length,
        eksemplar_tersedia: b.eksemplar.filter((e) => e.status === "tersedia").length,
      })),
      kategori: categories,
    });
  } catch (err) {
    console.error("Admin buku GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat daftar buku.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = createBookSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Data buku tidak lengkap.");
    }

    const { jumlah_eksemplar_awal, ...bookData } = parsed.data;

    const created = await prisma.$transaction(async (tx) => {
      const book = await tx.buku.create({ data: bookData });
      const baseCode = Date.now().toString().slice(-4);
      for (let i = 1; i <= jumlah_eksemplar_awal; i++) {
        await tx.eksemplar.create({
          data: {
            buku_id: book.id,
            kode_barcode: `BK-${baseCode}${i}`,
            lokasi_rak: "Rak A1",
            status: "tersedia",
          },
        });
      }

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "tambah_buku",
        pesan_commit: `Menambahkan judul buku "${book.judul}" (${jumlah_eksemplar_awal} eksemplar)`,
        tabel: "buku",
        entitas_id: book.id,
      });

      return book;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Admin buku POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menambahkan buku (pastikan ISBN unik).");
  }
}
