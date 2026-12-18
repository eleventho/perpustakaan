import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { createRequestProfiler } from "@/server/perf";
import { keteranganWarga } from "@/lib/pengguna";

const bukuTamuPostSchema = z.discriminatedUnion("metode", [
  z.object({
    metode: z.literal("kartu"),
    identifier: z.string().trim().min(2, "Identifier kartu anggota tidak valid."),
  }),
  z.object({
    metode: z.literal("manual"),
    pengguna_id: z.string().min(1, "Pilih anggota yang terdaftar terlebih dahulu."),
  }),
]);

function getJakartaTodayStart(): Date {
  const todayKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return new Date(`${todayKey}T00:00:00+07:00`);
}

export async function GET(request: NextRequest) {
  const perf = createRequestProfiler("GET", "/api/v1/admin/buku-tamu");
  try {
    const auth = await requireAdmin();
    perf.markAuthDone();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sp = request.nextUrl.searchParams;
    const searchAnggota = (sp.get("search_anggota") || "").trim().slice(0, 80);

    // Mode pencarian anggota terdaftar untuk Input Manual
    if (searchAnggota) {
      const anggota = await perf.trackQuery("pengguna.search_manual", () =>
        prisma.pengguna.findMany({
          where: {
            deleted_at: null,
            OR: [
              { nama_lengkap: { contains: searchAnggota, mode: "insensitive" } },
              { nomor_induk: { contains: searchAnggota, mode: "insensitive" } },
            ],
          },
          select: {
            id: true,
            nomor_induk: true,
            nama_lengkap: true,
            jabatan: true,
            kelas: true,
            jurusan: true,
            status_blokir: true,
          },
          orderBy: { nama_lengkap: "asc" },
          take: 10,
        })
      );
      return perf.json({ anggota }, 200, anggota.length);
    }

    const page = Math.max(Number(sp.get("page") || "1"), 1);
    const limit = Math.min(Math.max(Number(sp.get("limit") || "25"), 1), 100);
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const jabatanCari = ["siswa", "guru", "staf"].find(
      (nilai) => nilai === q.toLowerCase()
    );
    const dariParam = sp.get("dari");
    const sampaiParam = sp.get("sampai");

    const todayStart = getJakartaTodayStart();
    const dariDate = dariParam ? new Date(`${dariParam}T00:00:00+07:00`) : null;
    const sampaiDate = sampaiParam ? new Date(`${sampaiParam}T23:59:59+07:00`) : null;

    const where = {
      ...(dariDate && !Number.isNaN(dariDate.getTime())
        ? { waktu_kunjungan: { gte: dariDate, ...(sampaiDate && !Number.isNaN(sampaiDate.getTime()) ? { lte: sampaiDate } : {}) } }
        : sampaiDate && !Number.isNaN(sampaiDate.getTime())
          ? { waktu_kunjungan: { lte: sampaiDate } }
          : {}),
      ...(q
        ? {
            pengguna: {
              OR: [
                { nama_lengkap: { contains: q, mode: "insensitive" as const } },
                { nomor_induk: { contains: q, mode: "insensitive" as const } },
                { kelas: { contains: q, mode: "insensitive" as const } },
                { jurusan: { contains: q, mode: "insensitive" as const } },
                ...(jabatanCari ? [{ jabatan: jabatanCari as "siswa" | "guru" | "staf" }] : []),
              ],
            },
          }
        : {}),
    };

    const [rows, total, todayCount, uniqueToday] = await perf.trackQuery(
      "kunjungan_tamu.list+stats",
      () =>
        Promise.all([
          prisma.kunjunganTamu.findMany({
            where,
            select: {
              id: true,
              metode: true,
              waktu_kunjungan: true,
              pengguna: {
                select: {
                  id: true,
                  nama_lengkap: true,
                  nomor_induk: true,
                  jabatan: true,
                  kelas: true,
                  jurusan: true,
                },
              },
              admin: {
                select: { nama_lengkap: true },
              },
            },
            orderBy: [{ waktu_kunjungan: "desc" }, { id: "desc" }],
            skip: (page - 1) * limit,
            take: limit,
          }),
          prisma.kunjunganTamu.count({ where }),
          prisma.kunjunganTamu.count({
            where: { waktu_kunjungan: { gte: todayStart } },
          }),
          prisma.kunjunganTamu.groupBy({
            by: ["pengguna_id"],
            where: { waktu_kunjungan: { gte: todayStart } },
          }),
        ])
    );

    const data = rows.map((r) => ({
      id: r.id,
      metode: r.metode,
      waktu_kunjungan: r.waktu_kunjungan.toISOString(),
      pengguna_id: r.pengguna.id,
      nama_lengkap: r.pengguna.nama_lengkap,
      nomor_induk: r.pengguna.nomor_induk,
      keterangan_warga: keteranganWarga(r.pengguna),
      admin_nama: r.admin.nama_lengkap,
    }));

    return perf.json(
      {
        data,
        summary: {
          kunjungan_hari_ini: todayCount,
          pengunjung_unik_hari_ini: uniqueToday.length,
          total_periode: total,
        },
        pagination: {
          page,
          limit,
          total,
          total_pages: Math.max(Math.ceil(total / limit), 1),
        },
      },
      200,
      data.length
    );
  } catch (err) {
    console.error("Admin buku-tamu GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data Buku Tamu.");
  }
}

export async function POST(request: NextRequest) {
  const perf = createRequestProfiler("POST", "/api/v1/admin/buku-tamu");
  try {
    const auth = await requireAdmin();
    perf.markAuthDone();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = bukuTamuPostSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Input Buku Tamu tidak valid."
      );
    }

    const member = await perf.trackQuery("pengguna.lookup", async () => {
      if (parsed.data.metode === "kartu") {
        return prisma.pengguna.findFirst({
          where: {
            nomor_induk: { equals: parsed.data.identifier, mode: "insensitive" },
            deleted_at: null,
          },
          select: {
            id: true,
            nomor_induk: true,
            nama_lengkap: true,
            jabatan: true,
            kelas: true,
            jurusan: true,
            status_blokir: true,
          },
        });
      }
      return prisma.pengguna.findFirst({
        where: {
          id: parsed.data.pengguna_id,
          deleted_at: null,
        },
        select: {
          id: true,
          nomor_induk: true,
          nama_lengkap: true,
          jabatan: true,
          kelas: true,
          jurusan: true,
          status_blokir: true,
        },
      });
    });

    if (!member) {
      if (parsed.data.metode === "kartu") {
        const isBookBarcode = await prisma.eksemplar.findFirst({
          where: { kode_barcode: { equals: parsed.data.identifier, mode: "insensitive" } },
          select: { id: true },
        });
        if (isBookBarcode) {
          return problemResponse(
            422,
            "BOOK_BARCODE_NOT_ALLOWED",
            "Bukan Kartu Anggota",
            "Kode yang dipindai adalah barcode eksemplar buku. Gunakan kartu anggota untuk Buku Tamu."
          );
        }
      }
      return problemResponse(
        404,
        "MEMBER_NOT_FOUND",
        "Anggota Tidak Dikenali",
        "Kartu atau identitas anggota tidak terdaftar dalam sistem BILIK."
      );
    }

    // Perlindungan double scan (jendela idempotensi 10 detik untuk anggota yang sama)
    const tenSecondsAgo = new Date(Date.now() - 10_000);
    const recentVisit = await perf.trackQuery("kunjungan_tamu.dedup_check", () =>
      prisma.kunjunganTamu.findFirst({
        where: {
          pengguna_id: member.id,
          waktu_kunjungan: { gte: tenSecondsAgo },
        },
        orderBy: { waktu_kunjungan: "desc" },
        select: {
          id: true,
          metode: true,
          waktu_kunjungan: true,
        },
      })
    );

    if (recentVisit) {
      return perf.json(
        {
          deduplicated: true,
          message: `Pemindaian ganda diabaikan. Kunjungan ${member.nama_lengkap} baru saja tercatat.`,
          data: {
            id: recentVisit.id,
            metode: recentVisit.metode,
            waktu_kunjungan: recentVisit.waktu_kunjungan.toISOString(),
            pengguna_id: member.id,
            nama_lengkap: member.nama_lengkap,
            nomor_induk: member.nomor_induk,
            keterangan_warga: keteranganWarga(member),
          },
        },
        200,
        1
      );
    }

    const created = await perf.trackQuery("kunjungan_tamu.create", () =>
      prisma.$transaction(async (tx) => {
        const visit = await tx.kunjunganTamu.create({
          data: {
            pengguna_id: member.id,
            admin_id: auth.pengguna.id,
            metode: parsed.data.metode,
          },
          select: {
            id: true,
            metode: true,
            waktu_kunjungan: true,
          },
        });

        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
          aksi: "catat_buku_tamu",
          pesan_commit: `Mencatat kunjungan ${member.nama_lengkap} (${member.nomor_induk}) via ${parsed.data.metode}`,
          tabel: "kunjungan_tamu",
          entitas_id: visit.id,
        });

        return visit;
      })
    );

    emitRealtimeEvent({
      topic: "buku_tamu",
      action: "created",
      pengguna_id: member.id,
      entity_id: created.id,
    });

    return perf.json(
      {
        deduplicated: false,
        data: {
          id: created.id,
          metode: created.metode,
          waktu_kunjungan: created.waktu_kunjungan.toISOString(),
          pengguna_id: member.id,
          nama_lengkap: member.nama_lengkap,
          nomor_induk: member.nomor_induk,
          keterangan_warga: keteranganWarga(member),
        },
      },
      201,
      1
    );
  } catch (err) {
    console.error("Admin buku-tamu POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mencatat kunjungan Buku Tamu.");
  }
}
