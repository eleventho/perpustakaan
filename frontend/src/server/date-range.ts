const OFFSET_JAKARTA = "+07:00";

function tanggalValid(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function buatRentangTanggalJakarta(dari: string | null, sampai: string | null) {
  if (
    (dari !== null && !tanggalValid(dari)) ||
    (sampai !== null && !tanggalValid(sampai)) ||
    (dari !== null && sampai !== null && dari > sampai)
  ) {
    return null;
  }

  return {
    mulai: dari ? new Date(`${dari}T00:00:00${OFFSET_JAKARTA}`) : null,
    selesaiEksklusif: sampai
      ? new Date(new Date(`${sampai}T00:00:00${OFFSET_JAKARTA}`).getTime() + 24 * 60 * 60 * 1000)
      : null,
  };
}
