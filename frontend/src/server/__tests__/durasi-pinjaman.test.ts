import { describe, expect, it } from "vitest";
import {
  durasiHariReservasiSchema,
  tentukanDurasiHariPinjaman,
} from "@/server/durasi-pinjaman";

describe("Durasi reservasi dan pinjaman", () => {
  it("memakai 7 hari sebagai pilihan awal dan membatasi permintaan warga hingga 14 hari", () => {
    expect(durasiHariReservasiSchema.parse(undefined)).toBe(7);
    expect(durasiHariReservasiSchema.parse(14)).toBe(14);
    expect(durasiHariReservasiSchema.safeParse(15).success).toBe(false);
    expect(durasiHariReservasiSchema.safeParse(1.5).success).toBe(false);
  });

  it("memprioritaskan keputusan petugas, lalu durasi permintaan, lalu kebijakan", () => {
    expect(
      tentukanDurasiHariPinjaman({
        durasi_hari_disetujui: 10,
        durasi_hari_diminta: 14,
        durasi_standar_hari: 7,
      })
    ).toBe(10);
    expect(
      tentukanDurasiHariPinjaman({
        durasi_hari_disetujui: undefined,
        durasi_hari_diminta: 14,
        durasi_standar_hari: 7,
      })
    ).toBe(14);
    expect(
      tentukanDurasiHariPinjaman({
        durasi_hari_disetujui: undefined,
        durasi_hari_diminta: null,
        durasi_standar_hari: 5,
      })
    ).toBe(5);
  });
});
