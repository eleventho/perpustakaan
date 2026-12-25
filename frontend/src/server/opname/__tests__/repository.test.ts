import { describe, expect, it } from "vitest";
import { hitungRingkasanDetail, mapTemuanToHasil } from "@/server/opname/repository";

describe("opname repository calculations", () => {
  it("maps unverified items to null while active and hilang when finalized", () => {
    expect(mapTemuanToHasil(null, false, false)).toBeNull();
    expect(mapTemuanToHasil(null, false, true)).toBe("hilang");
    expect(mapTemuanToHasil("tersedia", true, false)).toBe("tersedia");
    expect(mapTemuanToHasil("rusak", true, false)).toBe("rusak");
    expect(mapTemuanToHasil("cocok", true, true)).toBe("tersedia");
  });

  it("computes summary counts and status changes accurately", () => {
    const rows = [
      { status_sistem_awal: "tersedia" as const, status_fisik_temuan: "tersedia" as const, sudah_dipindai: true },
      { status_sistem_awal: "tersedia" as const, status_fisik_temuan: "rusak" as const, sudah_dipindai: true },
      { status_sistem_awal: "hilang" as const, status_fisik_temuan: "tersedia" as const, sudah_dipindai: true },
      { status_sistem_awal: "tersedia" as const, status_fisik_temuan: null, sudah_dipindai: false },
    ];

    const activeSummary = hitungRingkasanDetail(rows, false);
    expect(activeSummary.total_eksemplar).toBe(4);
    expect(activeSummary.total_terverifikasi).toBe(3);
    expect(activeSummary.total_belum_terverifikasi).toBe(1);
    expect(activeSummary.total_tersedia).toBe(2);
    expect(activeSummary.total_rusak).toBe(1);
    expect(activeSummary.total_hilang).toBe(0);
    expect(activeSummary.jumlah_perubahan_status).toBe(2);

    const finalizedSummary = hitungRingkasanDetail(rows, true);
    expect(finalizedSummary.total_hilang).toBe(1);
    expect(finalizedSummary.jumlah_perubahan_status).toBe(3);
  });
});
