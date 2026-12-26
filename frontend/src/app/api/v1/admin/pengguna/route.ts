import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import {
  adalahAdminMaster,
  hapusSesiAktif,
  requireAdmin,
} from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { validatePasswordPolicy } from "@/server/password-policy";
import { catatAuditCommit } from "@/server/audit";
import { KodePeran } from "@prisma/client";
import { sinkronkanKeanggotaanWarga } from "@/server/keanggotaan-warga";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { emitPromosiAntrean } from "@/server/realtime";

const createUserSchema = z.object({
  nomor_induk: z.string().trim().min(3),
  nama_lengkap: z.string().trim().min(2),
  jabatan: z.enum(["siswa", "guru", "staf"]),
  kelas: z.string().trim().max(40).optional().default(""),
  jurusan: z.string().trim().max(60).optional().default(""),
  email: z.string().trim().email().nullable().optional(),
  password: z.string().min(8),
  peran: z.enum(["warga", "admin"]).default("warga"),
}).superRefine((data, ctx) => {
  if (data.jabatan === "siswa") {
    if (!data.kelas || data.kelas === "-") {
      ctx.addIssue({ code: "custom", path: ["kelas"], message: "Kelas wajib diisi untuk siswa." });
    }
    if (!data.jurusan || data.jurusan === "-") {
      ctx.addIssue({ code: "custom", path: ["jurusan"], message: "Jurusan wajib diisi untuk siswa." });
    }
  }
});

const bulkUserSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("reset_password"),
    ids: z.array(z.string().min(1)).min(1).max(100),
  }),
  z.object({
    action: z.literal("blokir"),
    ids: z.array(z.string().min(1)).min(1).max(100),
  }),
  z.object({
    action: z.literal("buka_blokir"),
    ids: z.array(z.string().min(1)).min(1).max(100),
  }),
  z.object({
    action: z.literal("hapus"),
    ids: z.array(z.string().min(1)).min(1).max(100),
  }),
]);

class KesalahanTargetPenggunaBerubah extends Error {}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const sp = request.nextUrl.searchParams;
    const page = Math.max(Number(sp.get("page") || "1"), 1);
    const limit = Math.min(Math.max(Number(sp.get("limit") || "50"), 1), 100);
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const peran = (sp.get("peran") || "").trim();
    const jabatanCari = ["siswa", "guru", "staf"].find(
      (nilai) => nilai === q.toLowerCase()
    );

    const where = {
      deleted_at: null,
      ...(q
        ? {
            OR: [
              { nama_lengkap: { contains: q, mode: "insensitive" as const } },
              { nomor_induk: { contains: q, mode: "insensitive" as const } },
              { kelas: { contains: q, mode: "insensitive" as const } },
              { jurusan: { contains: q, mode: "insensitive" as const } },
              ...(jabatanCari ? [{ jabatan: jabatanCari as "siswa" | "guru" | "staf" }] : []),
            ],
          }
        : {}),
      ...(peran === "admin_master"
        ? { is_admin_master: true }
        : peran === "admin"
          ? { peran: { has: "admin" as KodePeran } }
          : peran === "warga"
            ? {
                peran: { has: "warga" as KodePeran },
                NOT: { peran: { has: "admin" as KodePeran } },
              }
            : {}),
    };

    const [users, total] = await Promise.all([
      prisma.pengguna.findMany({
        where,
        select: {
          id: true,
          nomor_induk: true,
          nama_lengkap: true,
          email: true,
          jabatan: true,
          kelas: true,
          jurusan: true,
          peran: true,
          is_admin_master: true,
          status_blokir: true,
          wajib_ganti_password: true,
          created_at: true,
          denda: {
            where: { status: "belum_lunas" },
            select: { nominal: true },
          },
          _count: {
            select: {
              pinjaman: { where: { status: { in: ["aktif", "terlambat"] } } },
            },
          },
        },
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.pengguna.count({ where }),
    ]);

    return NextResponse.json({
      data: users.map((u) => ({
        id: u.id,
        nomor_induk: u.nomor_induk,
        nama_lengkap: u.nama_lengkap,
        email: u.email,
        jabatan: u.jabatan,
        kelas: u.kelas,
        jurusan: u.jurusan,
        peran: u.peran,
        is_admin_master: u.is_admin_master,
        status_blokir: u.status_blokir,
        wajib_ganti_password: u.wajib_ganti_password,
        denda_aktif: u.denda.reduce((s, d) => s + d.nominal, 0),
        pinjaman_aktif_count: u._count.pinjaman,
        created_at: u.created_at.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (err) {
    console.error("Admin pengguna GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat data pengguna.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Data pendaftaran pengguna tidak valid.");
    }

    const { nomor_induk, nama_lengkap, jabatan, kelas, jurusan, email, password, peran } = parsed.data;

    if (peran === "admin" && !adalahAdminMaster(auth.pengguna)) {
      return problemResponse(
        403,
        "FORBIDDEN",
        "Hanya Admin Master",
        "Hanya Admin Master yang berwenang membuat akun Admin."
      );
    }

    const policy = validatePasswordPolicy(password);
    if (!policy.valid) {
      return problemResponse(422, "WEAK_PASSWORD", "Kebijakan Kata Sandi", policy.message || "Kata sandi terlalu lemah.");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const roles: KodePeran[] = peran === "admin" ? ["warga", "admin"] : ["warga"];
    const dibuatPada = new Date();

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.pengguna.create({
        data: {
          nomor_induk,
          nama_lengkap,
          jabatan,
          kelas: jabatan === "siswa" ? kelas : "-",
          jurusan: jabatan === "siswa" ? jurusan : "-",
          email: email || null,
          password_hash: passwordHash,
          wajib_ganti_password: true,
          peran: roles,
          is_admin_master: false,
          created_at: dibuatPada,
        },
        select: {
          id: true,
          nomor_induk: true,
          nama_lengkap: true,
          email: true,
          jabatan: true,
          kelas: true,
          jurusan: true,
          peran: true,
          is_admin_master: true,
          status_blokir: true,
        },
      });

      await sinkronkanKeanggotaanWarga(tx, user.id, true, dibuatPada);

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: adalahAdminMaster(auth.pengguna) ? "admin_master" : "admin",
        aksi: "tambah_pengguna",
        pesan_commit: `Mendaftarkan akun ${user.nomor_induk} (${roles.join(", ")})`,
        tabel: "pengguna",
        entitas_id: user.id,
      });

      return user;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Admin pengguna POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal mendaftarkan akun (pastikan Nomor Induk/Email belum terdaftar).");
  }
}

export async function PATCH(request: NextRequest) {
  const startedAt = performance.now();
  let ukurResetMassal = false;
  let outcome: "success" | "failure" = "failure";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = bulkUserSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Perintah massal pengguna tidak valid.");
    }

    const ids = [...new Set(parsed.data.ids)];
    const targets = await prisma.pengguna.findMany({
      where: { id: { in: ids }, deleted_at: null },
      select: {
        id: true,
        is_admin_master: true,
        peran: true,
        status_blokir: true,
      },
    });
    if (targets.length !== ids.length) {
      return problemResponse(404, "USER_NOT_FOUND", "Pengguna Tidak Ditemukan", "Ada pengguna yang tidak ditemukan.");
    }

    const pengelolaAdminMaster = adalahAdminMaster(auth.pengguna);
    const targetMencakupAdmin = targets.some(
      (target) =>
        target.is_admin_master ||
        target.peran.includes("admin") ||
        target.peran.includes("admin_master")
    );
    if (!pengelolaAdminMaster && targetMencakupAdmin) {
      return problemResponse(
        403,
        "ADMIN_MASTER_DIPERLUKAN",
        "Akun Admin Terlindungi",
        "Hanya Admin Master yang dapat mengelola akun Admin."
      );
    }
    if (
      parsed.data.action !== "reset_password" &&
      targets.some((target) => target.is_admin_master || target.peran.includes("admin_master"))
    ) {
      return problemResponse(403, "IMMUTABLE_MASTER", "Akun Terlindungi", "Akun Admin Master tidak dapat diproses massal.");
    }

    if (parsed.data.action === "blokir" && targets.some((target) => target.status_blokir !== "normal")) {
      return problemResponse(409, "MIXED_BLOCK_STATUS", "Status Tidak Seragam", "Semua pengguna yang dipilih harus berstatus normal untuk diblokir.");
    }
    if (parsed.data.action === "buka_blokir" && targets.some((target) => target.status_blokir === "normal")) {
      return problemResponse(409, "MIXED_BLOCK_STATUS", "Status Tidak Seragam", "Semua pengguna yang dipilih harus sedang diblokir untuk dibuka blokirnya.");
    }

    if (parsed.data.action === "reset_password") {
      ukurResetMassal = true;
      const passwordHash = await bcrypt.hash("Warga@1992", 10);
      await prisma.$transaction(async (tx) => {
        const perubahan = await tx.pengguna.updateMany({
          where: {
            id: { in: ids },
            deleted_at: null,
            ...(pengelolaAdminMaster
              ? {}
              : {
                  is_admin_master: false,
                  peran: { has: "warga" as const },
                  NOT: { peran: { has: "admin" as const } },
                }),
          },
          data: { password_hash: passwordHash, wajib_ganti_password: true },
        });
        if (perubahan.count !== ids.length) {
          throw new KesalahanTargetPenggunaBerubah();
        }
        await tx.sesi.deleteMany({
          where: { pengguna_id: { in: ids } },
        });
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: pengelolaAdminMaster ? "admin_master" : "admin",
          aksi: "reset_password_massal",
          pesan_commit: `Mereset kata sandi massal ${ids.length} pengguna ke kata sandi default`,
          tabel: "pengguna",
          entitas_id: ids.join(","),
        });
      });
      if (ids.includes(auth.pengguna.id)) {
        await hapusSesiAktif();
      }
      outcome = "success";
      return NextResponse.json({ ok: true, diproses: ids.length });
    }

    if (parsed.data.action === "hapus") {
      const [activeTransactions, activeReservations, unpaidFines] = await Promise.all([
        prisma.pinjaman.count({ where: { pengguna_id: { in: ids }, status: { in: ["aktif", "terlambat"] } } }),
        prisma.reservasi.count({ where: { pengguna_id: { in: ids }, status: { in: ["menunggu", "siap_diambil"] } } }),
        prisma.denda.count({ where: { pengguna_id: { in: ids }, status: "belum_lunas" } }),
      ]);
      if (activeTransactions || activeReservations || unpaidFines) {
        return problemResponse(409, "USER_HAS_ACTIVE_DATA", "Pengguna Masih Memiliki Data Aktif", "Pengguna terpilih memiliki pinjaman, pengajuan, atau denda aktif sehingga tidak dapat dihapus.");
      }
      await prisma.$transaction(async (tx) => {
        const dihapusPada = new Date();
        const perubahan = await tx.pengguna.updateMany({
          where: {
            id: { in: ids },
            deleted_at: null,
            is_admin_master: false,
            ...(pengelolaAdminMaster
              ? {}
              : {
                  peran: { has: "warga" as const },
                  NOT: { peran: { has: "admin" as const } },
                }),
          },
          data: { deleted_at: dihapusPada },
        });
        if (perubahan.count !== ids.length) {
          throw new KesalahanTargetPenggunaBerubah();
        }
        await tx.keanggotaanWarga.deleteMany({
          where: {
            pengguna_id: { in: ids },
            berakhir_pada: null,
            mulai_berlaku_pada: { gt: dihapusPada },
          },
        });
        await tx.keanggotaanWarga.updateMany({
          where: {
            pengguna_id: { in: ids },
            berakhir_pada: null,
            mulai_berlaku_pada: { lte: dihapusPada },
          },
          data: { berakhir_pada: dihapusPada },
        });
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: pengelolaAdminMaster ? "admin_master" : "admin",
          aksi: "hapus_pengguna_massal",
          pesan_commit: `Menghapus ${ids.length} pengguna`,
          tabel: "pengguna",
          entitas_id: ids.join(","),
        });
      });
      return NextResponse.json({ ok: true, diproses: ids.length });
    }

    const nextStatus = parsed.data.action === "blokir" ? "blokir_sementara" : "normal";
    const promotions: Array<{ id: string; pengguna_id: string; eksemplar_id: string | null }> = [];
    await prisma.$transaction(async (tx) => {
      const perubahan = await tx.pengguna.updateMany({
        where: {
          id: { in: ids },
          deleted_at: null,
          is_admin_master: false,
          ...(pengelolaAdminMaster
            ? {}
            : {
                peran: { has: "warga" as const },
                NOT: { peran: { has: "admin" as const } },
              }),
        },
        data: { status_blokir: nextStatus, ...(nextStatus === "normal" ? { blokir_hingga: null } : {}) },
      });
      if (perubahan.count !== ids.length) {
        throw new KesalahanTargetPenggunaBerubah();
      }
      if (nextStatus !== "normal") {
        const reservations = await tx.reservasi.findMany({
          where: { pengguna_id: { in: ids }, status: { in: ["menunggu", "siap_diambil"] } },
        });
        for (const bukuId of [...new Set(reservations.map((reservation) => reservation.buku_id))]) {
          await kunciBukuSirkulasi(tx, bukuId);
        }
        await tx.reservasi.updateMany({
          where: { pengguna_id: { in: ids }, status: { in: ["menunggu", "siap_diambil"] } },
          data: { status: "batal", alasan_batal: "Akun diblokir oleh Admin." },
        });
        for (const reservation of reservations) {
          if (reservation.status === "siap_diambil" && reservation.eksemplar_id) {
            const promoted = await promosikanAntreanFIFO(tx, reservation.buku_id, reservation.eksemplar_id);
            if (promoted) promotions.push(promoted);
          }
        }
      }
      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: pengelolaAdminMaster ? "admin_master" : "admin",
        aksi: parsed.data.action === "blokir" ? "blokir_pengguna_massal" : "buka_blokir_massal",
        pesan_commit: `${parsed.data.action === "blokir" ? "Memblokir" : "Membuka blokir"} ${ids.length} pengguna`,
        tabel: "pengguna",
        entitas_id: ids.join(","),
      });
    });
    for (const promoted of promotions) {
      if (promoted.eksemplar_id) {
        emitPromosiAntrean(promoted.pengguna_id, promoted.id, promoted.eksemplar_id);
      }
    }
    return NextResponse.json({ ok: true, diproses: ids.length });
  } catch (err) {
    if (err instanceof KesalahanTargetPenggunaBerubah) {
      return problemResponse(
        409,
        "TARGET_PENGGUNA_BERUBAH",
        "Izin Pengguna Berubah",
        "Peran akun berubah saat diproses. Muat ulang data lalu coba kembali."
      );
    }
    console.error("Bulk pengguna PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memproses aksi massal pengguna.");
  } finally {
    if (ukurResetMassal) {
      metric("admin.password.reset_bulk", 1, { outcome });
      metric("admin.password.reset_bulk.duration_ms", performance.now() - startedAt, {
        outcome,
      });
    }
  }
}
