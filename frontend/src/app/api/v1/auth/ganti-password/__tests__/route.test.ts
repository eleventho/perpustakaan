import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  ambilSesiAktif: vi.fn(),
  hapusSesiAktif: vi.fn(),
  comparePassword: vi.fn(),
  hashPassword: vi.fn(),
  validatePasswordPolicy: vi.fn(),
  catatAuditCommit: vi.fn(),
  transaksi: vi.fn(),
}));

vi.mock("bcryptjs", () => ({
  default: {
    compare: mocks.comparePassword,
    hash: mocks.hashPassword,
  },
}));
vi.mock("@vercel/functions", () => ({ metric: vi.fn() }));
vi.mock("@/server/auth", () => ({
  ambilSesiAktif: mocks.ambilSesiAktif,
  hapusSesiAktif: mocks.hapusSesiAktif,
}));
vi.mock("@/server/prisma", () => ({
  prisma: { $transaction: mocks.transaksi },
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
  validatePasswordPolicy: mocks.validatePasswordPolicy,
}));
vi.mock("@/server/audit", () => ({
  catatAuditCommit: mocks.catatAuditCommit,
}));

import { POST } from "../route";

const transaksi = {
  pengguna: { update: vi.fn() },
  sesi: { deleteMany: vi.fn() },
};

function buatPermintaan() {
  return new NextRequest("https://bilik.test/api/v1/auth/ganti-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      password_lama: "Lama@1234A",
      password_baru: "Baru@1234A",
    }),
  });
}

describe("POST /api/v1/auth/ganti-password", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ambilSesiAktif.mockResolvedValue({
      pengguna: {
        id: "warga-1",
        password_hash: "hash-lama",
        is_admin_master: false,
        peran: ["warga"],
        nomor_induk: "1234567",
      },
    });
    mocks.hapusSesiAktif.mockResolvedValue(undefined);
    mocks.comparePassword.mockResolvedValue(true);
    mocks.hashPassword.mockResolvedValue("hash-baru");
    mocks.validatePasswordPolicy.mockReturnValue({ valid: true });
    mocks.catatAuditCommit.mockResolvedValue(undefined);
    mocks.transaksi.mockImplementation(async (callback) => callback(transaksi));
  });

  it("revokes all account sessions and clears the current session cookie", async () => {
    const response = await POST(buatPermintaan());

    expect(response.status).toBe(200);
    expect(mocks.ambilSesiAktif).toHaveBeenCalledWith({
      izinkanWajibGantiPassword: true,
    });
    expect(transaksi.sesi.deleteMany).toHaveBeenCalledWith({
      where: { pengguna_id: "warga-1" },
    });
    expect(mocks.hapusSesiAktif).toHaveBeenCalledOnce();
  });
});
