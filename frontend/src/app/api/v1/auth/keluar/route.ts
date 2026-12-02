import { NextResponse } from "next/server";
import { hapusSesiAktif } from "@/server/auth";

export async function POST() {
  try {
    await hapusSesiAktif();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Logout error:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
