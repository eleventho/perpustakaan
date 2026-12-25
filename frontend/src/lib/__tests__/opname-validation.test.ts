import { describe, expect, it } from "vitest";
import {
  batalOpnameSchema,
  buatSesiOpnameSchema,
  konfirmasiOpnameSchema,
  isBilikInventoryBarcode,
  isLikelyIsbn,
  normalizeBarcode,
  normalizeOpnameStatus,
  selesaiOpnameSchema,
} from "@/lib/opname-validation";

describe("opname-validation", () => {
  it("normalizes barcodes to uppercase trimmed strings", () => {
    expect(normalizeBarcode("  bk-0001  ")).toBe("BK-0001");
    expect(normalizeBarcode("bk-1030-a")).toBe("BK-1030-A");
  });

  it("detects ISBN-13 and ISBN-10 properly", () => {
    expect(isLikelyIsbn("9786020324784")).toBe(true);
    expect(isLikelyIsbn("978-602-03-2478-4")).toBe(true);
    expect(isLikelyIsbn("9791234567890")).toBe(true);
    expect(isLikelyIsbn("0306406152")).toBe(true);
    expect(isLikelyIsbn("080442957X")).toBe(true);
    expect(isLikelyIsbn("BK-0001")).toBe(false);
  });

  it("accepts internal BILIK barcodes and rejects ISBN/foreign QR", () => {
    expect(isBilikInventoryBarcode("BK-0001")).toBe(true);
    expect(isBilikInventoryBarcode("bk-1030")).toBe(true);
    expect(isBilikInventoryBarcode("INV-2026-01")).toBe(true);
    expect(isBilikInventoryBarcode("9786020324784")).toBe(false);
    expect(isBilikInventoryBarcode("978-602-03-2478-4")).toBe(false);
    expect(isBilikInventoryBarcode("https://example.com/qr")).toBe(false);
    expect(isBilikInventoryBarcode("")).toBe(false);
  });

  it("normalizes legacy and canonical opname statuses", () => {
    expect(normalizeOpnameStatus("berjalan")).toBe("berlangsung");
    expect(normalizeOpnameStatus("draf")).toBe("berlangsung");
    expect(normalizeOpnameStatus("selesai_commit")).toBe("dikonfirmasi");
    expect(normalizeOpnameStatus("berlangsung")).toBe("berlangsung");
    expect(normalizeOpnameStatus("menunggu_konfirmasi")).toBe("menunggu_konfirmasi");
    expect(normalizeOpnameStatus("dikonfirmasi")).toBe("dikonfirmasi");
    expect(normalizeOpnameStatus("dibatalkan")).toBe("dibatalkan");
  });

  it("allows legacy-session actions without a code but still requires one for new sessions", () => {
    expect(selesaiOpnameSchema.safeParse({}).success).toBe(true);
    expect(konfirmasiOpnameSchema.safeParse({}).success).toBe(true);
    expect(batalOpnameSchema.safeParse({}).success).toBe(true);
    expect(
      buatSesiOpnameSchema.safeParse({ judul: "Opname lama" }).success
    ).toBe(false);
  });
});
