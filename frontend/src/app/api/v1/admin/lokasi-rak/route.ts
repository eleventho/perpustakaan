import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";

const optionalLabelSchema = z.preprocess(
  (value) => typeof value === "string" ? value.trim() || null : value,
  z.union([z.string().max(120), z.null()]).optional()
);

const createRackSchema = z.object({
  kode: z.string().trim().min(2).max(80),
  zona: optionalLabelSchema,
  rentang_ddc: optionalLabelSchema,
});

const updateRackSchema = z.object({
  kode: z.string().trim().min(2).max(80),
  zona: optionalLabelSchema,
  rentang_ddc: optionalLabelSchema,
  aktif: z.boolean().optional(),
}).refine(
  (data) =>
    data.zona !== undefined ||
    data.rentang_ddc !== undefined ||
    data.aktif !== undefined,
  { message: "Setidaknya satu data lokasi rak harus diperbarui." }
);

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const locations = await prisma.lokasiRak.findMany({
      select: {
        kode: true,
        zona: true,
        rentang_ddc: true,
        aktif: true,
        _count: {
          select: {
            eksemplar: { where: { deleted_at: null } },
          },
        },
      },
      orderBy: [{ aktif: "desc" }, { kode: "asc" }],
    });

    return NextResponse.json({
      data: locations.map((location) => ({
        kode: location.kode,
        zona: location.zona,
        rentang_ddc: location.rentang_ddc,
        aktif: location.aktif,
        jumlah_eksemplar: location._count.eksemplar,
      })),
    });
  } catch (err) {
    console.error("Admin lokasi rak GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat daftar lokasi rak.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const parsed = createRackSchema.safeParse(await request.json());
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Kode rak wajib diisi. Zona dan rentang DDC maksimal 120 karakter.");
    }

    const existing = await prisma.lokasiRak.findUnique({ where: { kode: parsed.data.kode } });
    if (existing) {
      return problemResponse(409, "RACK_ALREADY_EXISTS", "Lokasi Rak Sudah Ada", "Gunakan kode lokasi rak yang berbeda.");
    }

    const created = await prisma.$transaction(async (tx) => {
      const location = await tx.lokasiRak.create({
        data: { ...parsed.data, aktif: true },
      });
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "tambah_lokasi_rak",
        pesan_commit: `Menambahkan lokasi rak "${location.kode}"`,
        tabel: "lokasi_rak",
        entitas_id: location.kode,
        data_baru: {
          kode: location.kode,
          zona: location.zona,
          rentang_ddc: location.rentang_ddc,
        },
      });
      return location;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      err.code === "P2002"
    ) {
      return problemResponse(409, "RACK_ALREADY_EXISTS", "Lokasi Rak Sudah Ada", "Gunakan kode lokasi rak yang berbeda.");
    }
    console.error("Admin lokasi rak POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menambahkan lokasi rak.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const parsed = updateRackSchema.safeParse(await request.json());
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Perubahan lokasi rak tidak valid.");
    }

    const { kode, ...changes } = parsed.data;
    const existing = await prisma.lokasiRak.findUnique({ where: { kode } });
    if (!existing) {
      return problemResponse(404, "RACK_NOT_FOUND", "Lokasi Rak Tidak Ditemukan", "Lokasi rak tidak ditemukan.");
    }
    if (kode === "Belum ditentukan" && changes.aktif === false) {
      return problemResponse(422, "UNASSIGNED_RACK_REQUIRED", "Lokasi Wajib Dipertahankan", "Lokasi “Belum ditentukan” tidak dapat dinonaktifkan.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const location = await tx.lokasiRak.update({
        where: { kode },
        data: changes,
      });
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "ubah_lokasi_rak",
        pesan_commit: `Memperbarui lokasi rak "${location.kode}"`,
        tabel: "lokasi_rak",
        entitas_id: location.kode,
        data_lama: {
          zona: existing.zona,
          rentang_ddc: existing.rentang_ddc,
          aktif: existing.aktif,
        },
        data_baru: {
          zona: location.zona,
          rentang_ddc: location.rentang_ddc,
          aktif: location.aktif,
        },
      });
      return location;
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("Admin lokasi rak PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui lokasi rak.");
  }
}
