import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  ambilSesiAktif: vi.fn(),
  hapusSesiAktif: vi.fn(),
  verifikasiAksesSesiUntukKeluar: vi.fn(),
  hapusCookieAksesSesi: vi.fn((response: Response) => response),
  deleteMany: vi.fn(),
  alamatEndpointPushValid: vi.fn(() => false),
  problemResponse: vi.fn(
    (status: number, code: string, title: string, detail: string) =>
      new Response(JSON.stringify({ code, title, detail }), {
        status,
        headers: { "Content-Type": "application/json" },
      })
  ),
}));

vi.mock("@vercel/functions", () => ({ metric: vi.fn() }));
vi.mock("@/server/auth", () => ({
  ambilSesiAktif: mocks.ambilSesiAktif,
  hapusSesiAktif: mocks.hapusSesiAktif,
}));
vi.mock("@/server/akses-sesi-keluar", () => ({
  verifikasiAksesSesiUntukKeluar:
    mocks.verifikasiAksesSesiUntukKeluar,
}));
vi.mock("@/server/akses-sesi", () => ({
  hapusCookieAksesSesi: mocks.hapusCookieAksesSesi,
}));
vi.mock("@/server/notifikasi-perangkat", () => ({
  alamatEndpointPushValid: mocks.alamatEndpointPushValid,
}));
vi.mock("@/server/prisma", () => ({
  prisma: { notifikasiPerangkat: { deleteMany: mocks.deleteMany } },
}));
vi.mock("@/server/errors", () => ({
  problemResponse: mocks.problemResponse,
}));

import { POST } from "../keluar/route";

const sesi = {
  token: "token-sesi",
  pengguna: { id: "admin-1" },
};

function buatPermintaan(body: unknown = {}) {
  return new NextRequest("https://bilik.test/api/v1/auth/keluar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/v1/auth/keluar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ambilSesiAktif.mockResolvedValue(sesi);
    mocks.verifikasiAksesSesiUntukKeluar.mockResolvedValue({
      ok: false,
      cakupan: { jenis: "literasi", id: "pekan-literasi" },
      error: {
        status: 403,
        code: "KODE_AKSES_DIPERLUKAN",
        title: "Kode Akses Diperlukan",
        detail: "Masukkan kode sesi.",
      },
    });
  });

  it("keeps the login session when the active session code is missing", async () => {
    const response = await POST(buatPermintaan());

    expect(response.status).toBe(403);
    expect(mocks.hapusSesiAktif).not.toHaveBeenCalled();
  });

  it("keeps the login session when the active session code is incorrect", async () => {
    mocks.verifikasiAksesSesiUntukKeluar.mockResolvedValue({
      ok: false,
      cakupan: { jenis: "literasi", id: "pekan-literasi" },
      error: {
        status: 403,
        code: "KODE_AKSES_TIDAK_COCOK",
        title: "Kode Akses Tidak Cocok",
        detail: "Periksa kembali kode.",
      },
    });

    const response = await POST(
      buatPermintaan({ kode_akses: "000000" })
    );

    expect(response.status).toBe(403);
    expect(mocks.hapusSesiAktif).not.toHaveBeenCalled();
  });

  it("closes the login session and clears access markers after code verification", async () => {
    mocks.verifikasiAksesSesiUntukKeluar.mockResolvedValue({
      ok: true,
      cakupan: { jenis: "literasi", id: "pekan-literasi" },
    });

    const response = await POST(
      buatPermintaan({ kode_akses: "valid-1234" })
    );

    expect(response.status).toBe(200);
    expect(mocks.hapusSesiAktif).toHaveBeenCalledOnce();
    expect(mocks.hapusCookieAksesSesi).toHaveBeenCalledWith(
      expect.any(Response),
      expect.any(NextRequest),
      { sesi, pengguna: sesi.pengguna },
      "literasi",
      "pekan-literasi"
    );
  });
});
