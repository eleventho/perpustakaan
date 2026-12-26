import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  cariDenda: vi.fn(),
  hitungDenda: vi.fn(),
  ringkasDenda: vi.fn(),
  hitungDendaBerjalan: vi.fn(),
  cariPinjaman: vi.fn(),
  hitungPinjaman: vi.fn(),
  kebijakan: vi.fn(),
  metric: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    denda: {
      findMany: mocks.cariDenda,
      count: mocks.hitungDenda,
      aggregate: mocks.ringkasDenda,
    },
    pinjaman: {
      findMany: mocks.cariPinjaman,
      count: mocks.hitungPinjaman,
    },
    kebijakanSistem: { findUnique: mocks.kebijakan },
  },
}));

vi.mock("@/server/errors", () => ({
  problemResponse: (status: number, code: string, title: string, detail: string) =>
    Response.json({ code, title, detail }, { status }),
}));

vi.mock("@/lib/pengguna", () => ({
  keteranganWarga: vi.fn(() => "Siswa"),
}));

vi.mock("@/server/denda-keterlambatan", () => ({
  hitungDendaBerjalan: mocks.hitungDendaBerjalan,
}));

vi.mock("@vercel/functions", () => ({
  metric: mocks.metric,
}));

import { GET } from "../route";

describe("GET /api/v1/admin/denda", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({
      pengguna: { id: "admin-1" },
    });
    mocks.cariDenda.mockResolvedValue([]);
    mocks.hitungDenda.mockResolvedValue(0);
    mocks.ringkasDenda.mockResolvedValue({ _sum: { nominal: 0 } });
    mocks.hitungDendaBerjalan.mockReturnValue(null);
    mocks.cariPinjaman.mockResolvedValue([]);
    mocks.hitungPinjaman.mockResolvedValue(0);
    mocks.kebijakan.mockResolvedValue({ denda_per_hari: 500 });
  });

  it("applies the selected status to history without filtering summary totals", async () => {
    mocks.ringkasDenda
      .mockResolvedValueOnce({ _sum: { nominal: 1200 } })
      .mockResolvedValueOnce({ _sum: { nominal: 2500 } });

    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/denda?denda_status=lunas"
      )
    );

    expect(response.status).toBe(200);
    expect(mocks.cariDenda).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: "lunas" }),
      })
    );
    expect(mocks.hitungDenda).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          pinjaman: expect.any(Object),
          status: "lunas",
        }),
      })
    );
    expect(mocks.ringkasDenda).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: "belum_lunas" }),
      })
    );
    expect(mocks.ringkasDenda).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { status: "lunas" },
      })
    );
    await expect(response.json()).resolves.toMatchObject({
      ringkasan: {
        total_belum_lunas: 1200,
        total_denda_diterima: 2500,
        total_denda: 3700,
      },
    });
  });

  it("rejects an unknown stored-fine status", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/denda?denda_status=berjalan"
      )
    );

    expect(response.status).toBe(400);
    expect(mocks.cariDenda).not.toHaveBeenCalled();
  });

  it("includes running fines in unpaid and overall summary totals", async () => {
    mocks.cariPinjaman
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { tanggal_jatuh_tempo: new Date("2026-01-01T00:00:00.000Z") },
      ]);
    mocks.ringkasDenda
      .mockResolvedValueOnce({ _sum: { nominal: 1200 } })
      .mockResolvedValueOnce({ _sum: { nominal: 2500 } });
    mocks.hitungDendaBerjalan.mockReturnValue({
      nominal: 500,
      jumlah_hari_terlambat: 1,
    });

    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/denda")
    );

    await expect(response.json()).resolves.toMatchObject({
      ringkasan: {
        total_belum_lunas: 1700,
        total_denda_diterima: 2500,
        total_denda: 4200,
      },
    });
  });
});
