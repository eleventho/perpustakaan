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
    ulasan: {
      findMany: mocks.findMany,
      count: mocks.count,
    },
  },
}));

vi.mock("@/server/audit", () => ({
  catatAuditCommit: vi.fn(),
}));

vi.mock("@/server/realtime", () => ({
  emitRealtimeEvent: vi.fn(),
}));

vi.mock("@/server/catalog", () => ({
  invalidateCatalogCache: vi.fn(),
}));

import { GET } from "../route";

describe("GET /api/v1/admin/ulasan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);
  });

  it("applies Jakarta date bounds and the requested rating order", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/ulasan?dari=2026-03-01&sampai=2026-03-02&urutan=rating_tertinggi"
      )
    );

    expect(response.status).toBe(200);
    expect(mocks.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        created_at: {
          gte: new Date("2026-02-28T17:00:00.000Z"),
          lt: new Date("2026-03-02T17:00:00.000Z"),
        },
      },
      orderBy: [
        { rating: "desc" },
        { created_at: "desc" },
        { id: "desc" },
      ],
    });
  });

  it("filters the review list by a warga account", async () => {
    const penggunaId = "02c2caab-6ec6-4938-8c75-772afd0490d9";
    const response = await GET(
      new NextRequest(`https://bilik.test/api/v1/admin/ulasan?pengguna_id=${penggunaId}`)
    );

    expect(response.status).toBe(200);
    expect(mocks.findMany.mock.calls[0][0].where).toMatchObject({
      pengguna_id: penggunaId,
    });
  });

  it("rejects an invalid warga ID before querying reviews", async () => {
    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/ulasan?pengguna_id=invalid")
    );

    expect(response.status).toBe(422);
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.count).not.toHaveBeenCalled();
  });

  it("rejects an invalid date range before querying reviews", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/ulasan?dari=2026-02-30&sampai=2026-03-01"
      )
    );

    expect(response.status).toBe(422);
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.count).not.toHaveBeenCalled();
  });
});
