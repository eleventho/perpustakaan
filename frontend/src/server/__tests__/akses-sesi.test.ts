import { describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import {
  berikanCookieAksesSesi,
  buatTokenAksesSesi,
  validasiTokenAksesSesi,
} from "@/server/akses-sesi";

const konteks = {
  sesi: { token: "token-sesi-admin-rahasia" },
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
});
