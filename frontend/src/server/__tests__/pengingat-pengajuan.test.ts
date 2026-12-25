import { beforeEach, describe, expect, it, vi } from "vitest";
import { tentukanTahapPengingatPengajuan } from "@/lib/pengingat-pengajuan";
import {
  prosesKedaluwarsaPengajuan,
  prosesPengajuanKedaluwarsaMenjelangAksi,
} from "@/server/pengingat-pengajuan";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  lockCopy: vi.fn(),
  promoteQueue: vi.fn(),
  invalidateCatalog: vi.fn(),
  emitRealtime: vi.fn(),
  emitQueuePromotion: vi.fn(),
  writeAudit: vi.fn(),
  recordViolation: vi.fn(),
  tx: {
    $queryRaw: vi.fn(),
    reservasi: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    notifikasi: {
      create: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

vi.mock("@/server/prisma", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("@/server/fifo", () => ({
  kunciBukuSirkulasi: mocks.lockCopy,
  promosikanAntreanFIFO: mocks.promoteQueue,
}));
vi.mock("@/server/catalog", () => ({
  invalidateCatalogCache: mocks.invalidateCatalog,
}));
vi.mock("@/server/realtime", () => ({
  emitRealtimeEvent: mocks.emitRealtime,
  emitPromosiAntrean: mocks.emitQueuePromotion,
}));
vi.mock("@/server/audit", () => ({
  catatAuditCommit: mocks.writeAudit,
}));
vi.mock("@/server/pelanggaran-pengajuan", () => ({
  catatPelanggaranPengajuan: mocks.recordViolation,
}));

const waktuTenggat = new Date("2026-12-17T00:00:00.000Z");
const waktuMulai = new Date("2026-12-16T00:00:00.000Z");

const reservasiContoh = {
  id: "reservasi-1",
  pengguna_id: "warga-1",
  buku_id: "buku-1",
  eksemplar_id: "eksemplar-1",
  kode_reservasi: "RSV-1",
  status: "siap_diambil",
  waktu_tenggat: new Date(Date.now() - 1_000),
  created_at: new Date(Date.now() - 24 * 60 * 60 * 1000),
  buku: { judul: "Buku Contoh" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.transaction.mockImplementation((operasi) => operasi(mocks.tx));
  mocks.tx.reservasi.findUnique.mockResolvedValue(reservasiContoh);
  mocks.tx.reservasi.findMany.mockResolvedValue([]);
  mocks.tx.reservasi.update.mockResolvedValue({});
  mocks.tx.notifikasi.create.mockResolvedValue({ id: "notifikasi-1" });
  mocks.tx.notifikasi.findFirst.mockResolvedValue(null);
  mocks.recordViolation.mockResolvedValue({
    tercatat: true,
    blokir_diperbarui: false,
    notifikasi_id: null,
  });
  mocks.promoteQueue.mockResolvedValue({
    id: "reservasi-antrean-1",
    pengguna_id: "warga-antrean-1",
    eksemplar_id: "eksemplar-1",
  });
});

describe("tentukanTahapPengingatPengajuan", () => {
  it("mengirim pengingat saat sisa waktu masuk ke rentang 18, 12, dan 6 jam", () => {
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-16T06:00:00.000Z"),
        waktuMulai
      )
    ).toBe(18);
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-16T12:00:00.000Z"),
        waktuMulai
      )
    ).toBe(12);
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-16T18:00:00.000Z"),
        waktuMulai
      )
    ).toBe(6);
  });

  it("tidak mengirim pengingat sebelum jendela 18 jam atau setelah tenggat", () => {
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-16T05:59:00.000Z"),
        waktuMulai
      )
    ).toBeNull();
    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-17T00:00:00.000Z"),
        waktuMulai
      )
    ).toBeNull();
  });

  it("tidak mengirim pengingat dengan ambang melebihi durasi pengajuan", () => {
    const pengajuanDuaJamDimulai = new Date("2026-12-16T22:00:00.000Z");

    expect(
      tentukanTahapPengingatPengajuan(
        waktuTenggat,
        new Date("2026-12-16T23:00:00.000Z"),
        pengajuanDuaJamDimulai
      )
    ).toBeNull();
  });
});

describe("prosesKedaluwarsaPengajuan", () => {
  it("memproses reservasi kedaluwarsa milik warga atau buku sebelum aksi", async () => {
    mocks.tx.reservasi.findMany.mockResolvedValue([
      { id: "reservasi-1", buku_id: "buku-1" },
    ]);

    const hasil = await prosesPengajuanKedaluwarsaMenjelangAksi(
      mocks.tx as never,
      { pengguna_id: "warga-1", buku_id: "buku-1" }
    );

    expect(hasil).toHaveLength(1);
    expect(mocks.tx.reservasi.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: "siap_diambil",
          OR: [{ pengguna_id: "warga-1" }, { buku_id: "buku-1" }],
        }),
      })
    );
    expect(mocks.tx.reservasi.update).toHaveBeenCalledWith({
      where: { id: "reservasi-1" },
      data: {
        status: "kedaluwarsa",
        alasan_batal: "Batas waktu pengambilan telah berakhir.",
      },
    });
    expect(mocks.recordViolation).toHaveBeenCalledOnce();
    expect(mocks.promoteQueue).toHaveBeenCalledWith(
      mocks.tx,
      "buku-1",
      "eksemplar-1"
    );
  });

  it("mencatat pelanggaran, mempromosikan FIFO, dan mengirim sinyal setelah tenggat", async () => {
    const hasil = await prosesKedaluwarsaPengajuan("reservasi-1", "warga-1");

    expect(hasil?.jenis).toBe("kedaluwarsa");
    expect(mocks.tx.reservasi.update).toHaveBeenCalledWith({
      where: { id: "reservasi-1" },
      data: {
        status: "kedaluwarsa",
        alasan_batal: "Batas waktu pengambilan telah berakhir.",
      },
    });
    expect(mocks.recordViolation).toHaveBeenCalledWith(
      mocks.tx,
      expect.objectContaining({
        pengguna_id: "warga-1",
        reservasi_id: "reservasi-1",
      })
    );
    expect(mocks.promoteQueue).toHaveBeenCalledWith(
      mocks.tx,
      "buku-1",
      "eksemplar-1"
    );
    expect(mocks.emitQueuePromotion).toHaveBeenCalledWith(
      "warga-antrean-1",
      "reservasi-antrean-1",
      "eksemplar-1"
    );
    expect(mocks.emitRealtime).toHaveBeenCalledWith(
      expect.objectContaining({ topic: "eksemplar", entity_id: "eksemplar-1" })
    );
    expect(mocks.invalidateCatalog).toHaveBeenCalledOnce();
  });

  it("tidak memproses pengajuan yang belum melewati tenggat atau bukan milik warga", async () => {
    mocks.tx.reservasi.findUnique.mockResolvedValue({
      ...reservasiContoh,
      waktu_tenggat: new Date(Date.now() + 60_000),
    });

    await expect(
      prosesKedaluwarsaPengajuan("reservasi-1", "warga-1")
    ).resolves.toBeNull();
    expect(mocks.tx.reservasi.update).not.toHaveBeenCalled();
    expect(mocks.recordViolation).not.toHaveBeenCalled();
    expect(mocks.invalidateCatalog).not.toHaveBeenCalled();

    mocks.tx.reservasi.findUnique.mockResolvedValue(reservasiContoh);
    await expect(
      prosesKedaluwarsaPengajuan("reservasi-1", "warga-lain")
    ).resolves.toBeNull();
    expect(mocks.tx.reservasi.update).not.toHaveBeenCalled();
  });
});
