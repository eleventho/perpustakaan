export const MILIDETIK_PER_24_JAM = 24 * 60 * 60 * 1000;

export function hitungBlokKeterlambatan24Jam(
  tanggalJatuhTempo: Date,
  waktuSekarang = new Date()
): number {
  const terlambatMs = waktuSekarang.getTime() - tanggalJatuhTempo.getTime();
  if (terlambatMs <= 0) return 0;
  return 1 + Math.floor(terlambatMs / MILIDETIK_PER_24_JAM);
}

export function hitungNominalDenda(
  tanggalJatuhTempo: Date,
  tarifPer24Jam: number,
  waktuSekarang = new Date()
): number {
  return (
    hitungBlokKeterlambatan24Jam(tanggalJatuhTempo, waktuSekarang) *
    tarifPer24Jam
  );
}
