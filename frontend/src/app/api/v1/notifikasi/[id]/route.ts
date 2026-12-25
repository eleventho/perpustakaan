import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const { id } = await context.params;
    await prisma.notifikasi.updateMany({
      where: { id, pengguna_id: sesi.pengguna.id },
      data: { sudah_dibaca: true },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Notifikasi [id] PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menandai notifikasi.");
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const { id } = await context.params;
    await prisma.notifikasi.deleteMany({
      where: { id, pengguna_id: sesi.pengguna.id },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Notifikasi [id] DELETE error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menghapus notifikasi.");
  }
}
