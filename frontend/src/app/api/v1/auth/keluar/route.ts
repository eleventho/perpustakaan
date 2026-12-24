import { NextResponse } from "next/server";
import { ambilSesiAktif, hapusSesiAktif } from "@/server/auth";
import { alamatEndpointPushValid } from "@/server/notifikasi-perangkat";
import { prisma } from "@/server/prisma";

export async function POST(request: Request) {
  try {
    const sesi = await ambilSesiAktif();
    const body = await request.json().catch(() => null);
    const alamat = body?.alamat_endpoint;
    if (
      sesi &&
      typeof alamat === "string" &&
      alamatEndpointPushValid(alamat)
    ) {
      try {
        await prisma.notifikasiPerangkat.deleteMany({
          where: {
            pengguna_id: sesi.pengguna.id,
            alamat_endpoint: alamat,
          },
        });
      } catch (error) {
        console.error(
          "Langganan push gagal dilepas saat keluar.",
          error instanceof Error ? error.name : "Kesalahan tidak dikenal"
        );
      }
    }
    await hapusSesiAktif();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(
      "Logout gagal.",
      err instanceof Error ? err.name : "Kesalahan tidak dikenal"
    );
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
