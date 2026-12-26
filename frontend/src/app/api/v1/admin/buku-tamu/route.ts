import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { createRequestProfiler } from "@/server/perf";
import { keteranganWarga } from "@/lib/pengguna";
import { normalisasi_uid_rfid } from "@/lib/uid-rfid";
import {
  sesiWibDariWaktu,
  tanggalDatabase,
  tanggalValid,
  tanggalWibDariWaktu,
  rentangTanggalWib,
  TANGGAL_MULAI_BUKU_TAMU,
} from "@/lib/kalender-operasional";

const bukuTamuPostSchema = z.discriminatedUnion("metode", [
  z.object({
    metode: z.literal("kartu"),
    identifier: z
      .string()
      .trim()
      .min(2, "Identifier kartu anggota tidak valid.")
      .max(128, "Identifier kartu anggota terlalu panjang."),
  }),
  z.object({
    metode: z.literal("manual"),
    pengguna_id: z
      .string()
      .trim()
      .min(1, "Pilih anggota yang terdaftar terlebih dahulu.")
      .max(64, "Identitas anggota tidak valid."),
  }),
]);

export async function GET(request: NextRequest) {
  const perf = createRequestProfiler("GET", "/api/v1/admin/buku-tamu");
  const startedAt = performance.now();
  let outcome = "error";
  try {
    const auth = await requireAdmin();
    perf.markAuthDone();
    if ("error" in auth) {
      outcome = "ditolak";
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
            peran: { has: "warga" },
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
            uid_rfid: true,
            token_nfc: true,
          },
          orderBy: { nama_lengkap: "asc" },
          take: 10,
        })
      );
      outcome = "berhasil";
      return perf.json(
        {
          anggota: anggota.map(({ token_nfc, uid_rfid, ...member }) => ({
            ...member,
            kartu_nfc_tertaut: Boolean(uid_rfid || token_nfc),
          })),
        },
        200,
        anggota.length
      );
    }

    const page = Math.max(Number(sp.get("page") || "1"), 1);
    const limit = Math.min(Math.max(Number(sp.get("limit") || "25"), 1), 100);
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const sesiParam = sp.get("sesi_kunjungan");
    if (sesiParam && sesiParam !== "pagi" && sesiParam !== "siang") {
      outcome = "validasi_gagal";
      return problemResponse(
        400,
        "INVALID_VISIT_SESSION",
        "Sesi Kunjungan Tidak Valid",
        "Gunakan sesi pagi atau siang."
      );
    }
    const sesiFilter: "pagi" | "siang" | null =
      sesiParam === "pagi" || sesiParam === "siang" ? sesiParam : null;
    const jabatanCari = ["siswa", "guru", "staf"].find(
      (nilai) => nilai === q.toLowerCase()
    );
    const dariParam = sp.get("dari");
    const sampaiParam = sp.get("sampai");
    if (
      (dariParam && !tanggalValid(dariParam)) ||
      (sampaiParam && !tanggalValid(sampaiParam))
    ) {
      outcome = "tanggal_tidak_valid";
      return problemResponse(
        400,
        "INVALID_DATE",
        "Tanggal Tidak Valid",
        "Gunakan tanggal dengan format YYYY-MM-DD."
      );
    }
    if (dariParam && sampaiParam && dariParam > sampaiParam) {
      outcome = "rentang_tanggal_tidak_valid";
      return problemResponse(
        400,
        "INVALID_DATE_RANGE",
        "Rentang Tanggal Tidak Valid",
        "Tanggal awal harus sama dengan atau sebelum tanggal akhir."
      );
    }

    const rentangTanggal =
      dariParam || sampaiParam
        ? {
            ...(dariParam ? { gte: tanggalDatabase(dariParam) } : {}),
            ...(sampaiParam ? { lte: tanggalDatabase(sampaiParam) } : {}),
          }
        : null;
    const hariIni = tanggalWibDariWaktu(new Date());
    const hariIniDb = tanggalDatabase(hariIni);
    const { mulai: awalHariWib, sebelum: sebelumHariWib } =
      rentangTanggalWib(hariIni);

    const where: Prisma.KunjunganTamuWhereInput = {
      dibatalkan_pada: null,
      ...(sesiFilter ? { sesi_kunjungan: sesiFilter } : {}),
      ...(rentangTanggal ? { tanggal_operasional: rentangTanggal } : {}),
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

    const [
      rows,
      total,
      todayCount,
      uniqueToday,
      wargaIkutLiterasiHariIni,
      totalWargaHariIni,
    ] = await perf.trackQuery(
      "kunjungan_tamu.list+stats",
      () =>
        Promise.all([
          prisma.kunjunganTamu.findMany({
            where,
            select: {
              id: true,
              metode: true,
              waktu_kunjungan: true,
              tanggal_operasional: true,
              sesi_kunjungan: true,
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
            where: {
              tanggal_operasional: hariIniDb,
              dibatalkan_pada: null,
            },
          }),
          prisma.kunjunganTamu.groupBy({
            by: ["pengguna_id"],
            where: {
              tanggal_operasional: hariIniDb,
              dibatalkan_pada: null,
            },
          }),
          prisma.pesertaLiterasi.groupBy({
            by: ["pengguna_id"],
            where: {
              status: "hadir",
              waktu_input: {
                gte: awalHariWib,
                lt: sebelumHariWib,
              },
              sesi: { is: { deleted_at: null } },
            },
          }),
          prisma.keanggotaanWarga.groupBy({
            by: ["pengguna_id"],
            where: {
              mulai_berlaku_pada: { lt: sebelumHariWib },
              OR: [
                { berakhir_pada: null },
                { berakhir_pada: { gte: awalHariWib } },
              ],
            },
          }),
        ])
    );

    const data = rows.map((r) => ({
      id: r.id,
      metode: r.metode,
      waktu_kunjungan: r.waktu_kunjungan.toISOString(),
      sesi_kunjungan: r.sesi_kunjungan,
      pengguna_id: r.pengguna.id,
      nama_lengkap: r.pengguna.nama_lengkap,
      nomor_induk: r.pengguna.nomor_induk,
      keterangan_warga: keteranganWarga(r.pengguna),
      admin_nama: r.admin.nama_lengkap,
    }));

    outcome = "berhasil";
    return perf.json(
      {
        data,
        summary: {
          kunjungan_hari_ini: todayCount,
          pengunjung_unik_hari_ini: uniqueToday.length,
          warga_ikut_literasi_hari_ini: wargaIkutLiterasiHariIni.length,
          total_warga_hari_ini: totalWargaHariIni.length,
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
    outcome = "gagal";
    console.error("Admin buku-tamu GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data Buku Tamu.");
  } finally {
    metric("buku_tamu.riwayat.dibaca", 1, { outcome });
    metric("buku_tamu.riwayat.durasi_ms", performance.now() - startedAt, {
      outcome,
    });
  }
}

export async function POST(request: NextRequest) {
  const perf = createRequestProfiler("POST", "/api/v1/admin/buku-tamu");
  const startedAt = performance.now();
  let outcome = "error";
  try {
    const auth = await requireAdmin();
    perf.markAuthDone();
    if ("error" in auth) {
      outcome = "ditolak";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      outcome = "json_tidak_valid";
      return problemResponse(
        400,
        "INVALID_JSON",
        "Format Tidak Valid",
        "Isi permintaan Buku Tamu harus berupa JSON yang valid."
      );
    }
    const parsed = bukuTamuPostSchema.safeParse(body);
    if (!parsed.success) {
      outcome = "validasi_gagal";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Input Buku Tamu tidak valid."
      );
    }
    const uid_rfid =
      parsed.data.metode === "kartu"
        ? normalisasi_uid_rfid(parsed.data.identifier)
        : null;

    const waktuKunjungan = new Date();
    const tanggalOperasional = tanggalWibDariWaktu(waktuKunjungan);
    if (tanggalOperasional < TANGGAL_MULAI_BUKU_TAMU) {
      outcome = "belum_dimulai";
      return problemResponse(
        409,
        "BUKU_TAMU_NOT_STARTED",
        "Buku Tamu Belum Dimulai",
        `Pencatatan kalender operasional dimulai ${TANGGAL_MULAI_BUKU_TAMU}.`
      );
    }
    const sesiKunjungan = sesiWibDariWaktu(waktuKunjungan);
    const tanggalOperasionalDb = tanggalDatabase(tanggalOperasional);

    const catatKunjungan = () =>
      prisma.$transaction(
        async (tx) => {
          const member =
            parsed.data.metode === "kartu"
              ? await tx.pengguna.findFirst({
                  where: {
                    OR: [
                      {
                        nomor_induk: {
                          equals: parsed.data.identifier,
                          mode: "insensitive",
                        },
                      },
                      ...(uid_rfid ? [{ uid_rfid }] : []),
                      { token_nfc: parsed.data.identifier },
                    ],
                    deleted_at: null,
                    peran: { has: "warga" },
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
                })
              : await tx.pengguna.findFirst({
                  where: {
                    id: parsed.data.pengguna_id,
                    deleted_at: null,
                    peran: { has: "warga" },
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

          if (!member) {
            const isBookBarcode =
              parsed.data.metode === "kartu"
                ? Boolean(
                    await tx.eksemplar.findFirst({
                      where: {
                        kode_barcode: { equals: parsed.data.identifier, mode: "insensitive" },
                      },
                      select: { id: true },
                    })
                  )
                : false;
            return { jenis: "tidak_ditemukan" as const, isBookBarcode };
          }

          await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id" FROM "pengguna" WHERE "id" = ${member.id} FOR UPDATE
          `;

          const recentVisit = await tx.kunjunganTamu.findFirst({
            where: {
              pengguna_id: member.id,
              tanggal_operasional: tanggalOperasionalDb,
              sesi_kunjungan: sesiKunjungan,
              dibatalkan_pada: null,
            },
            orderBy: { waktu_kunjungan: "asc" },
            select: {
              id: true,
              metode: true,
              waktu_kunjungan: true,
              sesi_kunjungan: true,
            },
          });

          if (recentVisit) {
            return {
              jenis: "duplikat" as const,
              member,
              visit: recentVisit,
            };
          }

          const visit = await tx.kunjunganTamu.create({
            data: {
              pengguna_id: member.id,
              admin_id: auth.pengguna.id,
              metode: parsed.data.metode,
              tanggal_operasional: tanggalOperasionalDb,
              sesi_kunjungan: sesiKunjungan,
              waktu_kunjungan: waktuKunjungan,
            },
            select: {
              id: true,
              metode: true,
              waktu_kunjungan: true,
              sesi_kunjungan: true,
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

          return { jenis: "dicatat" as const, member, visit };
        },
        { isolationLevel: "Serializable" }
      );

    const result = await perf.trackQuery("kunjungan_tamu.record", async () => {
      try {
        return await catatKunjungan();
      } catch (error) {
        if (!isTransactionConflict(error)) throw error;
        return catatKunjungan();
      }
    });

    if (result.jenis === "tidak_ditemukan") {
      if (result.isBookBarcode) {
        outcome = "barcode_buku";
        return problemResponse(
          422,
          "BOOK_BARCODE_NOT_ALLOWED",
          "Bukan Kartu Anggota",
          "Kode yang dipindai adalah barcode eksemplar buku. Gunakan kartu anggota untuk Buku Tamu."
        );
      }
      outcome = "tidak_ditemukan";
      return problemResponse(
        404,
        "MEMBER_NOT_FOUND",
        "Anggota Tidak Dikenali",
        uid_rfid
          ? "UID kartu NFC tidak terdaftar pada data warga."
          : "Kartu atau identitas anggota tidak terdaftar dalam sistem BILIK."
      );
    }

    if (result.jenis === "duplikat") {
      outcome = "duplikat";
      return perf.json(
        {
          deduplicated: true,
          message: `Kunjungan ${result.member.nama_lengkap} baru saja tercatat. Pemindaian ganda diabaikan.`,
          data: {
            id: result.visit.id,
            metode: result.visit.metode,
            waktu_kunjungan: result.visit.waktu_kunjungan.toISOString(),
            sesi_kunjungan: result.visit.sesi_kunjungan,
            pengguna_id: result.member.id,
            nama_lengkap: result.member.nama_lengkap,
            nomor_induk: result.member.nomor_induk,
            keterangan_warga: keteranganWarga(result.member),
          },
        },
        200,
        1
      );
    }

    outcome = "berhasil";

    emitRealtimeEvent({
      topic: "buku_tamu",
      action: "created",
      pengguna_id: result.member.id,
      entity_id: result.visit.id,
    });
    emitRealtimeEvent({
      topic: "kalender_operasional",
      action: "updated",
      entity_id: result.visit.id,
    });

    return perf.json(
      {
        deduplicated: false,
        data: {
          id: result.visit.id,
          metode: result.visit.metode,
          waktu_kunjungan: result.visit.waktu_kunjungan.toISOString(),
          sesi_kunjungan: result.visit.sesi_kunjungan,
          pengguna_id: result.member.id,
          nama_lengkap: result.member.nama_lengkap,
          nomor_induk: result.member.nomor_induk,
          keterangan_warga: keteranganWarga(result.member),
        },
      },
      201,
      1
    );
  } catch (err) {
    if (isTransactionConflict(err)) {
      outcome = "konflik";
      return problemResponse(
        409,
        "CONCURRENT_REQUEST",
        "Kunjungan Sedang Diproses",
        "Kunjungan berubah saat diproses. Tunggu sebentar lalu pindai ulang kartu."
      );
    }
    console.error("Admin buku-tamu POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mencatat kunjungan Buku Tamu.");
  } finally {
    metric("buku_tamu.kunjungan.dicatat", 1, { outcome });
    metric("buku_tamu.kunjungan.durasi_ms", performance.now() - startedAt, { outcome });
  }
}
