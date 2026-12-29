import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {},
}));

import { GET } from "../route";

describe("GET /api/v1/admin/laporan/statistik", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
  });

  it("rejects impossible dates before querying report data", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/laporan/statistik?dari=2026-02-30&sampai=2026-03-01"
      )
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({
      code: "PERIODE_TIDAK_VALID",
    });
  });

  it("rejects a date range whose start is after its end", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/laporan/statistik?dari=2026-03-02&sampai=2026-03-01"
      )
    );

    expect(response.status).toBe(422);
  });
});
