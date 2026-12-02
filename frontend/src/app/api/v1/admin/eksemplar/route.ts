import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";

const createCopySchema = z.object({
  buku_id: z.string().min(1),
  kode_barcode: z.string().trim().min(2),
  lokasi_rak: z.string().trim().min(1).default("Rak A1"),
});

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const list = await prisma.eksemplar.findMany({
      where: { deleted_at: null },
      include: {
        buku: true,
      },
      orderBy: { kode_barcode: "asc" },
    });

    return NextResponse.json({
      data: list.map((e) => ({
        id: e.id,
        kode_barcode: e.kode_barcode,
        lokasi_rak: e.lokasi_rak,
        status: e.status,
        buku_id: e.buku_id,
        judul_buku: e.buku.judul,
        penulis: e.buku.penulis,
        nomor_panggil: e.buku.nomor_panggil ?? "-",
      })),
    });
  } catch (err) {
    console.error("Admin eksemplar GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data eksemplar.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = createCopySchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Data eksemplar tidak valid.");
    }

    const created = await prisma.$transaction(async (tx) => {
      const copy = await tx.eksemplar.create({
        data: {
          buku_id: parsed.data.buku_id,
          kode_barcode: parsed.data.kode_barcode,
          lokasi_rak: parsed.data.lokasi_rak,
          status: "tersedia",
        },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "tambah_eksemplar",
        pesan_commit: `Menambahkan eksemplar ${copy.kode_barcode} (${copy.lokasi_rak})`,
        tabel: "eksemplar",
        entitas_id: copy.id,
      });

      return copy;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Admin eksemplar POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menambahkan eksemplar (pastikan barcode unik).");
  }
}
