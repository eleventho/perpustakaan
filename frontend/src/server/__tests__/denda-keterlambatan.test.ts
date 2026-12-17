import { describe, expect, it } from "vitest";
import {
  hitungBlokKeterlambatan24Jam,
  hitungNominalDenda,
} from "@/server/denda-keterlambatan";

describe("Denda keterlambatan 24 jam", () => {
  const jatuhTempo = new Date("2026-12-17T10:00:00+07:00");

  it("mengenakan satu blok segera setelah melewati jatuh tempo", () => {
    expect(
      hitungBlokKeterlambatan24Jam(
        jatuhTempo,
        new Date("2026-12-18T09:59:59+07:00")
      )
    ).toBe(1);
  });

  it("menambah satu blok tepat setelah 24 jam terlambat", () => {
    expect(
      hitungBlokKeterlambatan24Jam(
        jatuhTempo,
        new Date("2026-12-18T10:00:00+07:00")
      )
    ).toBe(2);
  });

  it("menambah satu blok lagi pada kelipatan berikutnya", () => {
    expect(
      hitungBlokKeterlambatan24Jam(
        jatuhTempo,
        new Date("2026-12-19T10:00:00+07:00")
      )
    ).toBe(3);
  });

  it("menghitung nominal dari jumlah blok", () => {
    expect(
      hitungNominalDenda(
        jatuhTempo,
        500,
        new Date("2026-12-19T10:00:00+07:00")
      )
    ).toBe(1500);
  });
});
