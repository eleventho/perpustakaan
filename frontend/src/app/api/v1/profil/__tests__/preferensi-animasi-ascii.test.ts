import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { PATCH } from "../animasi-ascii/route";

const mocks = vi.hoisted(() => ({
  ambilSesiAktif: vi.fn(),
  updatePengguna: vi.fn(),
  metric: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  ambilSesiAktif: mocks.ambilSesiAktif,
}));
vi.mock("@/server/prisma", () => ({
  prisma: { pengguna: { update: mocks.updatePengguna } },
}));
vi.mock("@vercel/functions", () => ({
  metric: mocks.metric,
}));

function buatPermintaan(body: unknown) {
  return new NextRequest("http://localhost/api/v1/profil/animasi-ascii", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/v1/profil/animasi-ascii", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.ambilSesiAktif.mockResolvedValue({ pengguna: { id: "warga-1" } });
    mocks.updatePengguna.mockResolvedValue({ animasi_ascii_beranda: true });
  });

  it("menolak warga yang belum masuk", async () => {
    mocks.ambilSesiAktif.mockResolvedValue(null);

    const response = await PATCH(buatPermintaan({ animasi_ascii_beranda: true }));

    expect(response.status).toBe(401);
    expect(mocks.updatePengguna).not.toHaveBeenCalled();
  });

  it("menolak nilai selain boolean", async () => {
    const response = await PATCH(
      buatPermintaan({ animasi_ascii_beranda: "on" })
    );

    expect(response.status).toBe(422);
    expect(mocks.updatePengguna).not.toHaveBeenCalled();
  });

  it("menyimpan pilihan pada akun yang sedang masuk", async () => {
    const response = await PATCH(
      buatPermintaan({ animasi_ascii_beranda: true })
    );

    expect(response.status).toBe(200);
    expect(mocks.updatePengguna).toHaveBeenCalledWith({
      where: { id: "warga-1" },
      data: { animasi_ascii_beranda: true },
      select: { animasi_ascii_beranda: true },
    });
    expect(await response.json()).toEqual({
      data: { animasi_ascii_beranda: true },
    });
  });
});
