import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findUnique: vi.fn(),
  getDetail: vi.fn(),
  punyaAksesSesi: vi.fn(),
  pindaiEksemplar: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    opnameSesi: {
      findUnique: mocks.findUnique,
    },
  },
}));

vi.mock("@/server/opname/repository", () => ({
  getOpnameSesiDetail: mocks.getDetail,
}));

vi.mock("@/server/akses-sesi", () => ({
  punyaAksesSesi: mocks.punyaAksesSesi,
}));

vi.mock("@/server/opname/service", () => ({
  pindaiEksemplarOpname: mocks.pindaiEksemplar,
}));

vi.mock("@/server/errors", () => ({
  isTransactionConflict: vi.fn(() => false),
  problemResponse: vi.fn(
    (status: number, code: string, title: string, detail: string) =>
      new Response(JSON.stringify({ code, title, detail }), {
        status,
        headers: { "Content-Type": "application/json" },
      })
  ),
}));

vi.mock("@vercel/functions", () => ({
  metric: vi.fn(),
}));

import { GET } from "../route";
import { POST as pindai } from "../pindai/route";

describe("akses endpoint Stock Opname", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.findUnique.mockResolvedValue({
      status: "berlangsung",
      kode_akses_hash: null,
    });
    mocks.getDetail.mockResolvedValue({ id: "sesi-1" });
    mocks.punyaAksesSesi.mockReturnValue(false);
    mocks.pindaiEksemplar.mockResolvedValue({
      ok: true,
      data: { id: "hasil-scan-1" },
    });
  });

  it("allows authenticated admins to read historical sessions without a code hash", async () => {
    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/opname/sesi-1"),
      { params: Promise.resolve({ id: "sesi-1" }) }
    );

    expect(response.status).toBe(200);
    expect(mocks.punyaAksesSesi).not.toHaveBeenCalled();
  });

  it("still requires a session cookie when an active session has a code hash", async () => {
    mocks.findUnique.mockResolvedValue({
      status: "berlangsung",
      kode_akses_hash: "$2a$10$hashed",
    });

    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/opname/sesi-1"),
      { params: Promise.resolve({ id: "sesi-1" }) }
    );

    expect(response.status).toBe(403);
    expect(mocks.punyaAksesSesi).toHaveBeenCalledOnce();
  });

  it("allows authenticated admins to scan historical sessions without a code hash", async () => {
    const response = await pindai(
      new NextRequest("https://bilik.test/api/v1/admin/opname/sesi-1/pindai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode_barcode: "BK-1002",
          kondisi: "tersedia",
        }),
      }),
      { params: Promise.resolve({ id: "sesi-1" }) }
    );

    expect(response.status).toBe(200);
    expect(mocks.punyaAksesSesi).not.toHaveBeenCalled();
    expect(mocks.pindaiEksemplar).toHaveBeenCalledOnce();
  });

  it("rejects scans on protected sessions when the session cookie is missing", async () => {
    mocks.findUnique.mockResolvedValue({
      kode_akses_hash: "$2a$10$hashed",
    });

    const response = await pindai(
      new NextRequest("https://bilik.test/api/v1/admin/opname/sesi-1/pindai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode_barcode: "BK-1002",
          kondisi: "tersedia",
        }),
      }),
      { params: Promise.resolve({ id: "sesi-1" }) }
    );

    expect(response.status).toBe(403);
    expect(mocks.punyaAksesSesi).toHaveBeenCalledOnce();
    expect(mocks.pindaiEksemplar).not.toHaveBeenCalled();
  });
});
