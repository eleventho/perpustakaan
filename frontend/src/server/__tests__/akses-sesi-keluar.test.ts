import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  bandingkan: vi.fn(),
  ambilAksesSesiAktif: vi.fn(),
  opnameFindUnique: vi.fn(),
  literasiFindFirst: vi.fn(),
}));

vi.mock("bcryptjs", () => ({
  default: { compare: mocks.bandingkan },
}));

vi.mock("@/server/akses-sesi", () => ({
  ambilAksesSesiAktif: mocks.ambilAksesSesiAktif,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    opnameSesi: { findUnique: mocks.opnameFindUnique },
    sesiLiterasi: { findFirst: mocks.literasiFindFirst },
  },
}));

import { verifikasiAksesSesiUntukKeluar } from "@/server/akses-sesi-keluar";

const konteks = {
  sesi: { token: "sesi-admin" },
  pengguna: { id: "admin-1" },
};

function buatPermintaan() {
  return new NextRequest("https://bilik.test/api/v1/auth/konteks", {
    method: "POST",
  });
}

describe("verifikasi akses sesi sebelum keluar atau berpindah konteks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not require a code when the signed active-session marker is absent", async () => {
    mocks.ambilAksesSesiAktif.mockReturnValue(null);

    await expect(
      verifikasiAksesSesiUntukKeluar(buatPermintaan(), konteks)
    ).resolves.toEqual({ ok: true, cakupan: null });
    expect(mocks.opnameFindUnique).not.toHaveBeenCalled();
  });

  it("requires the active Opname code and rejects an incorrect code", async () => {
    mocks.ambilAksesSesiAktif.mockReturnValue({
      jenis: "opname",
      id: "opname-1",
    });
    mocks.opnameFindUnique.mockResolvedValue({
      status: "berlangsung",
      kode_akses_hash: "hash-opname",
    });
    mocks.bandingkan.mockResolvedValue(false);

    const tanpaKode = await verifikasiAksesSesiUntukKeluar(
      buatPermintaan(),
      konteks
    );
    const kodeSalah = await verifikasiAksesSesiUntukKeluar(
      buatPermintaan(),
      konteks,
      "123456"
    );

    expect(tanpaKode).toMatchObject({
      ok: false,
      error: { code: "KODE_AKSES_DIPERLUKAN", status: 403 },
    });
    expect(kodeSalah).toMatchObject({
      ok: false,
      error: { code: "KODE_AKSES_TIDAK_COCOK", status: 403 },
    });
  });

  it("accepts the correct active Pekan Literasi PIN", async () => {
    mocks.ambilAksesSesiAktif.mockReturnValue({
      jenis: "literasi",
      id: "pekan-literasi",
    });
    mocks.literasiFindFirst.mockResolvedValue({
      status: "aktif",
      pin_hash: "hash-literasi",
    });
    mocks.bandingkan.mockResolvedValue(true);

    await expect(
      verifikasiAksesSesiUntukKeluar(
        buatPermintaan(),
        konteks,
        "246810"
      )
    ).resolves.toMatchObject({
      ok: true,
      cakupan: { jenis: "literasi", id: "pekan-literasi" },
    });
    expect(mocks.bandingkan).toHaveBeenCalledWith(
      "246810",
      "hash-literasi"
    );
  });

  it("allows leaving after the session is no longer active", async () => {
    mocks.ambilAksesSesiAktif.mockReturnValue({
      jenis: "opname",
      id: "opname-selesai",
    });
    mocks.opnameFindUnique.mockResolvedValue({
      status: "dikonfirmasi",
      kode_akses_hash: "hash-opname",
    });

    await expect(
      verifikasiAksesSesiUntukKeluar(buatPermintaan(), konteks)
    ).resolves.toMatchObject({
      ok: true,
      cakupan: { jenis: "opname", id: "opname-selesai" },
    });
    expect(mocks.bandingkan).not.toHaveBeenCalled();
  });

  it("fails closed when an active legacy session has no code hash", async () => {
    mocks.ambilAksesSesiAktif.mockReturnValue({
      jenis: "opname",
      id: "opname-tanpa-hash",
    });
    mocks.opnameFindUnique.mockResolvedValue({
      status: "berlangsung",
      kode_akses_hash: null,
    });

    await expect(
      verifikasiAksesSesiUntukKeluar(buatPermintaan(), konteks)
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "KODE_AKSES_TIDAK_TERSEDIA", status: 409 },
    });
  });
});
