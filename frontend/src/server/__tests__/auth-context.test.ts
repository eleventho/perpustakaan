import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: () => ({ value: "token-sesi" }),
  })),
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    sesi: { findUnique: mocks.findUnique },
  },
}));

import {
  ambilSesiAktif,
  requireAdmin,
  requireAdminMaster,
} from "@/server/auth";

function buatSesi(
  konteks_peran_aktif: string,
  peran: string[] = ["admin"],
  wajib_ganti_password = false
) {
  return {
    token: "token-sesi",
    konteks_peran_aktif,
    kedaluwarsa_pada: new Date(Date.now() + 60_000),
    pengguna: {
      id: "admin-1",
      deleted_at: null,
      wajib_ganti_password,
      is_admin_master: peran.includes("admin_master"),
      peran,
    },
  };
}

describe("otorisasi workspace server", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("denies Admin APIs when an administrator has the Warga context active", async () => {
    mocks.findUnique.mockResolvedValue(buatSesi("warga"));

    await expect(requireAdmin()).resolves.toMatchObject({
      error: { status: 403, code: "KONTEKS_ADMIN_DIPERLUKAN" },
    });
  });

  it("allows Admin APIs only with an Admin context active", async () => {
    mocks.findUnique.mockResolvedValue(buatSesi("admin"));

    await expect(requireAdmin()).resolves.toMatchObject({
      pengguna: { id: "admin-1" },
    });
  });

  it("requires the Admin Master context for Admin Master APIs", async () => {
    mocks.findUnique.mockResolvedValue(
      buatSesi("admin", ["admin", "admin_master"])
    );

    await expect(requireAdminMaster()).resolves.toMatchObject({
      error: { status: 403, code: "FORBIDDEN" },
    });

    mocks.findUnique.mockResolvedValue(
      buatSesi("admin_master", ["admin", "admin_master"])
    );
    await expect(requireAdminMaster()).resolves.toMatchObject({
      pengguna: { id: "admin-1" },
    });
  });

  it("blocks required-password-change sessions unless an auth exception is explicit", async () => {
    mocks.findUnique.mockResolvedValue(
      buatSesi("warga", ["warga"], true)
    );

    await expect(ambilSesiAktif()).resolves.toBeNull();
    await expect(
      ambilSesiAktif({ izinkanWajibGantiPassword: true })
    ).resolves.toMatchObject({
      pengguna: { wajib_ganti_password: true },
    });
  });
});
