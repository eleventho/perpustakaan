import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  cariKunjungan: vi.fn(),
  hapusKunjungan: vi.fn(),
  kelompokkanKunjungan: vi.fn(),
  buatPenanda: vi.fn(),
  hapusPenanda: vi.fn(),
  transaksi: vi.fn(),
  audit: vi.fn(),
  realtime: vi.fn(),
  metric: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    $transaction: mocks.transaksi,
  },
}));

vi.mock("@/server/audit", () => ({
  catatAuditCommit: mocks.audit,
}));

vi.mock("@/server/errors", () => ({
  problemResponse: (status: number, code: string, title: string, detail: string) =>
    Response.json({ code, title, detail }, { status }),
}));

vi.mock("@/server/realtime", () => ({
  emitRealtimeEvent: mocks.realtime,
}));

vi.mock("@vercel/functions", () => ({
  metric: mocks.metric,
}));

import { DELETE } from "../route";

const idPagi = "11111111-1111-4111-8111-111111111111";
const idSiang = "22222222-2222-4222-8222-222222222222";
const catatanPagi = {
  id: idPagi,
  pengguna_id: "warga-1",
  tanggal_operasional: new Date("2026-12-25T00:00:00.000Z"),
  metode: "manual",
  sesi_kunjungan: "pagi",
  waktu_kunjungan: new Date("2026-12-25T02:00:00.000Z"),
  pengguna: { nama_lengkap: "Akbar", nomor_induk: "2425010" },
  admin: { nama_lengkap: "Admin" },
};
const catatanSiang = {
  ...catatanPagi,
  id: idSiang,
  sesi_kunjungan: "siang",
  metode: "kartu",
};

const tx = {
  kunjunganTamu: {
    findMany: mocks.cariKunjungan,
    deleteMany: mocks.hapusKunjungan,
    groupBy: mocks.kelompokkanKunjungan,
  },
  hariTanpaKunjungan: {
    upsert: mocks.buatPenanda,
    deleteMany: mocks.hapusPenanda,
  },
};

describe("DELETE /api/v1/admin/kalender-operasional/kunjungan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T08:00:00.000Z"));

    mocks.requireAdmin.mockResolvedValue({
      pengguna: {
        id: "admin-1",
        is_admin_master: false,
        peran: ["admin"],
      },
    });
    mocks.cariKunjungan.mockResolvedValue([catatanPagi, catatanSiang]);
    mocks.hapusKunjungan.mockResolvedValue({ count: 2 });
    mocks.kelompokkanKunjungan.mockResolvedValue([]);
    mocks.buatPenanda.mockResolvedValue({});
    mocks.hapusPenanda.mockResolvedValue({ count: 0 });
    mocks.audit.mockResolvedValue({});
    mocks.transaksi.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)
    );
  });

  it("deletes selected morning and afternoon visits with audit in the transaction", async () => {
    const response = await DELETE(
      new NextRequest(
        "https://bilik.test/api/v1/admin/kalender-operasional/kunjungan",
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kunjungan_ids: [idPagi, idSiang] }),
        }
      )
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.kunjungan_dihapus).toBe(2);
    expect(mocks.hapusKunjungan).toHaveBeenCalledWith({
      where: {
        id: { in: [idPagi, idSiang] },
        dibatalkan_pada: null,
      },
    });
    expect(mocks.audit).toHaveBeenCalledTimes(2);
    expect(mocks.audit).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        aksi: "hapus_kunjungan_buku_tamu",
        entitas_id: idPagi,
        data_lama: expect.objectContaining({
          sesi_kunjungan: "pagi",
          nomor_induk: "2425010",
        }),
      })
    );
    expect(mocks.buatPenanda).toHaveBeenCalledTimes(1);
    expect(mocks.realtime).toHaveBeenCalledTimes(2);
  });

  it("does not partially delete when a selected visit is no longer active", async () => {
    mocks.cariKunjungan.mockResolvedValue([catatanPagi]);

    const response = await DELETE(
      new NextRequest(
        "https://bilik.test/api/v1/admin/kalender-operasional/kunjungan",
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kunjungan_ids: [idPagi, idSiang] }),
        }
      )
    );

    expect(response.status).toBe(409);
    expect(mocks.hapusKunjungan).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
  });
});
