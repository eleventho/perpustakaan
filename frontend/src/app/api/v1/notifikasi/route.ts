import { NextRequest, NextResponse } from "next/server";
import { KodePeran } from "@prisma/client";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { createRequestProfiler } from "@/server/perf";

function resolveTargetPeranFilter(
  konteksParam: string | null,
  pengguna: { peran: KodePeran[]; is_admin_master: boolean }
): { filter: KodePeran | { in: KodePeran[] } } | { error: NextResponse } {
  const konteks = (konteksParam ?? "warga") as KodePeran;
  if (konteks !== "warga" && konteks !== "admin" && konteks !== "admin_master") {
    return {
      error: problemResponse(400, "BAD_REQUEST", "Konteks Tidak Valid", "Parameter konteks harus berupa warga, admin, atau admin_master."),
    };
  }

  const isAdminMaster = pengguna.is_admin_master || pengguna.peran.includes("admin_master");
  const isAdmin = isAdminMaster || pengguna.peran.includes("admin");

  if (konteks === "admin") {
    if (!isAdmin) {
      return {
        error: problemResponse(403, "FORBIDDEN", "Akses Ditolak", "Notifikasi admin hanya untuk akun Admin."),
      };
    }
    return {
      filter: isAdminMaster ? { in: ["admin", "admin_master"] } : "admin",
    };
  }

  if (konteks === "admin_master") {
    if (!isAdminMaster) {
      return {
        error: problemResponse(403, "FORBIDDEN", "Akses Ditolak", "Notifikasi sistem hanya untuk Super Admin."),
      };
    }
    return { filter: "admin_master" };
  }

  return { filter: "warga" };
}

export async function GET(request: NextRequest) {
  const perf = createRequestProfiler("GET", "/api/v1/notifikasi");
  try {
    const sesi = await ambilSesiAktif();
    perf.markAuthDone();
    if (!sesi) {
      return perf.json({ data: [], unread_count: 0 }, 200, 0);
    }

    const resolved = resolveTargetPeranFilter(request.nextUrl.searchParams.get("konteks"), sesi.pengguna);
    if ("error" in resolved) return resolved.error;

    const items = await perf.trackQuery("notifikasi.findMany", () =>
      prisma.notifikasi.findMany({
        where: {
          pengguna_id: sesi.pengguna.id,
          target_peran: resolved.filter,
        },
        select: {
          id: true,
          judul: true,
          pesan: true,
          tautan: true,
          sudah_dibaca: true,
          target_peran: true,
          created_at: true,
        },
        orderBy: { created_at: "desc" },
        take: 40,
      })
    );

    const data = items.map((n) => ({
      id: n.id,
      judul: n.judul,
      pesan: n.pesan,
      tautan: n.tautan || (n.target_peran === "warga" ? "/profil?tab=peminjaman" : "/admin"),
      sudahDibaca: n.sudah_dibaca,
      targetPeran: n.target_peran,
      createdAt: n.created_at.toISOString(),
    }));

    return perf.json(
      {
        data,
        unread_count: items.filter((n) => !n.sudah_dibaca).length,
      },
      200,
      data.length
    );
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
    const konteksParam = request.nextUrl.searchParams.get("konteks") ?? (typeof body?.konteks === "string" ? body.konteks : null);
    const resolved = resolveTargetPeranFilter(konteksParam, sesi.pengguna);
    if ("error" in resolved) return resolved.error;

    if (body?.mark_all) {
      await prisma.notifikasi.updateMany({
        where: {
          pengguna_id: sesi.pengguna.id,
          target_peran: resolved.filter,
          sudah_dibaca: false,
        },
        data: { sudah_dibaca: true },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Notifikasi PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui notifikasi.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const resolved = resolveTargetPeranFilter(request.nextUrl.searchParams.get("konteks"), sesi.pengguna);
    if ("error" in resolved) return resolved.error;

    await prisma.notifikasi.deleteMany({
      where: {
        pengguna_id: sesi.pengguna.id,
        target_peran: resolved.filter,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Notifikasi DELETE error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menghapus notifikasi.");
  }
}
