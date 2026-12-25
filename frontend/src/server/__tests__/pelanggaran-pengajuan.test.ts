import { describe, expect, it } from "vitest";
import { perluMemblokirSementara } from "@/server/pelanggaran-pengajuan";

describe("perluMemblokirSementara", () => {
  it("memblokir setelah tiga kejadian baru dalam 30 hari", () => {
    expect(
      perluMemblokirSementara({
        jumlah_30_hari: 3,
        jumlah_sejak_blokir: 3,
        status_blokir: "normal",
      })
    ).toBe(true);
  });

  it("tidak memblokir jika belum ada tiga kejadian sejak blokir terakhir", () => {
    expect(
      perluMemblokirSementara({
        jumlah_30_hari: 4,
        jumlah_sejak_blokir: 2,
        status_blokir: "normal",
      })
    ).toBe(false);
  });

  it("tidak menerapkan blokir sementara berulang pada akun yang masih diblokir", () => {
    expect(
      perluMemblokirSementara({
        jumlah_30_hari: 3,
        jumlah_sejak_blokir: 3,
        status_blokir: "blokir_sementara",
      })
    ).toBe(false);
  });
});
