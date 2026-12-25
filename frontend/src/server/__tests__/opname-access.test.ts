import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    opnameSesi: {
      findUnique: mocks.findUnique,
    },
  },
}));

import { verifikasiKodeAksesSesi } from "@/server/opname/service";

describe("verifikasi akses sesi opname", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows authenticated admins to continue historical sessions without a code hash", async () => {
    mocks.findUnique.mockResolvedValue({
      id: "sesi-lama",
      status: "berlangsung",
      kode_akses_hash: null,
    });

    await expect(verifikasiKodeAksesSesi("sesi-lama", "")).resolves.toEqual({
      ok: true,
      data: { valid: true, status: "berlangsung" },
    });
  });

  it("still rejects a missing code for sessions with a hash", async () => {
    const bcrypt = await import("bcryptjs");
    const kodeAksesHash = await bcrypt.hash("kode-sah", 4);
    mocks.findUnique.mockResolvedValue({
      id: "sesi-baru",
      status: "berlangsung",
      kode_akses_hash: kodeAksesHash,
    });

    const result = await verifikasiKodeAksesSesi("sesi-baru", "");

    expect(result).toMatchObject({
      ok: false,
      error: { code: "KODE_AKSES_TIDAK_VALID", status: 403 },
    });
  });
});
