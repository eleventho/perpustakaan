import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  cariPengguna: vi.fn(),
  transaksi: vi.fn(),
  hashPassword: vi.fn(),
  validatePasswordPolicy: vi.fn(),
  catatAuditCommit: vi.fn(),
  hapusSesiAktif: vi.fn(),
}));

vi.mock("bcryptjs", () => ({
  default: { hash: mocks.hashPassword },
}));
vi.mock("@vercel/functions", () => ({ metric: vi.fn() }));
vi.mock("@/server/auth", () => ({
  adalahAdminMaster: (pengguna: { is_admin_master: boolean; peran: string[] }) =>
    pengguna.is_admin_master || pengguna.peran.includes("admin_master"),
  requireAdmin: mocks.requireAdmin,
  hapusSesiAktif: mocks.hapusSesiAktif,
}));
vi.mock("@/server/prisma", () => ({
  prisma: {
    pengguna: { findUnique: mocks.cariPengguna },
    $transaction: mocks.transaksi,
  },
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
vi.mock("@/server/password-policy", () => ({
  validatePasswordPolicy: mocks.validatePasswordPolicy,
}));
vi.mock("@/server/audit", () => ({
  catatAuditCommit: mocks.catatAuditCommit,
}));
vi.mock("@/server/fifo", () => ({
  kunciBukuSirkulasi: vi.fn(),
  promosikanAntreanFIFO: vi.fn(),
}));
vi.mock("@/server/realtime", () => ({
  emitPromosiAntrean: vi.fn(),
  emitRealtimeEvent: vi.fn(),
}));

import { PATCH } from "../route";

const transaksi = {
  pengguna: { update: vi.fn(), updateMany: vi.fn() },
  sesi: { deleteMany: vi.fn() },
};

function buatPermintaan() {
  return new NextRequest("https://bilik.test/api/v1/admin/pengguna/warga-1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "reset_password",
      password_baru: "Baru@1234A",
    }),
  });
}

describe("PATCH /api/v1/admin/pengguna/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({
      pengguna: {
        id: "admin-1",
        is_admin_master: true,
        peran: ["warga", "admin", "admin_master"],
      },
    });
    mocks.cariPengguna.mockResolvedValue({
      id: "warga-1",
      deleted_at: null,
      is_admin_master: false,
      peran: ["warga"],
      status_blokir: "normal",
      nomor_induk: "1234567",
    });
    mocks.transaksi.mockImplementation(async (callback) => callback(transaksi));
    mocks.hashPassword.mockResolvedValue("hash-baru");
    mocks.validatePasswordPolicy.mockReturnValue({ valid: true });
    mocks.catatAuditCommit.mockResolvedValue(undefined);
    transaksi.pengguna.updateMany.mockResolvedValue({ count: 1 });
  });

  it("revokes every session for the account in the password reset transaction", async () => {
    const response = await PATCH(buatPermintaan(), {
      params: Promise.resolve({ id: "warga-1" }),
    });

    expect(response.status).toBe(200);
    expect(transaksi.pengguna.updateMany).toHaveBeenCalled();
    expect(transaksi.sesi.deleteMany).toHaveBeenCalledWith({
      where: { pengguna_id: "warga-1" },
    });
  });

  it("prevents a regular admin from resetting another admin account", async () => {
    mocks.requireAdmin.mockResolvedValue({
      pengguna: { id: "admin-1", is_admin_master: false, peran: ["warga", "admin"] },
    });
    mocks.cariPengguna.mockResolvedValue({
      id: "warga-1",
      deleted_at: null,
      is_admin_master: false,
      peran: ["warga", "admin"],
      status_blokir: "normal",
      nomor_induk: "1234567",
    });

    const response = await PATCH(buatPermintaan(), {
      params: Promise.resolve({ id: "warga-1" }),
    });

    expect(response.status).toBe(403);
    expect(transaksi.pengguna.updateMany).not.toHaveBeenCalled();
  });
});
