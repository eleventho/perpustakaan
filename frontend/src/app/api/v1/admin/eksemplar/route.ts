import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";
import { isBilikInventoryBarcode } from "@/lib/opname-validation";

const createCopySchema = z.object({
  buku_id: z.string().min(1),
  kode_barcode: z.string().min(2),
  lokasi_rak: z.string().trim().min(1).default("Belum ditentukan"),
});

const updateCopyStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["tersedia", "rusak", "hilang"]).optional(),
  lokasi_rak: z.string().trim().min(1).optional(),
}).refine(
  (data) => Boolean(data.status) !== Boolean(data.lokasi_rak),
  { message: "Ubah status atau lokasi rak dalam satu permintaan." }
);

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sp = request.nextUrl.searchParams;
    const pageValue = Number(sp.get("page") || "1");
    const limitValue = Number(sp.get("limit") || "50");
    const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const limit =
      Number.isSafeInteger(limitValue) && limitValue > 0
        ? Math.min(limitValue, 100)
        : 50;
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const status = (sp.get("status") || "").trim();
    const statusFilter = [
      "tersedia",
      "direservasi",
      "dipinjam",
      "rusak",
      "hilang",
    ].includes(status)
      ? status as "tersedia" | "direservasi" | "dipinjam" | "rusak" | "hilang"
      : null;

    const where = {
      deleted_at: null,
      ...(statusFilter
        ? { status: statusFilter }
        : {}),
      ...(q
        ? {
            OR: [
              { kode_barcode: { contains: q, mode: "insensitive" as const } },
              { lokasi_rak: { contains: q, mode: "insensitive" as const } },
              { buku: { judul: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [list, total, statusCounts, rackOptions] = await Promise.all([
      prisma.eksemplar.findMany({
        where,
        select: {
          id: true,
          kode_barcode: true,
          lokasi_rak: true,
          status: true,
          buku_id: true,
          buku: {
            select: {
              judul: true,
              penulis: true,
              nomor_panggil: true,
            },
          },
        },
        orderBy: [{ kode_barcode: "asc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.eksemplar.count({ where }),
      prisma.eksemplar.groupBy({
        by: ["status"],
        where: { deleted_at: null },
        _count: { _all: true },
      }),
      prisma.lokasiRak.findMany({
        select: { kode: true, zona: true, rentang_ddc: true, aktif: true },
        orderBy: [{ aktif: "desc" }, { kode: "asc" }],
      }),
    ]);
    const summary = Object.fromEntries(
      statusCounts.map((count) => [count.status, count._count._all])
    );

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
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(Math.ceil(total / limit), 1),
      },
      ringkasan: summary,
      lokasi_rak: rackOptions,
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
    if (!isBilikInventoryBarcode(parsed.data.kode_barcode)) {
      return problemResponse(
        422,
        "INVALID_QR_ID",
        "ID QR Tidak Valid",
        "Masukkan ID inventaris yang sama persis dengan QR fisik, tanpa spasi di awal/akhir."
      );
    }

    const rack = await prisma.lokasiRak.findUnique({
      where: { kode: parsed.data.lokasi_rak },
      select: { kode: true, aktif: true },
    });
    if (!rack || !rack.aktif) {
      return problemResponse(422, "INVALID_RACK_LOCATION", "Lokasi Rak Tidak Tersedia", "Pilih lokasi rak yang aktif.");
    }

    const hasil = await prisma.$transaction(async (tx) => {
      await kunciBukuSirkulasi(tx, parsed.data.buku_id);
      const copy = await tx.eksemplar.create({
        data: {
          buku_id: parsed.data.buku_id,
          kode_barcode: parsed.data.kode_barcode,
          lokasi_rak: parsed.data.lokasi_rak,
          status: "tersedia",
        },
      });

      const promoted = await promosikanAntreanFIFO(tx, copy.buku_id, copy.id);
      const copyTersimpan = await tx.eksemplar.findUniqueOrThrow({ where: { id: copy.id } });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "tambah_eksemplar",
        pesan_commit: `Menambahkan eksemplar ${copy.kode_barcode} (${copy.lokasi_rak})${promoted ? " dan mempromosikan antrean FIFO" : ""}`,
        tabel: "eksemplar",
        entitas_id: copy.id,
      });

      return { copy: copyTersimpan, promoted };
    }, { isolationLevel: "Serializable" });

    if (hasil.promoted) {
      emitPromosiAntrean(hasil.promoted.pengguna_id, hasil.promoted.id, hasil.promoted.eksemplar_id);
    }
    emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: hasil.copy.id });
    emitRealtimeEvent({ topic: "reservasi", action: "updated" });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "admin" });
    invalidateCatalogCache();

    return NextResponse.json({ data: hasil.copy }, { status: 201 });
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(409, "CONCURRENT_REQUEST", "Stok Berubah", "Stok buku berubah. Muat ulang data dan coba kembali.");
    }
    console.error("Admin eksemplar POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menambahkan eksemplar (pastikan QR Code unik).");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = updateCopyStatusSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Pilih status kondisi atau lokasi rak yang valid.");
    }

    const existing = await prisma.eksemplar.findUnique({
      where: { id: parsed.data.id },
    });
    if (!existing || existing.deleted_at) {
      return problemResponse(404, "COPY_NOT_FOUND", "Eksemplar Tidak Ditemukan", "Data eksemplar tidak ditemukan.");
    }

    if (parsed.data.lokasi_rak !== undefined) {
      if (existing.status !== "tersedia" && existing.status !== "rusak") {
        return problemResponse(
          409,
          "COPY_IN_CIRCULATION",
          "Lokasi Eksemplar Tidak Dapat Diubah",
          "Hanya eksemplar tersedia atau rusak yang dapat dipindahkan."
        );
      }

      const rack = await prisma.lokasiRak.findUnique({
        where: { kode: parsed.data.lokasi_rak },
        select: { kode: true, aktif: true },
      });
      if (!rack || !rack.aktif) {
        return problemResponse(422, "INVALID_RACK_LOCATION", "Lokasi Rak Tidak Tersedia", "Pilih lokasi rak yang aktif.");
      }

      const updated = await prisma.$transaction(async (tx) => {
        const copy = await tx.eksemplar.update({
          where: { id: existing.id },
          data: { lokasi_rak: rack.kode },
        });
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: "ubah_lokasi_eksemplar",
          pesan_commit: `Memindahkan ${existing.kode_barcode} dari ${existing.lokasi_rak} ke ${rack.kode}`,
          tabel: "eksemplar",
          entitas_id: existing.id,
          data_lama: { lokasi_rak: existing.lokasi_rak },
          data_baru: { lokasi_rak: rack.kode },
        });
        return copy;
      });

      emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: updated.id });
      invalidateCatalogCache();
      return NextResponse.json({ data: updated });
    }

    const nextStatus = parsed.data.status;
    if (!nextStatus) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Status eksemplar wajib dipilih.");
    }

    if (existing.status === "dipinjam" || existing.status === "direservasi") {
      return problemResponse(
        409,
        "COPY_IN_CIRCULATION",
        "Eksemplar Sedang Dalam Sirkulasi",
        "Eksemplar yang sedang dipinjam atau direservasi harus diproses melalui Meja Sirkulasi."
      );
    }

    const hasil = await prisma.$transaction(async (tx) => {
      await kunciBukuSirkulasi(tx, existing.buku_id);
      if (nextStatus === "tersedia") {
        const promoted = await promosikanAntreanFIFO(tx, existing.buku_id, existing.id);
        const refreshed = await tx.eksemplar.findUniqueOrThrow({ where: { id: existing.id } });

        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: "ubah_kondisi_eksemplar",
          pesan_commit: promoted
            ? `Mengubah kondisi ${existing.kode_barcode} dari ${existing.status} menjadi tersedia (otomatis dipromosikan ke antrean FIFO)`
            : `Mengubah kondisi ${existing.kode_barcode} dari ${existing.status} menjadi tersedia`,
          tabel: "eksemplar",
          entitas_id: existing.id,
          data_lama: { status: existing.status },
          data_baru: { status: refreshed.status },
        });
        return { copy: refreshed, promoted };
      }

      const nextCopy = await tx.eksemplar.update({
        where: { id: existing.id },
        data: { status: nextStatus },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "ubah_kondisi_eksemplar",
        pesan_commit: `Mengubah kondisi ${existing.kode_barcode} dari ${existing.status} menjadi ${nextStatus}`,
        tabel: "eksemplar",
        entitas_id: existing.id,
        data_lama: { status: existing.status },
        data_baru: { status: nextStatus },
      });

      return { copy: nextCopy, promoted: null };
    }, { isolationLevel: "Serializable" });

    if (hasil.promoted) {
      emitPromosiAntrean(hasil.promoted.pengguna_id, hasil.promoted.id, hasil.promoted.eksemplar_id);
    }
    emitRealtimeEvent({ topic: "eksemplar", action: "updated", entity_id: hasil.copy.id });
    emitRealtimeEvent({ topic: "reservasi", action: "updated" });
    emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "admin" });
    invalidateCatalogCache();

    return NextResponse.json({ data: hasil.copy });
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(409, "CONCURRENT_REQUEST", "Stok Berubah", "Status eksemplar berubah. Muat ulang data dan coba kembali.");
    }
    console.error("Admin eksemplar PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui kondisi eksemplar.");
  }
}
