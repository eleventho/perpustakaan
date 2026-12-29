import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  cariBuku: vi.fn(),
  ambilSesiAktif: vi.fn(),
  cariFavorit: vi.fn(),
  problemResponse: vi.fn(
    (status: number, code: string, title: string, detail: string) =>
      new Response(JSON.stringify({ code, title, detail }), {
        status,
        headers: { "Content-Type": "application/json" },
      })
  ),
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    buku: { findUnique: mocks.cariBuku },
    favorit: { findUnique: mocks.cariFavorit },
  },
}));
vi.mock("@/server/auth", () => ({
  ambilSesiAktif: mocks.ambilSesiAktif,
}));
vi.mock("@/server/errors", () => ({
  problemResponse: mocks.problemResponse,
}));
vi.mock("@/lib/pengguna", () => ({
  keteranganWarga: vi.fn(() => "Siswa"),
}));

import { GET } from "../route";

const buku = {
  id: "02c2caab-6ec6-4938-8c75-772afd0490d9",
  slug: "laskar-pelangi",
  judul: "Laskar Pelangi",
  penulis: "Andrea Hirata",
  penerbit: "Bentang",
  tahun_terbit: 2005,
  isbn: "9789793062792",
  nomor_panggil: null,
  sinopsis: "Sinopsis",
  kategori_id: "kategori-1",
  kategori: { nama: "Novel", slug: "novel" },
  eksemplar: [],
  ulasan: [],
  reservasi: [],
};

describe("GET detail buku", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ambilSesiAktif.mockResolvedValue(null);
    mocks.cariBuku.mockResolvedValue(buku);
  });

  it("mencari dengan slug dan mengembalikan slug kanonis", async () => {
    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/buku/laskar-pelangi"),
      { params: Promise.resolve({ slug: "laskar-pelangi" }) }
    );

    expect(mocks.cariBuku).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: "laskar-pelangi" } })
    );
    expect((await response.json()).data.slug).toBe("laskar-pelangi");
    expect(mocks.cariBuku).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          ulasan: {
            where: { disembunyikan: false, dihapus_pada: null },
            include: expect.any(Object),
            orderBy: { created_at: "desc" },
          },
        }),
      })
    );
  });

  it("mengembalikan jumlah dan rata-rata rating dari ulasan yang tayang", async () => {
    mocks.cariBuku.mockResolvedValue({
      ...buku,
      ulasan: [
        { id: "ulasan-1", rating: 4, pengguna: { nama_lengkap: "Alya" }, created_at: new Date("2026-01-01") },
        { id: "ulasan-2", rating: 2, pengguna: { nama_lengkap: "Bima" }, created_at: new Date("2026-01-02") },
      ],
    });

    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/buku/laskar-pelangi"),
      { params: Promise.resolve({ slug: "laskar-pelangi" }) }
    );
    const body = await response.json();

    expect(body.data.jumlah_ulasan).toBe(2);
    expect(body.data.rating_rata).toBe(3);
  });

  it("tetap menerima UUID lama untuk kompatibilitas tautan yang sudah ada", async () => {
    const response = await GET(
      new NextRequest(`https://bilik.test/api/v1/buku/${buku.id}`),
      { params: Promise.resolve({ slug: buku.id }) }
    );

    expect(mocks.cariBuku).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: buku.id } })
    );
    expect((await response.json()).data.slug).toBe(buku.slug);
  });
});
