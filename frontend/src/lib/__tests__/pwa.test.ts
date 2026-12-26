import { describe, expect, it } from "vitest";
import {
  izinPerangkatAwalPerluDitampilkan,
  perambanMenunjukkanPonsel,
  pemindaiOpnameTersedia,
  tentukanPlatformPemasanganPwa,
} from "@/lib/pwa";

describe("Akses pemindai Stock Opname PWA", () => {
  it("mengenali platform ponsel yang didukung", () => {
    expect(tentukanPlatformPemasanganPwa("Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile")).toBe(
      "android"
    );
    expect(tentukanPlatformPemasanganPwa("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)")).toBe(
      "iphone"
    );
    expect(tentukanPlatformPemasanganPwa("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(
      "lainnya"
    );
  });

  it("hanya mengizinkan pemindai di aplikasi mandiri pada ponsel", () => {
    expect(
      pemindaiOpnameTersedia(
        "Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile",
        true
      )
    ).toBe(true);
    expect(
      pemindaiOpnameTersedia(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)",
        true
      )
    ).toBe(true);
    expect(
      pemindaiOpnameTersedia(
        "Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile",
        false
      )
    ).toBe(false);
    expect(
      pemindaiOpnameTersedia(
        "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)",
        true
      )
    ).toBe(false);
  });

  it("hanya menampilkan panel izin awal sekali untuk pengguna PWA terpasang", () => {
    expect(izinPerangkatAwalPerluDitampilkan(true, true, false)).toBe(true);
    expect(izinPerangkatAwalPerluDitampilkan(false, true, false)).toBe(false);
    expect(izinPerangkatAwalPerluDitampilkan(true, false, false)).toBe(false);
    expect(izinPerangkatAwalPerluDitampilkan(true, true, true)).toBe(false);
  });

  it("tidak menganggap tablet dan komputer sebagai ponsel", () => {
    expect(perambanMenunjukkanPonsel("Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)")).toBe(
      false
    );
    expect(perambanMenunjukkanPonsel("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(
      false
    );
  });
});
