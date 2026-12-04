import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { validatePasswordPolicy } from "@/server/password-policy";
import { catatAuditCommit } from "@/server/audit";
import { KodePeran } from "@prisma/client";

const createUserSchema = z.object({
  nomor_induk: z.string().trim().min(3),
  nama_lengkap: z.string().trim().min(2),
  kelas_atau_jabatan: z.string().trim().min(2),
  email: z.string().trim().email().nullable().optional(),
  password: z.string().min(8),
  peran: z.enum(["warga", "admin"]).default("warga"),
});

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

    const where = {
      deleted_at: null,
      ...(q
        ? {
            OR: [
              { nama_lengkap: { contains: q, mode: "insensitive" as const } },
              { nomor_induk: { contains: q, mode: "insensitive" as const } },
              { kelas_atau_jabatan: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(peran === "warga" || peran === "admin" || peran === "admin_master"
        ? { peran: { has: peran as KodePeran } }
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
          kelas_atau_jabatan: true,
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
        kelas_atau_jabatan: u.kelas_atau_jabatan,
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

    const { nomor_induk, nama_lengkap, kelas_atau_jabatan, email, password, peran } = parsed.data;

    if (peran === "admin" && !auth.pengguna.is_admin_master) {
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

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.pengguna.create({
        data: {
          nomor_induk,
          nama_lengkap,
          kelas_atau_jabatan,
          email: email || null,
          password_hash: passwordHash,
          wajib_ganti_password: true,
          peran: roles,
          is_admin_master: false,
        },
        select: {
          id: true,
          nomor_induk: true,
          nama_lengkap: true,
          email: true,
          kelas_atau_jabatan: true,
          peran: true,
          is_admin_master: true,
          status_blokir: true,
        },
      });

      await catatAuditCommit(tx, {
        pengguna_id: auth.pengguna.id,
        konteks_peran: auth.pengguna.is_admin_master ? "admin_master" : "admin",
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
