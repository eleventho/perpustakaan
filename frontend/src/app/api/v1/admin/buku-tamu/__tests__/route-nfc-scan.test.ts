import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findMember: vi.fn(),
  queryRaw: vi.fn(),
  findBookBarcode: vi.fn(),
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
    mocks.findBookBarcode.mockResolvedValue(null);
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
          eksemplar: { findFirst: typeof mocks.findBookBarcode };
          kunjunganTamu: {
            findFirst: typeof mocks.findVisit;
            create: typeof mocks.createVisit;
          };
        }) => Promise<unknown>
      ) =>
        callback({
          pengguna: { findFirst: mocks.findMember },
          $queryRaw: mocks.queryRaw,
          eksemplar: { findFirst: mocks.findBookBarcode },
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

  it("tetap menerima token NDEF pada kartu lama", async () => {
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

  it("mencari UID NFC yang dinormalisasi dan mencatat kunjungan baru", async () => {
    const response = await POST(
      new NextRequest("https://bilik.test/api/v1/admin/buku-tamu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metode: "kartu",
          identifier: "04 A1 B2 C3",
        }),
      })
    );

    expect(response.status).toBe(201);
    expect(mocks.findMember).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { nomor_induk: { equals: "04 A1 B2 C3", mode: "insensitive" } },
            { uid_rfid: "04A1B2C3" },
            { token_nfc: "04 A1 B2 C3" },
          ],
          deleted_at: null,
          peran: { has: "warga" },
        },
      })
    );
  });

  it("menampilkan status tidak terdaftar untuk UID yang tidak dikenal", async () => {
    mocks.findMember.mockResolvedValueOnce(null);

    const response = await POST(
      new NextRequest("https://bilik.test/api/v1/admin/buku-tamu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metode: "kartu",
          identifier: "04A1B2C4",
        }),
      })
    );
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.detail).toBe("UID kartu NFC tidak terdaftar pada data warga.");
  });
});
