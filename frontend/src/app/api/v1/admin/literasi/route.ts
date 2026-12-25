import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import {
  ambilAksesSesiAktif,
  berikanCookieAksesSesi,
  daftarkanAksesSesiAktif,
} from "@/server/akses-sesi";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";

const buatSesiSchema = z.object({
  judul: z.string().trim().min(3).max(120),
  pin: z.string().regex(/^\d{4,12}$/, "PIN harus berisi 4 sampai 12 angka."),
});

function parseTanggal(value: string | null, akhir = false) {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  if (akhir) parsed.setUTCDate(parsed.getUTCDate() + 1);
  return parsed;
}

export async function GET(request: NextRequest) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const params = request.nextUrl.searchParams;
    const q = (params.get("q") || "").trim().slice(0, 100);
    const pageValue = Number(params.get("page") || "1");
    const limitValue = Number(params.get("limit") || "25");
    const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const limit =
      Number.isSafeInteger(limitValue) && limitValue > 0
        ? Math.min(limitValue, 100)
        : 25;
    const dari = parseTanggal(params.get("dari"));
    const sampai = parseTanggal(params.get("sampai"), true);
    if ((params.has("dari") && !dari) || (params.has("sampai") && !sampai)) {
      hasil = "validasi";
      return problemResponse(422, "VALIDATION_ERROR", "Rentang Tanggal Tidak Valid", "Gunakan format tanggal yang benar.");
    }
    if (params.get("dari") && params.get("sampai") && params.get("dari")! > params.get("sampai")!) {
      hasil = "validasi";
      return problemResponse(422, "VALIDATION_ERROR", "Rentang Tanggal Tidak Valid", "Tanggal awal tidak boleh melewati tanggal akhir.");
    }

    const where = {
      deleted_at: null,
      ...(q ? { OR: [{ judul: { contains: q, mode: "insensitive" as const } }, { slug: { contains: q, mode: "insensitive" as const } }] } : {}),
      ...(dari || sampai
        ? {
            created_at: {
              ...(dari ? { gte: dari } : {}),
              ...(sampai ? { lt: sampai } : {}),
            },
          }
        : {}),
    };
    const [sesi, total] = await Promise.all([
      prisma.sesiLiterasi.findMany({
        where,
        select: {
          id: true,
          slug: true,
          judul: true,
          status: true,
          created_at: true,
          selesai_pada: true,
          pembuat: { select: { nama_lengkap: true } },
        },
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.sesiLiterasi.count({ where }),
    ]);

    const hitungan = sesi.length
      ? await prisma.pesertaLiterasi.groupBy({
          by: ["sesi_id", "status"],
          where: { sesi_id: { in: sesi.map((baris) => baris.id) } },
          _count: { _all: true },
        })
      : [];
    const ringkasan = new Map<string, { total: number; hadir: number }>();
    for (const baris of hitungan) {
      const current = ringkasan.get(baris.sesi_id) ?? { total: 0, hadir: 0 };
      current.total += baris._count._all;
      if (baris.status === "hadir") current.hadir += baris._count._all;
      ringkasan.set(baris.sesi_id, current);
    }

    hasil = "berhasil";
    return NextResponse.json({
      data: sesi.map((baris) => ({
        id: baris.id,
        slug: baris.slug,
        judul: baris.judul,
        status: baris.status,
        created_at: baris.created_at.toISOString(),
        selesai_pada: baris.selesai_pada?.toISOString() ?? null,
        dibuat_oleh: baris.pembuat.nama_lengkap,
        total_warga: ringkasan.get(baris.id)?.total ?? 0,
        hadir: ringkasan.get(baris.id)?.hadir ?? 0,
      })),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (error) {
    console.error("Admin Pekan Literasi GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat sesi Pekan Literasi.");
  } finally {
    metric("literasi.sesi.dibaca", 1, { outcome: hasil });
    metric("literasi.sesi.dibaca.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}

export async function POST(request: NextRequest) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    if (ambilAksesSesiAktif(request, auth, "admin")) {
      hasil = "akses_sesi_lain_aktif";
      return problemResponse(
        409,
        "SESI_AKSES_LAIN_MASIH_AKTIF",
        "Akses Sesi Belum Ditutup",
        "Tutup akses sesi yang sedang dibuka sebelum membuat sesi baru."
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = buatSesiSchema.safeParse(body);
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Data Sesi Tidak Valid",
        parsed.error.issues[0]?.message ?? "Periksa kembali judul sesi dan PIN."
      );
    }

    const warga = await prisma.pengguna.findMany({
      where: {
        deleted_at: null,
        peran: { has: "warga" },
      },
      select: { id: true },
    });
    const slugDasar = parsed.data.judul
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 70);
    const slug = `${slugDasar || "pekan-literasi"}-${crypto.randomBytes(4).toString("hex")}`;
    const pin_hash = await bcrypt.hash(parsed.data.pin, 10);
    const tautan = "/profil?tab=literasi";
    const created = await prisma.$transaction(async (tx) => {
      const sesiBaru = await tx.sesiLiterasi.create({
        data: {
          slug,
          judul: parsed.data.judul,
          pin_hash,
          dibuat_oleh_id: auth.pengguna.id,
          peserta: {
            createMany: {
              data: warga.map(({ id }) => ({ pengguna_id: id })),
            },
          },
        },
        select: { id: true, slug: true, judul: true, created_at: true },
      });

      if (warga.length) {
        await tx.notifikasi.createMany({
          data: warga.map(({ id }) => ({
            pengguna_id: id,
            target_peran: "warga",
            judul: "Pekan Literasi sedang berlangsung",
            pesan: `Sesi Pekan Literasi ${parsed.data.judul} sedang aktif. Buka bagian Pekan Literasi untuk mengisi bacaan.`,
            tautan,
          })),
        });
      }

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
        aksi: "buat_sesi_literasi",
        pesan_commit: `Membuat sesi Pekan Literasi "${parsed.data.judul}" untuk ${warga.length} warga.`,
        tabel: "sesi_literasi",
        entitas_id: sesiBaru.id,
        data_baru: {
          judul: sesiBaru.judul,
          status: "aktif",
          total_warga: warga.length,
        },
      });

      return sesiBaru;
    });

    emitRealtimeEvent({ topic: "literasi", action: "created", target_peran: "all" });
    hasil = "berhasil";
    metric("literasi.sesi.dibuat", 1, { outcome: hasil });
    const response = NextResponse.json(
      { data: { ...created, created_at: created.created_at.toISOString(), total_warga: warga.length } },
      { status: 201 }
    );
    const aksesTerdaftar = await daftarkanAksesSesiAktif(
      auth,
      "literasi",
      created.slug
    );
    if (!aksesTerdaftar) {
      hasil = "akses_sesi_lain_aktif";
      return problemResponse(
        409,
        "SESI_AKSES_LAIN_MASIH_AKTIF",
        "Akses Sesi Belum Ditutup",
        "Tutup akses sesi yang sedang dibuka sebelum membuat sesi baru."
      );
    }
    return berikanCookieAksesSesi(response, auth, "literasi", created.slug);
  } catch (error) {
    console.error("Admin Pekan Literasi POST error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal membuat sesi Pekan Literasi.");
  } finally {
    metric("literasi.sesi.dibuat.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}

const hapusSesiSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(50),
});

export async function DELETE(request: NextRequest) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const parsed = hapusSesiSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      hasil = "validasi";
      return problemResponse(422, "VALIDATION_ERROR", "Pilihan Tidak Valid", "Pilih satu sampai 50 sesi untuk diarsipkan.");
    }

    const sessions = await prisma.sesiLiterasi.findMany({
      where: { id: { in: parsed.data.ids }, deleted_at: null },
      select: { id: true, judul: true, status: true },
    });
    if (!sessions.length) {
      hasil = "tidak_ditemukan";
      return problemResponse(404, "NOT_FOUND", "Sesi Tidak Ditemukan", "Sesi yang dipilih sudah tidak tersedia.");
    }
    if (sessions.some((sesi) => sesi.status === "aktif")) {
      hasil = "konflik";
      return problemResponse(409, "ACTIVE_SESSION", "Sesi Masih Aktif", "Selesaikan sesi aktif sebelum mengarsipkannya.");
    }

    const sekarang = new Date();
    const diarsipkan = await prisma.$transaction(async (tx) => {
      for (const sesi of sessions) {
        const terkunci = await tx.$queryRaw<Array<{ status: string; deleted_at: Date | null }>>`
          SELECT "status", "deleted_at"
          FROM "sesi_literasi"
          WHERE "id" = ${sesi.id}
          FOR UPDATE
        `;
        if (!terkunci[0] || terkunci[0].status !== "selesai" || terkunci[0].deleted_at) {
          return false;
        }
      }
      await tx.sesiLiterasi.updateMany({
        where: { id: { in: sessions.map((sesi) => sesi.id) }, deleted_at: null },
        data: { deleted_at: sekarang },
      });
      for (const sesi of sessions) {
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: "arsipkan_sesi_literasi",
          pesan_commit: `Mengarsipkan sesi Pekan Literasi "${sesi.judul}".`,
          tabel: "sesi_literasi",
          entitas_id: sesi.id,
          data_lama: { judul: sesi.judul, status: sesi.status },
          data_baru: { deleted_at: sekarang.toISOString() },
        });
      }
      return true;
    });
    if (!diarsipkan) {
      hasil = "konflik";
      return problemResponse(409, "ACTIVE_SESSION", "Sesi Berubah", "Muat ulang daftar dan pastikan semua sesi sudah selesai.");
    }

    emitRealtimeEvent({ topic: "literasi", action: "deleted", target_peran: "all" });
    hasil = "berhasil";
    metric("literasi.sesi.diarsipkan", sessions.length, { outcome: hasil });
    return NextResponse.json({ data: { jumlah: sessions.length } });
  } catch (error) {
    console.error("Admin Pekan Literasi DELETE error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mengarsipkan sesi.");
  } finally {
    metric("literasi.sesi.diarsipkan.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
