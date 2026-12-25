import { describe, expect, it } from "vitest";
import { buatSlugBukuUnik, normalisasiSlugBuku } from "../slug-buku";

describe("slug buku", () => {
  it("membuat slug yang aman dibaca dari judul dan karakter beraksen", () => {
    expect(normalisasiSlugBuku("Laskar Pelangi: Edisi Asli!")).toBe(
      "laskar-pelangi-edisi-asli"
    );
    expect(normalisasiSlugBuku("École d'été")).toBe("ecole-d-ete");
    expect(normalisasiSlugBuku("كتاب")).toBe("buku");
  });

  it("menambahkan akhiran angka hanya ketika slug judul sudah dipakai", async () => {
    const slug = await buatSlugBukuUnik("Laskar Pelangi", async (candidate) =>
      ["laskar-pelangi", "laskar-pelangi-2"].includes(candidate)
    );

    expect(slug).toBe("laskar-pelangi-3");
  });
});
