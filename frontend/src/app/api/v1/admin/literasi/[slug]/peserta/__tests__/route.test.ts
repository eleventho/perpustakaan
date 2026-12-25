import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "../route";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  cariSesi: vi.fn(),
  cariPeserta: vi.fn(),
  punyaAksesSesi: vi.fn(() => true),
  metric: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));
vi.mock("@/server/akses-sesi", () => ({
  punyaAksesSesi: mocks.punyaAksesSesi,
}));
vi.mock("@/server/prisma", () => ({
  prisma: {
    sesiLiterasi: { findFirst: mocks.cariSesi },
    pesertaLiterasi: { findFirst: mocks.cariPeserta },
  },
}));
vi.mock("@/server/errors", () => ({
  problemResponse: (status: number, code: string, title: string, detail: string) =>
    Response.json({ status, code, title, detail }, { status }),
}));
vi.mock("@vercel/functions", () => ({
  metric: mocks.metric,
}));

function buatPermintaan(nomorInduk?: string) {
  const query = nomorInduk === undefined ? "" : `?nomor_induk=${encodeURIComponent(nomorInduk)}`;
  return new NextRequest(`http://localhost/api/v1/admin/literasi/sesi/peserta${query}`);
}

const context = { params: Promise.resolve({ slug: "sesi-literasi" }) };

describe("GET /api/v1/admin/literasi/{slug}/peserta", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.cariSesi.mockResolvedValue({ id: "sesi-1", status: "aktif" });
    mocks.cariPeserta.mockResolvedValue({
      id: "peserta-1",
      status: "tidak_hadir",
      buku_id: null,
      judul_buku: null,
      penulis_buku: null,
      halaman_dari: null,
      halaman_sampai: null,
      metode: null,
      waktu_input: null,
      pengguna: {
        id: "warga-1",
        nama_lengkap: "Warga",
        nomor_induk: "NIS-001",
        jabatan: "siswa",
        kelas: "X",
        jurusan: "RPL",
      },
      penginput: null,
    });
  });

  it("requires a non-empty identity value", async () => {
    const response = await GET(buatPermintaan(" "), context);

    expect(response.status).toBe(422);
    expect(mocks.cariSesi).not.toHaveBeenCalled();
  });

  it("does not look up participants after a session is closed", async () => {
    mocks.cariSesi.mockResolvedValue({ id: "sesi-1", status: "selesai" });

    const response = await GET(buatPermintaan("NIS-001"), context);

    expect(response.status).toBe(409);
    expect(mocks.cariPeserta).not.toHaveBeenCalled();
  });

  it("matches the identity in the database and returns the specific participant", async () => {
    const response = await GET(buatPermintaan(" NIS-001 "), context);

    expect(response.status).toBe(200);
    expect(mocks.cariPeserta).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          sesi_id: "sesi-1",
          pengguna: { nomor_induk: { equals: "NIS-001", mode: "insensitive" } },
        },
      })
    );
    expect(await response.json()).toMatchObject({
      data: {
        id: "peserta-1",
        pengguna: { nomor_induk: "NIS-001" },
        waktu_input: null,
      },
    });
  });

  it("returns not found when the identity is not in this session", async () => {
    mocks.cariPeserta.mockResolvedValue(null);

    const response = await GET(buatPermintaan("NIS-999"), context);

    expect(response.status).toBe(404);
  });
});
