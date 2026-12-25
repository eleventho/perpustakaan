import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  ambilSesiAktif: vi.fn(),
  verifikasiAksesSesiUntukKeluar: vi.fn(),
  hapusCookieAksesSesi: vi.fn((response: Response) => response),
  updateSesi: vi.fn(),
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
}));
vi.mock("@/server/akses-sesi-keluar", () => ({
  verifikasiAksesSesiUntukKeluar:
    mocks.verifikasiAksesSesiUntukKeluar,
}));
vi.mock("@/server/akses-sesi", () => ({
  hapusCookieAksesSesi: mocks.hapusCookieAksesSesi,
}));
vi.mock("@/server/prisma", () => ({
  prisma: { sesi: { update: mocks.updateSesi } },
}));
vi.mock("@/server/errors", () => ({
  problemResponse: mocks.problemResponse,
}));

import { POST } from "../konteks/route";

const sesi = {
  token: "token-sesi",
  konteks_peran_aktif: "admin",
  akses_sesi_aktif: null,
  pengguna: {
    id: "admin-1",
    is_admin_master: false,
    peran: ["admin"],
  },
};

function buatPermintaan(body: unknown) {
  return new NextRequest("https://bilik.test/api/v1/auth/konteks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/v1/auth/konteks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ambilSesiAktif.mockResolvedValue(sesi);
    mocks.verifikasiAksesSesiUntukKeluar.mockResolvedValue({
      ok: false,
      cakupan: { jenis: "opname", id: "opname-1" },
      error: {
        status: 403,
        code: "KODE_AKSES_DIPERLUKAN",
        title: "Kode Akses Diperlukan",
        detail: "Masukkan kode sesi.",
      },
    });
  });

  it("does not switch to the warga workspace while a session code is missing", async () => {
    const response = await POST(
      buatPermintaan({ konteks_peran_aktif: "warga" })
    );

    expect(response.status).toBe(403);
    expect(mocks.updateSesi).not.toHaveBeenCalled();
  });

  it("does not switch workspaces when the session code is incorrect", async () => {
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
      buatPermintaan({
        konteks_peran_aktif: "warga",
        kode_akses: "000000",
      })
    );

    expect(response.status).toBe(403);
    expect(mocks.updateSesi).not.toHaveBeenCalled();
  });

  it("changes the server-side workspace and revokes the active session marker after code verification", async () => {
    mocks.verifikasiAksesSesiUntukKeluar.mockResolvedValue({
      ok: true,
      cakupan: { jenis: "opname", id: "opname-1" },
    });

    const response = await POST(
      buatPermintaan({
        konteks_peran_aktif: "warga",
        kode_akses: "valid-1234",
      })
    );

    expect(response.status).toBe(200);
    expect(mocks.updateSesi).toHaveBeenCalledWith({
      where: { token: "token-sesi" },
      data: {
        konteks_peran_aktif: "warga",
        akses_sesi_aktif: null,
      },
    });
    expect(mocks.hapusCookieAksesSesi).toHaveBeenCalledWith(
      expect.any(Response),
      expect.any(NextRequest),
      { sesi, pengguna: sesi.pengguna },
      "opname",
      "opname-1"
    );
  });

  it("switches to warga without a code when no session access is open", async () => {
    mocks.verifikasiAksesSesiUntukKeluar.mockResolvedValue({
      ok: true,
      cakupan: null,
    });

    const response = await POST(
      buatPermintaan({ konteks_peran_aktif: "warga" })
    );

    expect(response.status).toBe(200);
    expect(mocks.updateSesi).toHaveBeenCalledWith({
      where: { token: "token-sesi" },
      data: {
        konteks_peran_aktif: "warga",
        akses_sesi_aktif: null,
      },
    });
    expect(mocks.hapusCookieAksesSesi).not.toHaveBeenCalled();
  });
});
