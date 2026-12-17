import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { promosikanAntreanFIFO } from "@/server/fifo";
import { buatKodeTransaksiHistoris } from "@/server/kode-transaksi";

type KandidatAntrean = {
  id: string;
  created_at: Date;
  kode_reservasi: string;
  kode_antrean: string | null;
  durasi_hari: number;
  buku: { judul: string };
  pengguna: {
    id: string;
    nama_lengkap: string;
    nomor_induk: string;
    deleted_at: Date | null;
    status_blokir: string;
  };
};

function buatTransaksiMock(
  kandidatList: KandidatAntrean[],
  pinjamanAktif = false
) {
  const reservasi = {
    findMany: vi.fn().mockResolvedValue(kandidatList),
    count: vi.fn().mockResolvedValue(0),
    update: vi.fn(async ({ where, data }: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => ({
      ...kandidatList.find((kandidat) => kandidat.id === where.id),
      ...data,
    })),
  };
  const eksemplar = { update: vi.fn().mockResolvedValue({}) };

  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    reservasi,
    kebijakanSistem: { findFirst: vi.fn().mockResolvedValue({ batas_pengambilan_jam: 24 }) },
    denda: { count: vi.fn().mockResolvedValue(0) },
    pinjaman: {
      count: vi.fn().mockResolvedValue(0),
      findFirst: vi
        .fn()
        .mockResolvedValue(pinjamanAktif ? { id: "pinjaman-aktif" } : null),
    },
    eksemplar,
    notifikasi: {
      create: vi.fn().mockResolvedValue({}),
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    pengguna: { findMany: vi.fn().mockResolvedValue([]) },
  } as unknown as Prisma.TransactionClient;

  return { tx, reservasi, eksemplar };
}

function buatKandidat(
  id: string,
  overrides: Partial<KandidatAntrean> = {}
): KandidatAntrean {
  return {
    id,
    created_at: new Date("2026-12-16T10:00:00.000Z"),
    kode_reservasi: `ANT-20261216-${id.replace(/-/g, "").slice(0, 24).toUpperCase()}`,
    kode_antrean: null,
    durasi_hari: 7,
    buku: { judul: "Contoh Buku" },
    pengguna: {
      id: `warga-${id}`,
      nama_lengkap: "Anggota Contoh",
      nomor_induk: "ANGGOTA-001",
      deleted_at: null,
      status_blokir: "normal",
    },
    ...overrides,
  };
}

describe("Promosi antrean FIFO", () => {
  it("mengubah antrean terdepan menjadi pengajuan dan mempertahankan kode antrean", async () => {
    const kandidat = buatKandidat("00000000-0000-0000-0000-000000000001");
    const { tx, reservasi, eksemplar } = buatTransaksiMock([kandidat]);

    const hasil = await promosikanAntreanFIFO(tx, "buku-1", "eksemplar-1");

    expect(hasil).toMatchObject({
      jenis: "pengajuan",
      status: "siap_diambil",
      kode_antrean: kandidat.kode_reservasi,
    });
    expect(hasil?.kode_reservasi).toMatch(/^RSV-/);
    expect(reservasi.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          jenis: "pengajuan",
          status: "siap_diambil",
          kode_antrean: kandidat.kode_reservasi,
        }),
      })
    );
    expect(eksemplar.update).toHaveBeenCalledWith({
      where: { id: "eksemplar-1" },
      data: { status: "direservasi" },
    });
  });

  it("melewati kandidat yang diblokir dan mempromosikan kandidat layak berikutnya", async () => {
    const diblokir = buatKandidat("00000000-0000-0000-0000-000000000001", {
      pengguna: {
        id: "warga-diblokir",
        nama_lengkap: "Anggota Diblokir",
        nomor_induk: "ANGGOTA-002",
        deleted_at: null,
        status_blokir: "blokir_sementara",
      },
    });
    const layak = buatKandidat("00000000-0000-0000-0000-000000000002");
    const { tx, reservasi } = buatTransaksiMock([diblokir, layak]);

    const hasil = await promosikanAntreanFIFO(tx, "buku-1", "eksemplar-1");

    expect(reservasi.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { id: diblokir.id },
        data: expect.objectContaining({ status: "batal" }),
      })
    );
    expect(hasil).toMatchObject({ id: layak.id, jenis: "pengajuan", status: "siap_diambil" });
  });

  it("menghasilkan kode antrean historis stabil bila reservasi lama tidak memilikinya", async () => {
    const kandidat = buatKandidat("00000000-0000-0000-0000-000000000003", {
      kode_reservasi: "RSV-20261216-EXISTING",
    });
    const { tx } = buatTransaksiMock([kandidat]);

    const hasil = await promosikanAntreanFIFO(tx, "buku-1", "eksemplar-1");

    expect(hasil).toMatchObject({
      kode_reservasi: kandidat.kode_reservasi,
      kode_antrean: buatKodeTransaksiHistoris("ANT", kandidat.created_at, kandidat.id),
    });
  });

  it("mempertahankan durasi yang diminta ketika antrean dipromosikan", async () => {
    const kandidat = buatKandidat("00000000-0000-0000-0000-000000000005", {
      durasi_hari: 14,
    });
    const { tx } = buatTransaksiMock([kandidat]);

    const hasil = await promosikanAntreanFIFO(tx, "buku-1", "eksemplar-1");

    expect(hasil).toMatchObject({
      jenis: "pengajuan",
      status: "siap_diambil",
      durasi_hari: 14,
    });
  });

  it("mengembalikan eksemplar ke stok umum bila tidak ada antrean", async () => {
    const { tx, eksemplar } = buatTransaksiMock([]);

    await expect(promosikanAntreanFIFO(tx, "buku-1", "eksemplar-1")).resolves.toBeNull();
    expect(eksemplar.update).toHaveBeenLastCalledWith({
      where: { id: "eksemplar-1" },
      data: { status: "tersedia" },
    });
  });

  it("menolak promosi eksemplar yang masih memiliki pinjaman aktif atau terlambat", async () => {
    const kandidat = buatKandidat("00000000-0000-0000-0000-000000000004");
    const { tx, reservasi, eksemplar } = buatTransaksiMock([kandidat], true);

    await expect(
      promosikanAntreanFIFO(tx, "buku-1", "eksemplar-1")
    ).rejects.toThrow("masih memiliki pinjaman aktif");
    expect(reservasi.update).not.toHaveBeenCalled();
    expect(eksemplar.update).not.toHaveBeenCalled();
  });

  it("membentuk kode historis yang stabil dengan tanggal WIB", () => {
    expect(
      buatKodeTransaksiHistoris(
        "PNJ",
        new Date("2026-12-16T18:00:00.000Z"),
        "01234567-89ab-cdef-0123-456789abcdef"
      )
    ).toBe("PNJ-20261217-0123456789ABCDEF01234567");
  });
});
