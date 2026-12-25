import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { problemResponse } from "@/server/errors";

const createNoteSchema = z.object({
  judul: z.string().trim().min(1).max(120).default("Catatan Baru"),
  isi: z.string().default(""),
});

const updateNoteSchema = z.object({
  id: z.string().min(1),
  judul: z.string().trim().max(120).optional(),
  isi: z.string().optional(),
});

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const notes = await prisma.catatanAdmin.findMany({
      where: { pengguna_id: auth.pengguna.id },
      orderBy: { updated_at: "desc" },
    });

    return NextResponse.json({
      data: notes.map((n) => ({
        id: n.id,
        title: n.judul,
        content: n.isi,
        updatedAt: n.updated_at.toISOString(),
      })),
    });
  } catch (err) {
    console.error("CatatanAdmin GET error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat catatan admin.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createNoteSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Format catatan tidak valid.");
    }

    const created = await prisma.catatanAdmin.create({
      data: {
        pengguna_id: auth.pengguna.id,
        judul: parsed.data.judul,
        isi: parsed.data.isi,
      },
    });

    return NextResponse.json(
      {
        data: {
          id: created.id,
          title: created.judul,
          content: created.isi,
          updatedAt: created.updated_at.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("CatatanAdmin POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal membuat catatan.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const body = await request.json();
    const parsed = updateNoteSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Data pembaruan catatan tidak valid.");
    }

    const { id, judul, isi } = parsed.data;

    const existing = await prisma.catatanAdmin.findFirst({
      where: { id, pengguna_id: auth.pengguna.id },
    });
    if (!existing) {
      return problemResponse(404, "NOT_FOUND", "Catatan Tidak Ditemukan", "Catatan tidak ditemukan.");
    }

    const updated = await prisma.catatanAdmin.update({
      where: { id: existing.id },
      data: {
        ...(judul !== undefined ? { judul: judul || "Tanpa Judul" } : {}),
        ...(isi !== undefined ? { isi } : {}),
      },
    });

    return NextResponse.json({
      data: {
        id: updated.id,
        title: updated.judul,
        content: updated.isi,
        updatedAt: updated.updated_at.toISOString(),
      },
    });
  } catch (err) {
    console.error("CatatanAdmin PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menyimpan catatan.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return problemResponse(400, "MISSING_PARAM", "Parameter Kurang", "ID catatan wajib diisi.");
    }

    await prisma.catatanAdmin.deleteMany({
      where: { id, pengguna_id: auth.pengguna.id },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("CatatanAdmin DELETE error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menghapus catatan.");
  }
}
