import { describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
const mocks = vi.hoisted(() => ({
  updateMany: vi.fn(),
}));

vi.mock("@/server/prisma", () => ({
  prisma: { sesi: { updateMany: mocks.updateMany } },
}));

import {
  ambilAksesSesiAktif,
  berikanCookieAksesSesi,
  buatTokenAksesSesi,
  daftarkanAksesSesiAktif,
  hapusCookieAksesSesi,
  punyaAksesSesi,
  validasiTokenAksesSesi,
} from "@/server/akses-sesi";

const konteks = {
  sesi: { token: "token-sesi-admin-rahasia", akses_sesi_aktif: null },
  pengguna: { id: "admin-1" },
};

describe("akses sesi bertanda tangan", () => {
  it("menerima token hanya untuk pengguna dan sesi yang sama", () => {
    const sekarang = 1_800_000_000_000;
    const token = buatTokenAksesSesi(konteks, "opname", "sesi-1", sekarang);

    expect(
      validasiTokenAksesSesi(token, konteks, "opname", "sesi-1", sekarang + 1)
    ).toBe(true);
    expect(
      validasiTokenAksesSesi(token, konteks, "opname", "sesi-2", sekarang + 1)
    ).toBe(false);
    expect(
      validasiTokenAksesSesi(token, {
        ...konteks,
        pengguna: { id: "admin-2" },
      }, "opname", "sesi-1", sekarang + 1)
    ).toBe(false);
  });

  it("menolak token yang diubah, tidak lengkap, atau sudah kedaluwarsa", () => {
    const sekarang = 1_800_000_000_000;
    const token = buatTokenAksesSesi(konteks, "literasi", "sesi-a", sekarang);
    const [isi, tandaTangan] = token.split(".");

    expect(
      validasiTokenAksesSesi(`${isi}.${tandaTangan}x`, konteks, "literasi", "sesi-a", sekarang)
    ).toBe(false);
    expect(validasiTokenAksesSesi(isi, konteks, "literasi", "sesi-a", sekarang)).toBe(false);
    expect(
      validasiTokenAksesSesi(token, konteks, "literasi", "sesi-a", sekarang + 8 * 60 * 60 * 1000)
    ).toBe(false);
  });

  it("uses secure attributes and the __Secure- prefix in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      const response = berikanCookieAksesSesi(
        NextResponse.json({ ok: true }),
        konteks,
        "opname",
        "sesi-1"
      );
      const cookie = response.cookies.getAll()[0];

      expect(cookie.name).toMatch(/^__Secure-bilik_akses_/);
      expect(cookie.httpOnly).toBe(true);
      expect(cookie.sameSite).toBe("lax");
      expect(cookie.secure).toBe(true);
      expect(cookie.path).toBe("/api/v1/admin/opname/sesi-1");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("requires both the scoped cookie and signed active marker for admin access", () => {
    const konteksAktif = {
      ...konteks,
      sesi: {
        ...konteks.sesi,
        akses_sesi_aktif: "opname:sesi-1",
      },
    };
    const response = berikanCookieAksesSesi(
      NextResponse.json({ ok: true }),
      konteksAktif,
      "opname",
      "sesi-1"
    );
    const cookies = response.cookies.getAll();
    const cookieHeader = cookies
      .map((cookie) => `${cookie.name}=${cookie.value}`)
      .join("; ");
    const request = new NextRequest(
      "https://bilik.test/api/v1/admin/opname/sesi-1/pindai",
      { headers: { cookie: cookieHeader } }
    );
    const requestWithoutMarker = new NextRequest(
      "https://bilik.test/api/v1/admin/opname/sesi-1/pindai",
      {
        headers: {
          cookie: `${cookies[0].name}=${cookies[0].value}`,
        },
      }
    );

    expect(punyaAksesSesi(request, konteksAktif, "opname", "sesi-1")).toBe(
      true
    );
    expect(
      punyaAksesSesi(requestWithoutMarker, konteksAktif, "opname", "sesi-1")
    ).toBe(false);
  });

  it("ignores stale signed cookies when the server session has no active scope", () => {
    const konteksAktif = {
      ...konteks,
      sesi: {
        ...konteks.sesi,
        akses_sesi_aktif: "opname:sesi-1",
      },
    };
    const response = berikanCookieAksesSesi(
      NextResponse.json({ ok: true }),
      konteksAktif,
      "opname",
      "sesi-1"
    );
    const cookieHeader = response.cookies
      .getAll()
      .map(({ name, value }) => `${name}=${value}`)
      .join("; ");
    const request = new NextRequest(
      "https://bilik.test/api/v1/admin/opname/sesi-1/pindai",
      { headers: { cookie: cookieHeader } }
    );
    const konteksDiLuarSesi = {
      ...konteks,
      sesi: { ...konteks.sesi, akses_sesi_aktif: null },
    };

    expect(ambilAksesSesiAktif(konteksDiLuarSesi)).toBeNull();
    expect(
      punyaAksesSesi(request, konteksDiLuarSesi, "opname", "sesi-1")
    ).toBe(false);
  });

  it("reads the active-session scope from the server session, not from browser cookies", () => {
    const konteksAktif = {
      ...konteks,
      sesi: {
        ...konteks.sesi,
        akses_sesi_aktif: "literasi:pekan-literasi-2026",
      },
    };

    expect(
      ambilAksesSesiAktif(konteksAktif)
    ).toEqual({
      jenis: "literasi",
      id: "pekan-literasi-2026",
    });
  });

  it("registers active access in the database with a compare-and-set", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      daftarkanAksesSesiAktif(konteks, "opname", "sesi-1")
    ).resolves.toBe(true);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: {
        token: "token-sesi-admin-rahasia",
        OR: [
          { akses_sesi_aktif: null },
          { akses_sesi_aktif: "opname:sesi-1" },
        ],
      },
      data: { akses_sesi_aktif: "opname:sesi-1" },
    });

    mocks.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      daftarkanAksesSesiAktif(konteks, "literasi", "sesi-2")
    ).resolves.toBe(false);
  });

  it("clears the server-side scope and access cookies when leaving the active session", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });
    const konteksAktif = {
      ...konteks,
      sesi: {
        ...konteks.sesi,
        akses_sesi_aktif: "opname:sesi-1",
      },
    };
    const akses = berikanCookieAksesSesi(
      NextResponse.json({ ok: true }),
      konteksAktif,
      "opname",
      "sesi-1"
    );
    const request = new NextRequest(
      "https://bilik.test/api/v1/admin/opname/sesi-1/akses",
      {
        headers: {
          cookie: akses.cookies
            .getAll()
            .map(({ name, value }) => `${name}=${value}`)
            .join("; "),
        },
      }
    );

    const response = await hapusCookieAksesSesi(
      NextResponse.json({ ok: true }),
      request,
      konteksAktif,
      "opname",
      "sesi-1"
    );

    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: {
        token: "token-sesi-admin-rahasia",
        akses_sesi_aktif: "opname:sesi-1",
      },
      data: { akses_sesi_aktif: null },
    });
    expect(
      response.cookies.getAll().filter((cookie) => cookie.maxAge === 0)
    ).toHaveLength(3);
  });
});
