import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock("@/server/prisma", () => ({
  prisma: {
    pengguna: {
      findMany: mocks.findMany,
      count: mocks.count,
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

import { GET } from "../route";

describe("GET /api/v1/admin/ulasan/warga", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ pengguna: { id: "admin-1" } });
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);
  });

  it("returns paginated active warga and admin accounts, including users without reviews", async () => {
    mocks.findMany.mockResolvedValue([
      {
        id: "warga-1",
        nama_lengkap: "Alya",
        nomor_induk: "001",
        jabatan: "siswa",
        kelas: "X",
        jurusan: "RPL",
        foto_url: null,
        _count: { ulasan: 0 },
      },
    ]);
    mocks.count.mockResolvedValue(1);

    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/ulasan/warga?page=2&limit=5&q=alya")
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        deleted_at: null,
        peran: { hasSome: ["warga", "admin", "admin_master"] },
        OR: [
          { nama_lengkap: { contains: "alya", mode: "insensitive" } },
          { nomor_induk: { contains: "alya", mode: "insensitive" } },
          { kelas: { contains: "alya", mode: "insensitive" } },
          { jurusan: { contains: "alya", mode: "insensitive" } },
        ],
      },
      skip: 5,
      take: 5,
    }));
    expect(mocks.findMany.mock.calls[0][0].select._count.select.ulasan).toEqual({
      where: { dihapus_pada: null },
    });
    expect(body.data[0]).toMatchObject({ id: "warga-1", jumlah_ulasan: 0 });
    expect(body.pagination).toMatchObject({ page: 2, limit: 5, total: 1, total_pages: 1 });
  });

  it("rejects non-admin callers", async () => {
    mocks.requireAdmin.mockResolvedValue({
      error: { status: 403, code: "FORBIDDEN", title: "Akses Ditolak", detail: "Admin saja." },
    });

    const response = await GET(
      new NextRequest("https://bilik.test/api/v1/admin/ulasan/warga")
    );

    expect(response.status).toBe(403);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
