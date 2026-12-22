const MILIDETIK_PER_24_JAM = 24 * 60 * 60 * 1000;

export interface RincianDendaBerjalan {
  jumlah_hari_terlambat: number;
  nominal: number;
}

export function hitungHariTerlambat24Jam(
  tanggalJatuhTempo: Date,
  waktuSekarang = new Date()
): number {
  const terlambatMs =
    waktuSekarang.getTime() - tanggalJatuhTempo.getTime();
  if (terlambatMs <= 0) return 0;
  return 1 + Math.floor(terlambatMs / MILIDETIK_PER_24_JAM);
}

export function hitungDendaBerjalan(
  tanggalJatuhTempo: Date,
  tarifPer24Jam: number,
  waktuSekarang = new Date()
): RincianDendaBerjalan | null {
  const jumlahHariTerlambat = hitungHariTerlambat24Jam(
    tanggalJatuhTempo,
    waktuSekarang
  );
  if (jumlahHariTerlambat === 0) return null;

  return {
    jumlah_hari_terlambat: jumlahHariTerlambat,
    nominal: jumlahHariTerlambat * tarifPer24Jam,
  };
}

export function hitungNominalDenda(
  tanggalJatuhTempo: Date,
  tarifPer24Jam: number,
  waktuSekarang = new Date()
): number {
  return hitungHariTerlambat24Jam(tanggalJatuhTempo, waktuSekarang) * tarifPer24Jam;
}
