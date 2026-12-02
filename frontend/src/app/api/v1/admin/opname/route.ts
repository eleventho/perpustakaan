import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";

const opnameActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("buat_sesi"),
    judul: z.string().trim().min(3),
  }),
  z.object({
    action: z.literal("pindai"),
    sesi_id: z.string().min(1),
    kode_barcode: z.string().trim().min(1),
    temuan: z.enum(["cocok", "rusak", "hilang", "salah_lokasi"]).default("cocok"),
  }),
  z.object({
    action: z.literal("commit"),
    sesi_id: z.string().min(1),
    pesan_commit: z.string().trim().min(5, "Pesan commit minimal 5 karakter"),
  }),
]);

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sesiList = await prisma.opnameSesi.findMany({
      include: {
        petugas: { select: { nama_lengkap: true } },
        detail: {
          include: {
            eksemplar: { include: { buku: true } },
          },
          orderBy: { eksemplar: { kode_barcode: "asc" } },
        },
      },
      orderBy: { dibuat_pada: "desc" },
    });

    return NextResponse.json({
      data: sesiList.map((s) => ({
        id: s.id,
        kode_sesi: s.kode_sesi,
        judul: s.judul,
        status: s.status,
        petugas_nama: s.petugas.nama_lengkap,
        pesan_commit: s.pesan_commit,
        dibuat_pada: s.dibuat_pada.toISOString(),
        disahkan_pada: s.disahkan_pada?.toISOString() ?? null,
        detail: s.detail.map((d) => ({
          id: d.id,
          eksemplar_id: d.eksemplar_id,
          kode_barcode: d.eksemplar.kode_barcode,
          judul_buku: d.eksemplar.buku.judul,
          lokasi_rak: d.eksemplar.lokasi_rak,
          status_sistem_awal: d.status_sistem_awal,
          status_fisik_temuan: d.status_fisik_temuan,
          sudah_dipindai: d.sudah_dipindai,
        })),
      })),
    });
  } catch (err) {
    console.error("Admin opname GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat sesi stock opname.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = opnameActionSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Data stock opname tidak valid.");
    }

    if (parsed.data.action === "buat_sesi") {
      const judulSesi = parsed.data.judul;
      const semuaEksemplar = await prisma.eksemplar.findMany({ where: { deleted_at: null } });
      const created = await prisma.$transaction(async (tx) => {
        const sesi = await tx.opnameSesi.create({
          data: {
            kode_sesi: `OPN-${Date.now().toString().slice(-6)}`,
            judul: judulSesi,
            status: "berjalan",
            petugas_id: auth.pengguna.id,
          },
        });

        if (semuaEksemplar.length > 0) {
          await tx.opnameDetail.createMany({
            data: semuaEksemplar.map((e) => ({
              sesi_id: sesi.id,
              eksemplar_id: e.id,
              status_sistem_awal: e.status,
            })),
          });
        }

        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: "opname_mulai",
          pesan_commit: `Memulai sesi stock opname: ${sesi.judul}`,
          tabel: "opname_sesi",
          entitas_id: sesi.id,
        });

        return sesi;
      });
      return NextResponse.json({ data: created }, { status: 201 });
    }

    if (parsed.data.action === "pindai") {
      const { sesi_id, kode_barcode, temuan } = parsed.data;
      const eksemplar = await prisma.eksemplar.findFirst({
        where: { kode_barcode: { equals: kode_barcode, mode: "insensitive" }, deleted_at: null },
      });
      if (!eksemplar) {
        return problemResponse(404, "COPY_NOT_FOUND", "Barcode Tidak Ditemukan", `Barcode ${kode_barcode} tidak terdaftar.`);
      }

      const detail = await prisma.opnameDetail.updateMany({
        where: { sesi_id, eksemplar_id: eksemplar.id },
        data: {
          sudah_dipindai: true,
          status_fisik_temuan: temuan,
          dipindai_pada: new Date(),
        },
      });

      if (detail.count === 0) {
        return problemResponse(404, "DETAIL_NOT_FOUND", "Tidak Masuk Sesi", "Eksemplar tidak ada dalam sesi opname ini.");
      }

      return NextResponse.json({ ok: true });
    }

    if (parsed.data.action === "commit") {
      const { sesi_id, pesan_commit } = parsed.data;
      const sesi = await prisma.opnameSesi.findUnique({
        where: { id: sesi_id },
        include: { detail: true },
      });
      if (!sesi || sesi.status !== "berjalan") {
        return problemResponse(404, "NOT_FOUND", "Sesi Tidak Aktif", "Sesi opname tidak ditemukan atau sudah disahkan.");
      }

      await prisma.$transaction(async (tx) => {
        for (const d of sesi.detail) {
          if (d.status_fisik_temuan === "rusak" || d.status_fisik_temuan === "hilang") {
            await tx.eksemplar.update({
              where: { id: d.eksemplar_id },
              data: { status: d.status_fisik_temuan },
            });
          }
        }

        await tx.opnameSesi.update({
          where: { id: sesi.id },
          data: {
            status: "selesai_commit",
            pesan_commit,
            disahkan_pada: new Date(),
          },
        });

        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: "opname_commit",
          pesan_commit: `[${sesi.kode_sesi}] ${pesan_commit}`,
          tabel: "opname_sesi",
          entitas_id: sesi.id,
        });
      });

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false }, { status: 400 });
  } catch (err) {
    console.error("Admin opname POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses stock opname.");
  }
}
