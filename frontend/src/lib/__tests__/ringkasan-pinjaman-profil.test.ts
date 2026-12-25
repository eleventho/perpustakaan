import { describe, expect, it } from "vitest";
import { hitungRingkasanPinjamanProfil } from "@/lib/ringkasan-pinjaman-profil";

describe("hitungRingkasanPinjamanProfil", () => {
  it("menghitung pengajuan peminjaman sebagai pinjaman dan antre FIFO secara terpisah", () => {
    expect(
      hitungRingkasanPinjamanProfil(
        [
          { status: "aktif" },
          { status: "perpanjangan_diajukan" },
          { status: "kembali" },
        ],
        [
          { jenis: "pengajuan", status: "menunggu" },
          { jenis: "pengajuan", status: "siap_diambil" },
          { jenis: "antre", status: "menunggu" },
          { jenis: "antre", status: "batal" },
        ]
      )
    ).toEqual({ pinjaman: 4, antrean: 1 });
  });
});
