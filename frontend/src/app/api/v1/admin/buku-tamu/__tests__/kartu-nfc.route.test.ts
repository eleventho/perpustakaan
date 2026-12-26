import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findMember: vi.fn(),
  updateMember: vi.fn(),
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

vi.mock("@/server/audit", () => ({
  catatAuditCommit: mocks.catatAuditCommit,
}));

vi.mock("@/server/realtime", () => ({
  emitRealtimeEvent: mocks.emitRealtimeEvent,
}));

vi.mock("@vercel/functions", () => ({
  metric: mocks.metric,
}));

import { POST } from "../kartu-nfc/route";

const token = "8f17a8b2-508d-40d8-9bd4-4c9b7f45a2b1";

function buatPermintaan(tokenNfc = token) {
  return new NextRequest(
    "https://bilik.test/api/v1/admin/buku-tamu/kartu-nfc",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pengguna_id: "warga-1", token_nfc: tokenNfc }),
    }
  );
}

describe("POST /api/v1/admin/buku-tamu/kartu-nfc", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({
      pengguna: { id: "admin-1", is_admin_master: false },
    });
    mocks.findMember.mockResolvedValue({
      id: "warga-1",
      nama_lengkap: "Warga Uji",
      nomor_induk: "1234567",
      token_nfc: null,
    });
    mocks.updateMember.mockResolvedValue({});
    mocks.transaction.mockImplementation(
      async (
        callback: (tx: {
          pengguna: {
            findFirst: typeof mocks.findMember;
            update: typeof mocks.updateMember;
          };
        }) => Promise<unknown>
      ) =>
        callback({
          pengguna: {
            findFirst: mocks.findMember,
            update: mocks.updateMember,
          },
        })
    );
  });

  it("menautkan token ke warga tanpa mengembalikan token", async () => {
    const response = await POST(buatPermintaan());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.findMember).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "warga-1",
          deleted_at: null,
          peran: { has: "warga" },
        },
      })
    );
    expect(mocks.updateMember).toHaveBeenCalledWith({
      where: { id: "warga-1" },
      data: { token_nfc: token },
    });
    expect(body.data).toEqual({
      id: "warga-1",
      nama_lengkap: "Warga Uji",
      nomor_induk: "1234567",
      kartu_diganti: false,
    });
    expect(JSON.stringify(body)).not.toContain(token);
    expect(mocks.catatAuditCommit).toHaveBeenCalledOnce();
    expect(mocks.emitRealtimeEvent).toHaveBeenCalledOnce();
  });

  it("mengembalikan konflik jika token sudah dipakai", async () => {
    mocks.updateMember.mockRejectedValue({ code: "P2002" });

    const response = await POST(buatPermintaan());
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.code).toBe("NFC_TOKEN_ALREADY_ASSIGNED");
  });
});
