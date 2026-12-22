import { describe, expect, it } from "vitest";
import {
  hitungDendaBerjalan,
  hitungHariTerlambat24Jam,
  hitungNominalDenda,
} from "@/server/denda-keterlambatan";

describe("Denda keterlambatan per 24 jam", () => {
  const jatuhTempo = new Date("2026-12-17T10:00:00+07:00");

  it("belum mengenakan denda tepat pada waktu jatuh tempo", () => {
    expect(hitungHariTerlambat24Jam(jatuhTempo, jatuhTempo)).toBe(0);
  });

  it("langsung mengenakan satu tarif saat waktu jatuh tempo terlewati", () => {
    expect(
      hitungHariTerlambat24Jam(
        jatuhTempo,
        new Date(jatuhTempo.getTime() + 1)
      )
    ).toBe(1);
  });

  it("belum menambah tarif sebelum 24 jam berikutnya", () => {
    expect(
      hitungHariTerlambat24Jam(
        jatuhTempo,
        new Date(jatuhTempo.getTime() + 24 * 60 * 60 * 1000 - 1)
      )
    ).toBe(1);
  });

  it("menambah tarif tepat setiap 24 jam setelah denda pertama", () => {
    expect(
      hitungHariTerlambat24Jam(
        jatuhTempo,
        new Date(jatuhTempo.getTime() + 24 * 60 * 60 * 1000)
      )
    ).toBe(2);
    expect(
      hitungHariTerlambat24Jam(
        jatuhTempo,
        new Date(jatuhTempo.getTime() + 48 * 60 * 60 * 1000)
      )
    ).toBe(3);
  });

  it("menghitung nominal dari jumlah periode keterlambatan", () => {
    expect(
      hitungNominalDenda(
        jatuhTempo,
        500,
        new Date(jatuhTempo.getTime() + 24 * 60 * 60 * 1000)
      )
    ).toBe(1000);
  });

  it("menghasilkan denda berjalan segera setelah jatuh tempo", () => {
    expect(
      hitungDendaBerjalan(jatuhTempo, 500, new Date(jatuhTempo.getTime() + 1))
    ).toEqual({ jumlah_hari_terlambat: 1, nominal: 500 });
  });

  it("tidak menghasilkan denda berjalan sebelum jatuh tempo", () => {
    expect(
      hitungDendaBerjalan(
        jatuhTempo,
        500,
        new Date(jatuhTempo.getTime() - 1)
      )
    ).toBeNull();
  });

  it("membandingkan waktu absolut tanpa bergantung pada zona waktu server", () => {
    const dueUtc = new Date("2026-12-17T16:30:00.000Z");
    expect(
      hitungHariTerlambat24Jam(dueUtc, new Date(dueUtc.getTime() + 1))
    ).toBe(1);
  });
});
