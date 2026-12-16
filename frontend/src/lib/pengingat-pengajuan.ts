const JAM_DALAM_MS = 60 * 60 * 1000;

export type TahapPengingatPengajuan = 18 | 12 | 6;

export function tentukanTahapPengingatPengajuan(
  waktuTenggat: Date,
  sekarang: Date
): TahapPengingatPengajuan | null {
  const sisaJam = (waktuTenggat.getTime() - sekarang.getTime()) / JAM_DALAM_MS;
  if (sisaJam <= 0 || sisaJam > 18) return null;
  if (sisaJam <= 6) return 6;
  if (sisaJam <= 12) return 12;
  return 18;
}
