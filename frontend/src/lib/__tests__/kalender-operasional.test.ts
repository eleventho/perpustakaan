import { describe, expect, it } from "vitest";
import {
  awalTanggalWib,
  bulanBerikutnya,
  jarakAwalMingguBulan,
  perluPenandaHariTanpaKunjungan,
  rentangTanggalWib,
  sesiWibDariWaktu,
  statusOperasional,
  tanggalDalamBulan,
  tanggalWibDariWaktu,
  wargaTercatatPadaTanggal,
} from "../kalender-operasional";

describe("aturan tanggal operasional", () => {
  it("mengelompokkan tap berdasarkan batas 12:00 WIB", () => {
    expect(sesiWibDariWaktu(new Date(Date.UTC(2026, 11, 26, 4, 59)))).toBe("pagi");
    expect(sesiWibDariWaktu(new Date(Date.UTC(2026, 11, 26, 5, 0)))).toBe("siang");
  });

  it("menentukan tanggal lokal dan rentang hari dengan zona Asia/Jakarta", () => {
    const sebelumTengahMalamWib = new Date(Date.UTC(2026, 11, 24, 16, 59));
    const tengahMalamWib = new Date(Date.UTC(2026, 11, 24, 17, 0));

    expect(tanggalWibDariWaktu(sebelumTengahMalamWib)).toBe("2026-12-24");
    expect(tanggalWibDariWaktu(tengahMalamWib)).toBe("2026-12-25");
    expect(awalTanggalWib("2026-12-25").toISOString()).toBe(
      "2026-12-24T17:00:00.000Z"
    );
    expect(rentangTanggalWib("2026-12-25").sebelum.toISOString()).toBe(
      "2026-12-25T17:00:00.000Z"
    );
  });

  it("mempertahankan status roster pada tanggal pendaftaran dan penghapusan akun", () => {
    const { mulai, sebelum } = rentangTanggalWib("2026-12-25");

    expect(wargaTercatatPadaTanggal("2026-12-25", mulai, null)).toBe(true);
    expect(wargaTercatatPadaTanggal("2026-12-25", sebelum, null)).toBe(false);
    expect(wargaTercatatPadaTanggal("2026-12-25", new Date(sebelum), null)).toBe(
      false
    );
    expect(wargaTercatatPadaTanggal("2026-12-25", mulai, new Date(mulai.getTime() - 1))).toBe(
      false
    );
    expect(wargaTercatatPadaTanggal("2026-12-25", mulai, mulai)).toBe(true);
  });

  it("menetapkan tanggal tanpa kunjungan sebagai tutup hanya setelah hari berakhir", () => {
    expect(statusOperasional("2026-12-26", "2026-12-26", 0)).toBe(
      "belum_ada_kunjungan"
    );
    expect(statusOperasional("2026-12-25", "2026-12-26", 0, true)).toBe("ditutup");
    expect(statusOperasional("2026-12-25", "2026-12-26", 0)).toBe("belum_dicatat");
    expect(statusOperasional("2026-12-25", "2026-12-26", 1)).toBe("dibuka");
    expect(statusOperasional("2026-12-27", "2026-12-26", 0)).toBe("mendatang");
  });

  it("membuat penanda hanya untuk tanggal lampau sejak fitur dimulai tanpa kunjungan aktif", () => {
    expect(
      perluPenandaHariTanpaKunjungan("2026-12-24", "2026-12-26", 0)
    ).toBe(false);
    expect(
      perluPenandaHariTanpaKunjungan("2026-12-25", "2026-12-25", 0)
    ).toBe(false);
    expect(
      perluPenandaHariTanpaKunjungan("2026-12-26", "2026-12-25", 0)
    ).toBe(false);
    expect(
      perluPenandaHariTanpaKunjungan("2026-12-25", "2026-12-26", 1)
    ).toBe(false);
    expect(
      perluPenandaHariTanpaKunjungan("2026-12-25", "2026-12-26", 0)
    ).toBe(true);
  });

  it("membangun tanggal kalender untuk bulan kabisat dan navigasi bulan", () => {
    expect(tanggalDalamBulan("2028-02")).toHaveLength(29);
    expect(jarakAwalMingguBulan("2026-12")).toBe(1);
    expect(bulanBerikutnya("2026-12", 1)).toBe("2027-01");
  });
});
