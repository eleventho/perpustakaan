import { NextRequest, NextResponse } from "next/server";
import sql from "@/server/db";

export async function GET(request: NextRequest) {
  const userId =
    request.headers.get("x-user-id") ||
    request.nextUrl.searchParams.get("pengguna_id");

  if (!userId) {
    return NextResponse.json({ data: [] }, { status: 200 });
  }

  try {
    const rows = await sql`
      SELECT id, pengguna_id, target_peran, judul, pesan, tautan, sudah_dibaca, created_at
      FROM notifikasi
      WHERE pengguna_id = ${userId}
      ORDER BY created_at DESC
    `;
    return NextResponse.json({ data: rows }, { status: 200 });
  } catch {
    // Jika DB tidak aktif atau pengguna mock tidak ada di tabel UUID DB, kembalikan kosong dengan aman
    return NextResponse.json({ data: [] }, { status: 200 });
  }
}

export async function PATCH(request: NextRequest) {
  const userId =
    request.headers.get("x-user-id") ||
    request.nextUrl.searchParams.get("pengguna_id");

  if (!userId) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  try {
    await sql`
      UPDATE notifikasi
      SET sudah_dibaca = true
      WHERE pengguna_id = ${userId} AND sudah_dibaca = false
    `;
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: true }, { status: 200 });
  }
}

export async function DELETE(request: NextRequest) {
  const userId =
    request.headers.get("x-user-id") ||
    request.nextUrl.searchParams.get("pengguna_id");

  if (!userId) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  try {
    await sql`
      DELETE FROM notifikasi
      WHERE pengguna_id = ${userId}
    `;
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: true }, { status: 200 });
  }
}
