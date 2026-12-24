import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";

export async function GET(request: NextRequest) {
  const mulai = performance.now();
  let hasil = "gagal";
  try {
    const sesiAktif = await ambilSesiAktif();
    if (!sesiAktif || !sesiAktif.pengguna.peran.includes("warga")) {
      hasil = "tidak_berwenang";
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk untuk melihat Pekan Literasi.");
    }

    const pageValue = Number(request.nextUrl.searchParams.get("page") || "1");
    const limitValue = Number(request.nextUrl.searchParams.get("limit") || "20");
    const page =
      Number.isSafeInteger(pageValue) && pageValue > 0 ? Math.min(pageValue, 10000) : 1;
    const limit =
      Number.isSafeInteger(limitValue) && limitValue > 0
        ? Math.min(limitValue, 100)
        : 20;
    const where = {
      pengguna_id: sesiAktif.pengguna.id,
      sesi: { deleted_at: null },
    };
    const [peserta, total] = await Promise.all([
      prisma.pesertaLiterasi.findMany({
        where,
        select: {
          id: true,
          status: true,
          buku_id: true,
          judul_buku: true,
          penulis_buku: true,
          halaman_dari: true,
          halaman_sampai: true,
          metode: true,
          waktu_input: true,
          buku: {
            select: {
              cover_url: true,
              kategori: { select: { slug: true } },
            },
          },
          sesi: {
            select: {
              slug: true,
              judul: true,
              status: true,
              created_at: true,
              selesai_pada: true,
            },
          },
        },
        orderBy: [{ sesi: { created_at: "desc" } }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.pesertaLiterasi.count({ where }),
    ]);

    const judulBelumDitemukan = Array.from(
      new Set(
        peserta
          .filter((baris) => !baris.buku_id && baris.judul_buku)
          .map((baris) => baris.judul_buku as string)
      )
    );
    const bukuJudulCocok = judulBelumDitemukan.length
      ? await prisma.buku.findMany({
          where: {
            OR: judulBelumDitemukan.map((judul) => ({
              judul: { contains: judul, mode: "insensitive" as const },
            })),
          },
          select: {
            judul: true,
            cover_url: true,
            kategori: { select: { slug: true } },
          },
        })
      : [];
    const bukuCocokMap = new Map(
      bukuJudulCocok.map((buku) => [buku.judul.toLocaleLowerCase("id-ID"), buku])
    );

    hasil = "berhasil";
    return NextResponse.json({
      data: peserta.map((baris) => {
        const bukuJudul = baris.judul_buku
          ? bukuCocokMap.get(baris.judul_buku.toLocaleLowerCase("id-ID"))
          : null;
        const bukuAda = Boolean(baris.buku || bukuJudul);
        return {
          id: baris.id,
          status: baris.status,
          buku_id: baris.buku_id,
          judul_buku: baris.judul_buku,
          penulis_buku: baris.penulis_buku,
          halaman_dari: baris.halaman_dari,
          halaman_sampai: baris.halaman_sampai,
          metode: baris.metode,
          waktu_input: baris.waktu_input?.toISOString() ?? null,
          buku_ada: bukuAda,
          cover_url: baris.buku?.cover_url ?? bukuJudul?.cover_url ?? null,
          kategori_slug: baris.buku?.kategori.slug ?? bukuJudul?.kategori.slug ?? null,
          sesi: {
            slug: baris.sesi.slug,
            judul: baris.sesi.judul,
            status: baris.sesi.status,
            created_at: baris.sesi.created_at.toISOString(),
            selesai_pada: baris.sesi.selesai_pada?.toISOString() ?? null,
          },
          dapat_input:
            baris.sesi.status === "aktif" &&
            sesiAktif.pengguna.jabatan !== "siswa",
        };
      }),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (error) {
    console.error("Profil Pekan Literasi GET error:", error);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memuat sesi Pekan Literasi.");
  } finally {
    metric("literasi.profil.dibaca", 1, { outcome: hasil });
    metric("literasi.profil.dibaca.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}
