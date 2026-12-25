import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  cariAjuan: vi.fn(),
  hitungAjuan: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    ajuanPerpanjangan: {
      findMany: mocks.cariAjuan,
      count: mocks.hitungAjuan,
    },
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

vi.mock("@vercel/functions", () => ({
  metric: vi.fn(),
}));

import { GET } from "../route";

describe("GET daftar pengajuan perpanjangan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.cariAjuan.mockResolvedValue([
      {
        id: "ajuan-42",
        pinjaman_id: "pinjaman-42",
        durasi_hari_diminta: 4,
        durasi_hari_disetujui: null,
        alasan: "Masih dibutuhkan untuk tugas.",
        status: "menunggu",
        created_at: new Date("2026-12-16T00:00:00.000Z"),
        pengguna: { nama_lengkap: "Udin Jaya", nomor_induk: "1234567" },
        pinjaman: {
          tanggal_jatuh_tempo: new Date("2026-12-20T00:00:00.000Z"),
          eksemplar: {
            kode_barcode: "BK-1027",
            buku: { judul: "Tentang Kamu" },
          },
        },
      },
    ]);
    mocks.hitungAjuan.mockResolvedValue(1);
  });

  it("returns the linked request by ID without applying the list status filter", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/perpanjangan?id=ajuan-42&status=ditolak"
      )
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.cariAjuan).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "ajuan-42" } })
    );
    expect(mocks.hitungAjuan).toHaveBeenCalledWith({ where: { id: "ajuan-42" } });
    expect(data.data[0]).toMatchObject({
      id: "ajuan-42",
      nama_peminjam: "Udin Jaya",
      judul_buku: "Tentang Kamu",
      durasi_hari_diminta: 4,
      alasan: "Masih dibutuhkan untuk tugas.",
    });
  });
});
