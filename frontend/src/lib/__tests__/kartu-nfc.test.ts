import { describe, expect, it } from "vitest";
import {
  ambilTokenNfc,
  buatPesanTokenNfc,
  TIPE_MEDIA_TOKEN_NFC,
} from "../kartu-nfc";

function rekamanNfc(recordType: string, mediaType: string, nilai: string) {
  const bytes = new TextEncoder().encode(nilai);
  return {
    recordType,
    mediaType,
    data: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
  };
}

describe("token kartu NFC BILIK", () => {
  it("membentuk record NDEF MIME khusus untuk token", () => {
    expect(buatPesanTokenNfc("8F17A8B2-508D-40D8-9BD4-4C9B7F45A2B1")).toEqual({
      records: [
        {
          recordType: "mime",
          mediaType: TIPE_MEDIA_TOKEN_NFC,
          data: "8F17A8B2-508D-40D8-9BD4-4C9B7F45A2B1",
        },
      ],
    });
  });

  it("membaca token BILIK yang valid dan menormalkannya", () => {
    const token = "8F17A8B2-508D-40D8-9BD4-4C9B7F45A2B1";

    expect(
      ambilTokenNfc([
        rekamanNfc("mime", TIPE_MEDIA_TOKEN_NFC, token),
      ])
    ).toBe(token.toLowerCase());
  });

  it("menolak record umum dan token yang bukan UUID", () => {
    expect(
      ambilTokenNfc([
        rekamanNfc("text", TIPE_MEDIA_TOKEN_NFC, "8f17a8b2"),
      ])
    ).toBeNull();
    expect(
      ambilTokenNfc([
        rekamanNfc("mime", TIPE_MEDIA_TOKEN_NFC, "bukan-token"),
      ])
    ).toBeNull();
  });
});
