import { describe, expect, it } from "vitest";
import { bacaSnapshotUlasan } from "@/server/ulasan-snapshot";

const snapshot = {
  ulasan: {
    id: "ulasan-1",
    rating: 4,
    komentar: "Buku yang bermanfaat.",
    created_at: "2026-12-29T08:00:00.000Z",
  },
  pembuat: {
    id: "warga-1",
    nama_lengkap: "Warga BILIK",
    nomor_induk: "NIS-001",
    jabatan: "siswa",
    kelas: "XII",
    jurusan: "RPL",
    foto_url: null,
  },
  buku: {
    id: "buku-1",
    slug: "buku",
    judul: "Buku",
    penulis: "Penulis",
    isbn: "9780000000000",
    nomor_panggil: null,
    cover_url: "",
  },
};

describe("snapshot ulasan", () => {
  it("membaca snapshot valid dan menormalkan nilai opsional kosong", () => {
    const result = bacaSnapshotUlasan(snapshot);

    expect(result?.pembuat.jabatan).toBe("siswa");
    expect(result?.pembuat.foto_url).toBeNull();
    expect(result?.buku.nomor_panggil).toBeNull();
  });

  it("menolak snapshot dengan jabatan warga yang tidak dikenal", () => {
    const invalidSnapshot = {
      ...snapshot,
      pembuat: { ...snapshot.pembuat, jabatan: "admin" },
    };

    expect(bacaSnapshotUlasan(invalidSnapshot)).toBeNull();
  });
});
