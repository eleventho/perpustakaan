const JAM_DALAM_MS = 60 * 60 * 1000;

export type TahapPengingatPengajuan = 18 | 12 | 6;

export function tentukanTahapPengingatPengajuan(
  waktuTenggat: Date,
  sekarang: Date,
  waktuMulai: Date
): TahapPengingatPengajuan | null {
  const sisaJam = (waktuTenggat.getTime() - sekarang.getTime()) / JAM_DALAM_MS;
  if (sisaJam <= 0 || sisaJam > 18) return null;

  const tahap = sisaJam <= 6 ? 6 : sisaJam <= 12 ? 12 : 18;
  const durasiPengajuanJam =
    (waktuTenggat.getTime() - waktuMulai.getTime()) / JAM_DALAM_MS;

  return durasiPengajuanJam >= tahap ? tahap : null;
}
