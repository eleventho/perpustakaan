import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET() {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return NextResponse.json({ data: [], unread_count: 0 });
    }

    const items = await prisma.notifikasi.findMany({
      where: { pengguna_id: sesi.pengguna.id },
      orderBy: { created_at: "desc" },
      take: 40,
    });

    return NextResponse.json({
      data: items.map((n) => ({
        id: n.id,
        judul: n.judul,
        pesan: n.pesan,
        tautan: n.tautan || "/profil?tab=peminjaman",
        sudahDibaca: n.sudah_dibaca,
        targetPeran: n.target_peran,
        createdAt: n.created_at.toISOString(),
      })),
      unread_count: items.filter((n) => !n.sudah_dibaca).length,
    });
  } catch (err) {
    console.error("Notifikasi GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat notifikasi.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const body = await request.json().catch(() => ({}));
    if (body?.mark_all) {
      await prisma.notifikasi.updateMany({
        where: { pengguna_id: sesi.pengguna.id, sudah_dibaca: false },
        data: { sudah_dibaca: true },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Notifikasi PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui notifikasi.");
  }
}

export async function DELETE() {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    await prisma.notifikasi.deleteMany({
      where: { pengguna_id: sesi.pengguna.id },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Notifikasi DELETE error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menghapus notifikasi.");
  }
}
