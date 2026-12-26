import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  keanggotaan: vi.fn(),
  kunjungan: vi.fn(),
  agenda: vi.fn(),
  penanda: vi.fn(),
  metric: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    keanggotaanWarga: { findMany: mocks.keanggotaan },
    kunjunganTamu: { findMany: mocks.kunjungan },
    agendaOperasional: { findMany: mocks.agenda },
    hariTanpaKunjungan: { findUnique: mocks.penanda },
  },
}));

vi.mock("@vercel/functions", () => ({
  metric: mocks.metric,
}));

import { GET } from "../route";

describe("GET /api/v1/admin/kalender-operasional?tanggal=", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T08:00:00.000Z"));

    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.keanggotaan.mockResolvedValue([
      {
        pengguna: {
          id: "warga-1",
          nomor_induk: "2425010",
          nama_lengkap: "Akbar",
          jabatan: "siswa",
          kelas: "X",
          jurusan: "RPL",
        },
      },
    ]);
    mocks.kunjungan.mockResolvedValue([
      {
        id: "kunjungan-1",
        pengguna_id: "warga-1",
        metode: "manual",
        sesi_kunjungan: "pagi",
        waktu_kunjungan: new Date("2026-12-27T02:00:00.000Z"),
        pengguna: {
          id: "warga-1",
          nomor_induk: "2425010",
          nama_lengkap: "Akbar",
          jabatan: "siswa",
          kelas: "X",
          jurusan: "RPL",
        },
        admin: { nama_lengkap: "Admin" },
      },
    ]);
    mocks.agenda.mockResolvedValue([]);
    mocks.penanda.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("excludes legacy cancelled visits from attendance and visit history", async () => {
    const response = await GET(
      new NextRequest(
        "https://bilik.test/api/v1/admin/kalender-operasional?tanggal=2026-12-27"
      )
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.kunjungan).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ dibatalkan_pada: null }),
      })
    );
    expect(body.summary.jumlah_kunjungan).toBe(1);
    expect(body.warga[0].hadir).toBe(true);
    expect(body.kunjungan).toHaveLength(1);
    expect(body.kunjungan[0]).not.toHaveProperty("dibatalkan_pada");
  });
});
