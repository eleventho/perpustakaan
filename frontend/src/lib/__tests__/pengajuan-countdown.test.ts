import { describe, expect, it } from "vitest";
import { formatHitungMundur } from "@/lib/pengajuan-countdown";

describe("formatHitungMundur", () => {
  it("menampilkan sisa waktu dalam format HH:MM:SS", () => {
    const sekarang = Date.parse("2026-12-17T00:00:00Z");

    expect(formatHitungMundur("2026-12-17T23:59:59Z", sekarang)).toBe("23:59:59");
  });

  it("menampilkan nol setelah tenggat terlewati", () => {
    const sekarang = Date.parse("2026-12-17T00:00:01Z");

    expect(formatHitungMundur("2026-12-17T00:00:00Z", sekarang)).toBe("00:00:00");
  });

  it("menolak waktu tenggat yang tidak valid", () => {
    expect(() => formatHitungMundur("bukan-tanggal", 0)).toThrow(RangeError);
  });
});
