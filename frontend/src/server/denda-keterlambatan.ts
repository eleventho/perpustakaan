const MILIDETIK_PER_HARI = 24 * 60 * 60 * 1000;
const pemformatTanggalWIB = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function formatTanggalWIB(date: Date): string {
  const bagian = Object.fromEntries(
    pemformatTanggalWIB
      .formatToParts(date)
      .filter((item) => item.type !== "literal")
      .map((item) => [item.type, item.value])
  );
  return `${bagian.year}-${bagian.month}-${bagian.day}`;
}

function tanggalWIBKeHari(date: Date): number {
  const tanggal = formatTanggalWIB(date);
  return Date.parse(`${tanggal}T00:00:00.000Z`) / MILIDETIK_PER_HARI;
}

export function waktuAwalHariWIB(waktu = new Date()): Date {
  const tanggal = formatTanggalWIB(waktu);
  return new Date(`${tanggal}T00:00:00+07:00`);
}

export function hitungHariTerlambatKalenderWIB(
  tanggalJatuhTempo: Date,
  waktuSekarang = new Date()
): number {
  return Math.max(
    0,
    tanggalWIBKeHari(waktuSekarang) - tanggalWIBKeHari(tanggalJatuhTempo)
  );
}

export function hitungNominalDenda(
  tanggalJatuhTempo: Date,
  tarifPerHari: number,
  waktuSekarang = new Date()
): number {
  return hitungHariTerlambatKalenderWIB(tanggalJatuhTempo, waktuSekarang) * tarifPerHari;
}
