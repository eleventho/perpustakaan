import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  cariKunjungan: vi.fn(),
  hitungKunjungan: vi.fn(),
  kelompokkanPengunjung: vi.fn(),
  kelompokkanPesertaLiterasi: vi.fn(),
  kelompokkanRoster: vi.fn(),
  metric: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    kunjunganTamu: {
      findMany: mocks.cariKunjungan,
      count: mocks.hitungKunjungan,
      groupBy: mocks.kelompokkanPengunjung,
    },
    pesertaLiterasi: { groupBy: mocks.kelompokkanPesertaLiterasi },
    keanggotaanWarga: { groupBy: mocks.kelompokkanRoster },
  },
}));

vi.mock("@/server/errors", () => ({
  isTransactionConflict: vi.fn(() => false),
  problemResponse: (status: number, code: string, title: string, detail: string) =>
    Response.json({ code, title, detail }, { status }),
}));

vi.mock("@/server/perf", () => ({
  createRequestProfiler: () => ({
    markAuthDone: vi.fn(),
    trackQuery: (_label: string, query: () => unknown) => query(),
    json: (body: unknown, status = 200) => Response.json(body, { status }),
  }),
}));

vi.mock("@/server/audit", () => ({
  catatAuditCommit: vi.fn(),
}));

vi.mock("@/server/realtime", () => ({
  emitRealtimeEvent: vi.fn(),
}));

vi.mock("@/lib/pengguna", () => ({
  keteranganWarga: vi.fn(() => "Siswa"),
}));

vi.mock("@vercel/functions", () => ({
  metric: mocks.metric,
}));

import { GET } from "../route";

describe("GET /api/v1/admin/buku-tamu ringkasan harian", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T17:00:00.000Z"));

    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.cariKunjungan.mockResolvedValue([]);
    mocks.hitungKunjungan.mockResolvedValue(0);
    mocks.kelompokkanPengunjung.mockResolvedValue([]);
    mocks.kelompokkanPesertaLiterasi.mockResolvedValue([
      { pengguna_id: "warga-1" },
      { pengguna_id: "warga-2" },
    ]);
    mocks.kelompokkanRoster.mockResolvedValue([
      { pengguna_id: "warga-1" },
      { pengguna_id: "warga-2" },
      { pengguna_id: "warga-3" },
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts unique literacy attendees and the roster for the current WIB date", async () => {
    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/buku-tamu")
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.kelompokkanPesertaLiterasi).toHaveBeenCalledWith({
      by: ["pengguna_id"],
      where: {
        status: "hadir",
        waktu_input: {
          gte: new Date("2026-12-25T17:00:00.000Z"),
          lt: new Date("2026-12-26T17:00:00.000Z"),
        },
        sesi: { is: { deleted_at: null } },
      },
    });
    expect(mocks.kelompokkanRoster).toHaveBeenCalledWith({
      by: ["pengguna_id"],
      where: {
        mulai_berlaku_pada: { lt: new Date("2026-12-26T17:00:00.000Z") },
        OR: [
          { berakhir_pada: null },
          { berakhir_pada: { gte: new Date("2026-12-25T17:00:00.000Z") } },
        ],
      },
    });
    expect(body.summary).toMatchObject({
      warga_ikut_literasi_hari_ini: 2,
      total_warga_hari_ini: 3,
    });
  });

  it("reports zero literacy attendees when no input was recorded today", async () => {
    mocks.kelompokkanPesertaLiterasi.mockResolvedValue([]);

    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/buku-tamu")
    );
    const body = await response.json();

    expect(body.summary.warga_ikut_literasi_hari_ini).toBe(0);
  });

  it("filters the visit history by session and excludes cancelled records", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/buku-tamu?sesi_kunjungan=pagi"
      )
    );

    expect(response.status).toBe(200);
    expect(mocks.cariKunjungan).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          dibatalkan_pada: null,
          sesi_kunjungan: "pagi",
        },
      })
    );
    expect(mocks.hitungKunjungan).toHaveBeenNthCalledWith(1, {
      where: {
        dibatalkan_pada: null,
        sesi_kunjungan: "pagi",
      },
    });
  });

  it("rejects an unknown session filter", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/buku-tamu?sesi_kunjungan=malam"
      )
    );

    expect(response.status).toBe(400);
    expect(mocks.cariKunjungan).not.toHaveBeenCalled();
  });
});
