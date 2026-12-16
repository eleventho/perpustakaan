import { describe, expect, it } from "vitest";
import { tentukanTahapPengingatPengajuan } from "@/lib/pengingat-pengajuan";

const waktuTenggat = new Date("2026-12-17T00:00:00.000Z");

describe("tentukanTahapPengingatPengajuan", () => {
  it("mengirim pengingat saat sisa waktu masuk ke rentang 18, 12, dan 6 jam", () => {
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-16T06:00:00.000Z")
      )
    ).toBe(18);
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-16T12:00:00.000Z")
      )
    ).toBe(12);
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-16T18:00:00.000Z")
      )
    ).toBe(6);
  });

  it("tidak mengirim pengingat sebelum jendela 18 jam atau setelah tenggat", () => {
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-16T05:59:00.000Z")
      )
    ).toBeNull();
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-17T00:00:00.000Z")
      )
    ).toBeNull();
  });
});
