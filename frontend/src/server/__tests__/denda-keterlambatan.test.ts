import { describe, expect, it } from "vitest";
import {
  hitungHariTerlambatKalenderWIB,
  hitungNominalDenda,
  waktuAwalHariWIB,
} from "@/server/denda-keterlambatan";

describe("Denda keterlambatan hari kalender WIB", () => {
  const jatuhTempo = new Date("2026-12-17T10:00:00+07:00");

  it("tidak mengenakan denda pada tanggal jatuh tempo", () => {
    expect(
      hitungHariTerlambatKalenderWIB(
        jatuhTempo,
        new Date("2026-12-17T23:59:59+07:00")
      )
    ).toBe(0);
  });

  it("mengenakan satu hari saat melewati tengah malam WIB", () => {
    expect(
      hitungHariTerlambatKalenderWIB(
        jatuhTempo,
        new Date("2026-12-18T09:59:59+07:00")
      )
    ).toBe(1);
  });

  it("menghitung berdasarkan tanggal WIB, bukan blok 24 jam", () => {
    expect(
      hitungHariTerlambatKalenderWIB(
        jatuhTempo,
        new Date("2026-12-18T10:00:00+07:00")
      )
    ).toBe(1);
  });

  it("menghitung akumulasi selisih hari kalender", () => {
    expect(
      hitungHariTerlambatKalenderWIB(
        jatuhTempo,
        new Date("2026-12-19T10:00:00+07:00")
      )
    ).toBe(2);
  });

  it("menghitung nominal denda dari selisih hari kalender", () => {
    expect(
      hitungNominalDenda(
        jatuhTempo,
        500,
        new Date("2026-12-19T10:00:00+07:00")
      )
    ).toBe(1000);
  });

  it("menangani perbedaan tanggal UTC dan WIB", () => {
    expect(
      hitungHariTerlambatKalenderWIB(
        new Date("2026-12-17T16:30:00.000Z"),
        new Date("2026-12-17T17:00:00.000Z")
      )
    ).toBe(1);
  });

  it("menghasilkan awal hari berdasarkan kalender WIB", () => {
    expect(waktuAwalHariWIB(new Date("2026-12-17T17:30:00.000Z"))).toEqual(
      new Date("2026-12-18T00:00:00.000+07:00")
    );
  });
});
