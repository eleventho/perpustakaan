import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  daftarReservasi: vi.fn(),
  hitungReservasi: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    reservasi: {
      findMany: mocks.daftarReservasi,
      count: mocks.hitungReservasi,
    },
  },
}));

vi.mock("@/server/errors", () => ({
  problemResponse: vi.fn(
    (status: number, code: string, title: string, detail: string) =>
      new Response(JSON.stringify({ code, title, detail }), {
        status,
        headers: { "Content-Type": "application/json" },
      })
  ),
}));

vi.mock("@/lib/pengguna", () => ({
  keteranganWarga: vi.fn(() => "Siswa"),
}));

vi.mock("@vercel/functions", () => ({
  metric: vi.fn(),
}));

import { GET } from "../route";

describe("GET daftar reservasi Admin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.daftarReservasi.mockResolvedValue([]);
    mocks.hitungReservasi.mockResolvedValue(0);
  });

  it("memfilter antrean aktif dan riwayat yang sudah dipromosikan", async () => {
    const aktif = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/reservasi?kategori=antrean&status=aktif")
    );
    const dipromosikan = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/reservasi?kategori=antrean&status=dipromosikan")
    );

    expect(aktif.status).toBe(200);
    expect(mocks.daftarReservasi.mock.calls[0][0].where).toEqual({
      AND: [{ jenis: "antre", status: "menunggu" }],
    });
    expect(dipromosikan.status).toBe(200);
    expect(mocks.daftarReservasi.mock.calls[1][0].where).toEqual({
      AND: [{ jenis: "pengajuan", kode_antrean: { not: null } }],
    });
  });

  it("memisahkan pengajuan siap diambil dari antrean", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/reservasi?kategori=pengajuan&status=siap_diambil"
      )
    );

    expect(response.status).toBe(200);
    expect(mocks.daftarReservasi).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [{ jenis: "pengajuan" }, { status: "siap_diambil" }],
        },
      })
    );
  });

  it("menolak filter status antrean tanpa kategori antrean", async () => {
    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/reservasi?status=aktif")
    );

    expect(response.status).toBe(422);
    expect(mocks.daftarReservasi).not.toHaveBeenCalled();
  });
});
