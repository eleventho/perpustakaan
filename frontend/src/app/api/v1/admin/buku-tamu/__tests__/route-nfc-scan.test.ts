import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findMember: vi.fn(),
  queryRaw: vi.fn(),
  findVisit: vi.fn(),
  createVisit: vi.fn(),
  transaction: vi.fn(),
  catatAuditCommit: vi.fn(),
  emitRealtimeEvent: vi.fn(),
  metric: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: { $transaction: mocks.transaction },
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
  catatAuditCommit: mocks.catatAuditCommit,
}));

vi.mock("@/server/realtime", () => ({
  emitRealtimeEvent: mocks.emitRealtimeEvent,
}));

vi.mock("@/lib/pengguna", () => ({
  keteranganWarga: vi.fn(() => "Siswa"),
}));

vi.mock("@vercel/functions", () => ({
  metric: mocks.metric,
}));

import { POST } from "../route";

const token = "8f17a8b2-508d-40d8-9bd4-4c9b7f45a2b1";

describe("POST /api/v1/admin/buku-tamu dengan token NFC", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T06:00:00.000Z"));
    mocks.requireAdmin.mockResolvedValue({
      pengguna: { id: "admin-1", is_admin_master: false },
    });
    mocks.findMember.mockResolvedValue({
      id: "warga-1",
      nomor_induk: "1234567",
      nama_lengkap: "Warga Uji",
      jabatan: "siswa",
      kelas: "X",
      jurusan: "RPL",
      status_blokir: "tidak_diblokir",
    });
    mocks.queryRaw.mockResolvedValue([]);
    mocks.findVisit.mockResolvedValue(null);
    mocks.createVisit.mockResolvedValue({
      id: "kunjungan-1",
      metode: "kartu",
      waktu_kunjungan: new Date("2026-12-26T06:00:00.000Z"),
      sesi_kunjungan: "pagi",
    });
    mocks.transaction.mockImplementation(
      async (
        callback: (tx: {
          pengguna: { findFirst: typeof mocks.findMember };
          $queryRaw: typeof mocks.queryRaw;
          kunjunganTamu: {
            findFirst: typeof mocks.findVisit;
            create: typeof mocks.createVisit;
          };
        }) => Promise<unknown>
      ) =>
        callback({
          pengguna: { findFirst: mocks.findMember },
          $queryRaw: mocks.queryRaw,
          kunjunganTamu: {
            findFirst: mocks.findVisit,
            create: mocks.createVisit,
          },
        })
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("mencari warga dengan token NDEF dan mencatat kunjungan baru", async () => {
    const response = await POST(
      new NextRequest("https://bilik.test/api/v1/admin/buku-tamu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metode: "kartu", identifier: token }),
      })
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(mocks.findMember).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { nomor_induk: { equals: token, mode: "insensitive" } },
            { token_nfc: token },
          ],
          deleted_at: null,
          peran: { has: "warga" },
        },
      })
    );
    expect(mocks.createVisit).toHaveBeenCalledOnce();
    expect(body.data).toMatchObject({
      pengguna_id: "warga-1",
      nama_lengkap: "Warga Uji",
    });
  });
});
