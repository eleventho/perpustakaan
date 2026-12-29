import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    laporanUlasan: {
      findMany: mocks.findMany,
      count: mocks.count,
    },
  },
}));

import { GET } from "../route";

describe("GET /api/v1/admin/laporan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.findMany.mockResolvedValue([]);
  });

  it("applies search, status, Jakarta date bounds, and pagination", async () => {
    mocks.count.mockResolvedValueOnce(12).mockResolvedValueOnce(4);
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/laporan?page=3&limit=10&q=Buku&status=selesai&dari=2026-03-01&sampai=2026-03-01"
      )
    );

    expect(response.status).toBe(200);
    const query = mocks.findMany.mock.calls[0][0];
    expect(query).toMatchObject({
      where: {
        status: "selesai",
        created_at: {
          gte: new Date("2026-02-28T17:00:00.000Z"),
          lt: new Date("2026-03-01T17:00:00.000Z"),
        },
        OR: expect.arrayContaining([
          { id: { contains: "Buku", mode: "insensitive" } },
          { deskripsi: { contains: "Buku", mode: "insensitive" } },
        ]),
      },
      skip: 20,
      take: 10,
    });

    await expect(response.json()).resolves.toMatchObject({
      pending_count: 4,
      data: [],
      pagination: { page: 3, limit: 10, total: 12, total_pages: 2 },
    });
    expect(mocks.count).toHaveBeenNthCalledWith(2, {
      where: { status: "menunggu" },
    });
  });

  it("rejects an invalid date range before querying reports", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/laporan?dari=2026-02-30&sampai=2026-03-01"
      )
    );

    expect(response.status).toBe(422);
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.count).not.toHaveBeenCalled();
  });

  it("matches a displayed report code by its date and ID prefix", async () => {
    mocks.count.mockResolvedValue(0);
    await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/laporan?q=%23RPT-20260301-ab12"
      )
    );

    const query = mocks.findMany.mock.calls[0][0];
    expect(query.where.OR).toContainEqual({
      AND: [
        { id: { startsWith: "ab12", mode: "insensitive" } },
        {
          created_at: {
            gte: new Date("2026-02-28T17:00:00.000Z"),
            lt: new Date("2026-03-01T17:00:00.000Z"),
          },
        },
      ],
    });
  });
});
