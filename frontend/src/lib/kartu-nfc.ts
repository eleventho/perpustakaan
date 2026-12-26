export const TIPE_MEDIA_TOKEN_NFC = "application/vnd.bilik.kartu-nfc";

const POLA_TOKEN_NFC =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function buatPesanTokenNfc(token: string) {
  return {
    records: [
      {
        recordType: "mime" as const,
        mediaType: TIPE_MEDIA_TOKEN_NFC,
        data: token,
      },
    ],
  };
}

export function ambilTokenNfc(
  records: readonly BilikNDEFRecord[]
): string | null {
  const record = records.find(
    (item) =>
      item.recordType === "mime" &&
      item.mediaType === TIPE_MEDIA_TOKEN_NFC &&
      item.data
  );
  if (!record?.data) return null;

  const bytes = new Uint8Array(
    record.data.buffer,
    record.data.byteOffset,
    record.data.byteLength
  );
  const token = new TextDecoder().decode(bytes).trim();
  return POLA_TOKEN_NFC.test(token) ? token.toLowerCase() : null;
}
