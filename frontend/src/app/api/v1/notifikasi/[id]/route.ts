import { NextRequest, NextResponse } from "next/server";
import sql from "@/server/db";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const userId = request.headers.get("x-user-id");

  try {
    if (userId) {
      await sql`
        UPDATE notifikasi
        SET sudah_dibaca = true
        WHERE id = ${id} AND pengguna_id = ${userId}
      `;
    } else {
      await sql`
        UPDATE notifikasi
        SET sudah_dibaca = true
        WHERE id = ${id}
      `;
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: true }, { status: 200 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const userId = request.headers.get("x-user-id");

  try {
    if (userId) {
      await sql`
        DELETE FROM notifikasi
        WHERE id = ${id} AND pengguna_id = ${userId}
      `;
    } else {
      await sql`
        DELETE FROM notifikasi
        WHERE id = ${id}
      `;
    }
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: true }, { status: 200 });
  }
}
