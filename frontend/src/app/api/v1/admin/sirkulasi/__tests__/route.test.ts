import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  cariWarga: vi.fn(),
  cariPinjaman: vi.fn(),
  cariReservasi: vi.fn(),
  cariKebijakan: vi.fn(),
  cariEksemplar: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    pengguna: { findMany: mocks.cariWarga },
    pinjaman: { findMany: mocks.cariPinjaman },
    reservasi: { findMany: mocks.cariReservasi },
    kebijakanSistem: { findUnique: mocks.cariKebijakan },
    eksemplar: { findFirst: mocks.cariEksemplar },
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

vi.mock("@/lib/pengguna", () => ({
  keteranganWarga: vi.fn(() => "Siswa"),
}));

vi.mock("@vercel/functions", () => ({
  metric: vi.fn(),
}));

import { GET } from "../route";

describe("GET meja sirkulasi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.cariWarga.mockResolvedValue([
      {
        id: "warga-42",
        nomor_induk: "1234567",
        nama_lengkap: "Udin Jaya",
        status_blokir: "normal",
        denda: [],
        pinjaman: [],
        reservasi: [
          {
            id: "reservasi-42",
            kode_reservasi: "RSV-42",
            jenis: "pengajuan",
            status: "siap_diambil",
            buku: { judul: "Tentang Kamu" },
            eksemplar: { kode_barcode: "BK-1027" },
            durasi_hari: 1,
            waktu_tenggat: new Date("2026-12-17T00:00:00.000Z"),
          },
        ],
      },
    ]);
    mocks.cariPinjaman.mockResolvedValue([]);
    mocks.cariReservasi.mockResolvedValue([]);
    mocks.cariKebijakan.mockResolvedValue({
      durasi_pinjam_hari: 7,
      denda_per_hari: 500,
    });
  });

  it("loads the exact resident and reservation even outside the first 20 residents", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/sirkulasi?warga_id=warga-42&reservasi_id=reservasi-42"
      )
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.cariWarga).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: "warga-42",
          reservasi: {
            some: {
              id: "reservasi-42",
              status: { in: ["menunggu", "siap_diambil"] },
            },
          },
        }),
        include: expect.objectContaining({
          reservasi: expect.objectContaining({
            where: expect.objectContaining({ id: "reservasi-42" }),
          }),
        }),
        take: 1,
      })
    );
    expect(data.warga).toHaveLength(1);
    expect(data.warga[0].reservasi_aktif).toMatchObject({
      id: "reservasi-42",
      kode_barcode: "BK-1027",
      durasi_hari: 1,
    });
  });
});
