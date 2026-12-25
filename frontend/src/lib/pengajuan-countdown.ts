export function formatHitungMundur(
  waktuTenggat: string,
  sekarang = Date.now()
): string {
  const tenggatMs = Date.parse(waktuTenggat);
  if (Number.isNaN(tenggatMs)) {
    throw new RangeError("Waktu tenggat harus berupa tanggal ISO yang valid.");
  }

  const sisaDetik = Math.max(0, Math.floor((tenggatMs - sekarang) / 1000));
  const jam = Math.floor(sisaDetik / 3600);
  const menit = Math.floor((sisaDetik % 3600) / 60);
  const detik = sisaDetik % 60;

  return [jam, menit, detik]
    .map((nilai) => String(nilai).padStart(2, "0"))
    .join(":");
}
