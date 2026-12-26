import { describe, expect, it } from "vitest";
import { olah_tombol_pemindai } from "../pemindai-kartu";

describe("pembaca kartu USB HID", () => {
  it("menggabungkan tombol cepat sampai Enter menjadi satu kode kartu", () => {
    let buffer = { nilai: "", waktu_terakhir: 0 };

    for (const [tombol, waktu] of [
      ["1", 10],
      ["2", 25],
      ["3", 40],
      ["4", 55],
    ] as const) {
      const hasil = olah_tombol_pemindai(buffer, tombol, waktu);
      buffer = hasil.buffer;
    }

    expect(olah_tombol_pemindai(buffer, "Enter", 70).kode_kartu).toBe("1234");
  });

  it("tidak menerima ketikan lambat sebagai hasil pemindaian", () => {
    const awal = olah_tombol_pemindai(
      { nilai: "", waktu_terakhir: 0 },
      "1",
      10
    );
    const lambat = olah_tombol_pemindai(awal.buffer, "2", 80);

    expect(olah_tombol_pemindai(lambat.buffer, "Enter", 95).kode_kartu).toBeNull();
  });

  it("mengabaikan kode yang lebih pendek dari identifier API", () => {
    const satuKarakter = olah_tombol_pemindai(
      { nilai: "", waktu_terakhir: 0 },
      "1",
      10
    );

    expect(olah_tombol_pemindai(satuKarakter.buffer, "Enter", 20).kode_kartu).toBeNull();
  });

  it("membuang buffer ketika menerima spasi", () => {
    const awal = olah_tombol_pemindai(
      { nilai: "", waktu_terakhir: 0 },
      "1",
      10
    );
    const berikutnya = olah_tombol_pemindai(awal.buffer, "2", 20);
    const setelahSpasi = olah_tombol_pemindai(berikutnya.buffer, " ", 30);

    expect(olah_tombol_pemindai(setelahSpasi.buffer, "Enter", 40).kode_kartu).toBeNull();
  });
});
