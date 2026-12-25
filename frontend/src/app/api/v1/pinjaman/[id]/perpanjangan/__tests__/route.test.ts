import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  ambilSesiAktif: vi.fn(),
  cariPinjaman: vi.fn(),
  cariDenda: vi.fn(),
  cariAjuan: vi.fn(),
  cariRiwayatAjuan: vi.fn(),
  cariKebijakan: vi.fn(),
  transaksi: vi.fn(),
  catatAuditCommit: vi.fn(),
  emitRealtimeEvent: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  ambilSesiAktif: mocks.ambilSesiAktif,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    pinjaman: { findUnique: mocks.cariPinjaman },
    denda: { findFirst: mocks.cariDenda },
    ajuanPerpanjangan: {
      findFirst: mocks.cariAjuan,
      findMany: mocks.cariRiwayatAjuan,
    },
    kebijakanSistem: { findUnique: mocks.cariKebijakan },
    $transaction: mocks.transaksi,
  },
}));

vi.mock("@/server/audit", () => ({
  catatAuditCommit: mocks.catatAuditCommit,
}));

vi.mock("@/server/realtime", () => ({
  emitRealtimeEvent: mocks.emitRealtimeEvent,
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

const transaksiMock = {
  pinjaman: { findUnique: vi.fn() },
  ajuanPerpanjangan: { create: vi.fn() },
  pengguna: { findMany: vi.fn() },
  notifikasi: { createMany: vi.fn() },
};

import { POST } from "../route";

describe("POST ajuan perpanjangan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const jatuhTempo = new Date(Date.now() + 24 * 60 * 60 * 1000);
    mocks.ambilSesiAktif.mockResolvedValue({
      pengguna: {
        id: "warga-1",
        nama_lengkap: "Udin Jaya",
        nomor_induk: "1234567",
      },
    });
    mocks.cariPinjaman.mockResolvedValue({
      id: "pinjaman-1",
      pengguna_id: "warga-1",
      status: "aktif",
      tanggal_jatuh_tempo: jatuhTempo,
      eksemplar: { buku: { judul: "Tentang Kamu" } },
    });
    mocks.cariDenda.mockResolvedValue(null);
    mocks.cariAjuan.mockResolvedValue(null);
    mocks.cariRiwayatAjuan.mockResolvedValue([]);
    mocks.cariKebijakan.mockResolvedValue({
      maks_durasi_perpanjangan_hari: 14,
      jeda_perpanjangan_jam: 24,
      batas_percobaan_perpanjangan: 2,
    });
    transaksiMock.pinjaman.findUnique.mockResolvedValue({
      pengguna_id: "warga-1",
      status: "aktif",
      tanggal_jatuh_tempo: jatuhTempo,
    });
    transaksiMock.ajuanPerpanjangan.create.mockResolvedValue({
      id: "ajuan-42",
      pinjaman_id: "pinjaman-1",
      pengguna_id: "warga-1",
      durasi_hari_diminta: 4,
      alasan: "Masih dibutuhkan untuk tugas.",
      status: "menunggu",
    });
    transaksiMock.pengguna.findMany.mockResolvedValue([{ id: "admin-1" }]);
    transaksiMock.notifikasi.createMany.mockResolvedValue({ count: 1 });
    mocks.transaksi.mockImplementation((callback) => callback(transaksiMock));
  });

  it("stores the requested duration and links the admin notification to that request", async () => {
    const response = await POST(
      new NextRequest("https://bilik.test/api/v1/pinjaman/pinjaman-1/perpanjangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durasi_hari_diminta: 4,
          alasan: "Masih dibutuhkan untuk tugas.",
        }),
      }),
      { params: Promise.resolve({ id: "pinjaman-1" }) }
    );

    expect(response.status).toBe(201);
    expect(transaksiMock.ajuanPerpanjangan.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        durasi_hari_diminta: 4,
        alasan: "Masih dibutuhkan untuk tugas.",
      }),
    });
    expect(transaksiMock.notifikasi.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          tautan: "/admin/perpanjangan?ajuan=ajuan-42",
        }),
      ],
    });
  });

  it("rejects a requested duration above the configured maximum", async () => {
    mocks.cariKebijakan.mockResolvedValue({
      maks_durasi_perpanjangan_hari: 3,
      jeda_perpanjangan_jam: 24,
      batas_percobaan_perpanjangan: 2,
    });

    const response = await POST(
      new NextRequest("https://bilik.test/api/v1/pinjaman/pinjaman-1/perpanjangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durasi_hari_diminta: 4,
          alasan: "Masih dibutuhkan untuk tugas.",
        }),
      }),
      { params: Promise.resolve({ id: "pinjaman-1" }) }
    );

    expect(response.status).toBe(422);
    expect(mocks.transaksi).not.toHaveBeenCalled();
  });

  it("rejects another request after an extension has been approved", async () => {
    mocks.cariRiwayatAjuan.mockResolvedValue([
      {
        id: "ajuan-sebelumnya",
        status: "disetujui",
        diproses_pada: new Date("2026-12-16T00:00:00.000Z"),
        created_at: new Date("2026-12-15T00:00:00.000Z"),
      },
    ]);

    const response = await POST(
      new NextRequest("https://bilik.test/api/v1/pinjaman/pinjaman-1/perpanjangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durasi_hari_diminta: 4,
          alasan: "Masih dibutuhkan untuk tugas.",
        }),
      }),
      { params: Promise.resolve({ id: "pinjaman-1" }) }
    );
    const data = await response.json();

    expect(response.status).toBe(409);
    expect(data.code).toBe("BATAS_PERPANJANGAN_TERCAPAI");
    expect(mocks.transaksi).not.toHaveBeenCalled();
  });

  it("still allows a retry after rejection when the cooldown has passed", async () => {
    const ditolakPada = new Date(Date.now() - 48 * 60 * 60 * 1000);
    mocks.cariRiwayatAjuan.mockResolvedValue([
      {
        id: "ajuan-ditolak",
        status: "ditolak",
        diproses_pada: ditolakPada,
        created_at: ditolakPada,
      },
    ]);

    const response = await POST(
      new NextRequest("https://bilik.test/api/v1/pinjaman/pinjaman-1/perpanjangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durasi_hari_diminta: 4,
          alasan: "Masih dibutuhkan untuk tugas.",
        }),
      }),
      { params: Promise.resolve({ id: "pinjaman-1" }) }
    );

    expect(response.status).toBe(201);
    expect(transaksiMock.ajuanPerpanjangan.create).toHaveBeenCalled();
  });
});
