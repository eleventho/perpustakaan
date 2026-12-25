import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  cariPengguna: vi.fn(),
  transaksi: vi.fn(),
  hashPassword: vi.fn(),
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
    pengguna: { findMany: mocks.cariPengguna },
    $transaction: mocks.transaksi,
  },
}));
vi.mock("@/server/errors", () => ({
  problemResponse: vi.fn(
    (status: number, code: string, title: string, detail: string) =>
      new Response(JSON.stringify({ code, title, detail }), {
        status,
        headers: { "Content-Type": "application/json" },
      })
  ),
}));
vi.mock("@/server/password-policy", () => ({
  validatePasswordPolicy: vi.fn(() => ({ valid: true })),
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
}));

import { PATCH } from "../route";

const transaksi = {
  pengguna: { updateMany: vi.fn() },
  sesi: { deleteMany: vi.fn() },
};

function buatPermintaan(ids = ["warga-1", "warga-2"]) {
  return new NextRequest("https://bilik.test/api/v1/admin/pengguna", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "reset_password",
      ids,
    }),
  });
}

describe("PATCH /api/v1/admin/pengguna", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({
      pengguna: {
        id: "admin-1",
        is_admin_master: true,
        peran: ["warga", "admin", "admin_master"],
      },
    });
    mocks.cariPengguna.mockResolvedValue([
      { id: "warga-1", is_admin_master: false, peran: ["warga"], status_blokir: "normal" },
      { id: "warga-2", is_admin_master: false, peran: ["warga"], status_blokir: "normal" },
    ]);
    mocks.transaksi.mockImplementation(async (callback) => callback(transaksi));
    mocks.hashPassword.mockResolvedValue("hash-baru");
    transaksi.pengguna.updateMany.mockResolvedValue({ count: 2 });
    mocks.catatAuditCommit.mockResolvedValue(undefined);
  });

  it("revokes every selected account session in the bulk reset transaction", async () => {
    const response = await PATCH(buatPermintaan());

    expect(response.status).toBe(200);
    expect(transaksi.pengguna.updateMany).toHaveBeenCalled();
    expect(transaksi.sesi.deleteMany).toHaveBeenCalledWith({
      where: { pengguna_id: { in: ["warga-1", "warga-2"] } },
    });
  });

  it("prevents a regular admin from resetting an admin account", async () => {
    mocks.requireAdmin.mockResolvedValue({
      pengguna: { id: "admin-1", is_admin_master: false, peran: ["warga", "admin"] },
    });
    mocks.cariPengguna.mockResolvedValue([
      { id: "warga-1", is_admin_master: false, peran: ["warga", "admin"], status_blokir: "normal" },
      { id: "warga-2", is_admin_master: false, peran: ["warga"], status_blokir: "normal" },
    ]);

    const response = await PATCH(buatPermintaan());

    expect(response.status).toBe(403);
    expect(transaksi.pengguna.updateMany).not.toHaveBeenCalled();
  });

  it("allows an admin master to reset another admin master account", async () => {
    mocks.cariPengguna.mockResolvedValue([
      { id: "warga-1", is_admin_master: true, peran: ["warga", "admin_master"], status_blokir: "normal" },
      { id: "warga-2", is_admin_master: false, peran: ["warga"], status_blokir: "normal" },
    ]);

    const response = await PATCH(buatPermintaan());

    expect(response.status).toBe(200);
    expect(transaksi.pengguna.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["warga-1", "warga-2"] }, deleted_at: null } })
    );
  });
});
