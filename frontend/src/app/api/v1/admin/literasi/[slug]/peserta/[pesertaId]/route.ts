import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

type RouteContext = { params: Promise<{ slug: string; pesertaId: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      hasil = "tidak_berwenang";
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }
    const { slug, pesertaId } = await context.params;
    const peserta = await prisma.pesertaLiterasi.findFirst({
      where: { id: pesertaId, sesi: { slug, deleted_at: null } },
      select: {
        id: true,
        status: true,
        pengguna: { select: { nama_lengkap: true, nomor_induk: true } },
        riwayat: {
          select: {
            id: true,
            aksi: true,
            metode: true,
            data_sebelum: true,
            data_sesudah: true,
            created_at: true,
            pengubah: { select: { nama_lengkap: true } },
          },
          orderBy: [{ created_at: "desc" }, { id: "desc" }],
          take: 100,
        },
      },
    });
    if (!peserta) {
      hasil = "tidak_ditemukan";
      return problemResponse(404, "NOT_FOUND", "Peserta Tidak Ditemukan", "Peserta tidak termasuk dalam sesi ini.");
    }
    hasil = "berhasil";
    return NextResponse.json({
      data: {
        id: peserta.id,
        status: peserta.status,
        pengguna: peserta.pengguna,
        riwayat: peserta.riwayat.map((baris) => ({
          ...baris,
          created_at: baris.created_at.toISOString(),
        })),
      },
    });
  } catch (error) {
    console.error("Admin peserta Pekan Literasi GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat jejak perubahan.");
  } finally {
    metric("literasi.audit.dibaca", 1, { outcome: hasil });
    metric("literasi.audit.dibaca.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
