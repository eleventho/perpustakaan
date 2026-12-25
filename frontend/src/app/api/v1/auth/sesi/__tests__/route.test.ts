import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ambilSesiAktif: vi.fn(),
  aggregateDenda: vi.fn(),
  findFirstReservasi: vi.fn(),
  findFirstPinjaman: vi.fn(),
  findUniqueKebijakan: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  ambilSesiAktif: mocks.ambilSesiAktif,
}));
vi.mock("@/server/prisma", () => ({
  prisma: {
    denda: { aggregate: mocks.aggregateDenda },
    reservasi: { findFirst: mocks.findFirstReservasi },
    pinjaman: { findFirst: mocks.findFirstPinjaman },
    kebijakanSistem: { findUnique: mocks.findUniqueKebijakan },
  },
}));
vi.mock("@/server/denda-keterlambatan", () => ({
  hitungHariTerlambat24Jam: vi.fn(),
}));

import { GET } from "../route";

describe("GET /api/v1/auth/sesi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ambilSesiAktif.mockResolvedValue({
      konteks_peran_aktif: "warga",
      pengguna: {
        id: "warga-1",
        nomor_induk: "1234567",
        nama_lengkap: "Warga",
        peran: ["warga"],
        is_admin_master: false,
        wajib_ganti_password: true,
      },
    });
  });

  it("returns only the identity needed for mandatory password rotation", async () => {
    const response = await GET();

    expect(mocks.ambilSesiAktif).toHaveBeenCalledWith({
      izinkanWajibGantiPassword: true,
    });
    await expect(response.json()).resolves.toEqual({
      pengguna: {
        id: "warga-1",
        konteks_peran_aktif: "warga",
        nomor_induk: "1234567",
        nama_lengkap: "Warga",
        peran: ["warga"],
        is_admin_master: false,
        wajib_ganti_password: true,
      },
    });
    expect(mocks.aggregateDenda).not.toHaveBeenCalled();
    expect(mocks.findFirstReservasi).not.toHaveBeenCalled();
    expect(mocks.findFirstPinjaman).not.toHaveBeenCalled();
  });
});
