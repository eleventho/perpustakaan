import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";

const kebijakanSchema = z.object({
  durasi_pinjam_hari: z.number().int().min(1).max(30),
  denda_per_hari: z.number().int().min(0).max(50000),
  batas_pengambilan_jam: z.number().int().min(1).max(72),
  kuota_aktif_maks: z.number().int().min(1).max(5),
  jeda_perpanjangan_jam: z.number().int().min(1).max(168),
  batas_percobaan_perpanjangan: z.number().int().min(1).max(5),
  batas_ulasan_hari: z.number().int().min(1).max(100),
  batas_laporan_ulasan_hari: z.number().int().min(1).max(50),
  maks_durasi_perpanjangan_hari: z.number().int().min(1).max(30),
  jendela_pelanggaran_hari: z.number().int().min(1).max(365),
  batas_pengajuan_tidak_diambil: z.number().int().min(1).max(20),
  durasi_blokir_sementara_hari: z.number().int().min(1).max(365),
  blokir_permanen_setelah: z.number().int().min(1).max(20),
});

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const kebijakan = await prisma.kebijakanSistem.upsert({
      where: { id: "default" },
      update: {},
      create: {
        id: "default",
        durasi_pinjam_hari: 7,
        denda_per_hari: 500,
        batas_pengambilan_jam: 24,
        kuota_aktif_maks: 1,
        jeda_perpanjangan_jam: 24,
        batas_percobaan_perpanjangan: 2,
        batas_ulasan_hari: 10,
        batas_laporan_ulasan_hari: 3,
        maks_durasi_perpanjangan_hari: 14,
        jendela_pelanggaran_hari: 30,
        batas_pengajuan_tidak_diambil: 3,
        durasi_blokir_sementara_hari: 7,
        blokir_permanen_setelah: 3,
      },
    });

    return NextResponse.json({ data: kebijakan });
  } catch (err) {
    console.error("Admin pengaturan GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat kebijakan sistem.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = kebijakanSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Nilai kebijakan tidak valid.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const k = await tx.kebijakanSistem.upsert({
        where: { id: "default" },
        update: parsed.data,
        create: { id: "default", ...parsed.data },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "ubah_kebijakan",
        pesan_commit: `Memperbarui kebijakan sirkulasi (durasi ${k.durasi_pinjam_hari}h, denda Rp${k.denda_per_hari}/24 jam)`,
        tabel: "kebijakan_sistem",
        entitas_id: "default",
        data_baru: parsed.data,
      });

      return k;
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("Admin pengaturan PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menyimpan kebijakan sistem.");
  }
}
