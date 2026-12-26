const ZONA_WIB = "Asia/Jakarta";

export const TANGGAL_MULAI_BUKU_TAMU = "2026-12-25";

export type SesiKunjungan = "pagi" | "siang";
export type StatusOperasional =
  | "belum_dicatat"
  | "mendatang"
  | "belum_ada_kunjungan"
  | "dibuka"
  | "ditutup";

const formatTanggalWib = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_WIB,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const formatJamWib = new Intl.DateTimeFormat("en-GB", {
  timeZone: ZONA_WIB,
  hour: "2-digit",
  hourCycle: "h23",
});

const formatBagianWaktuWib = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONA_WIB,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function bagianTanggal(tanggal: string) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tanggal);
  if (!cocok) return null;

  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  const hari = Number(cocok[3]);
  if (tahun < 1000 || bulan < 1 || bulan > 12 || hari < 1 || hari > 31) {
    return null;
  }

  const ujiTanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (
    ujiTanggal.getUTCFullYear() !== tahun ||
    ujiTanggal.getUTCMonth() !== bulan - 1 ||
    ujiTanggal.getUTCDate() !== hari
  ) {
    return null;
  }

  return { tahun, bulan, hari };
}

export function tanggalValid(tanggal: string): boolean {
  return bagianTanggal(tanggal) !== null;
}

export function bulanValid(bulan: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(bulan) && Number(bulan.slice(0, 4)) >= 1000;
}

export function tanggalDatabase(tanggal: string): Date {
  const bagian = bagianTanggal(tanggal);
  if (!bagian) throw new RangeError("Tanggal operasional tidak valid.");
  return new Date(Date.UTC(bagian.tahun, bagian.bulan - 1, bagian.hari));
}

export function kunciTanggalDatabase(tanggal: Date): string {
  return tanggal.toISOString().slice(0, 10);
}

export function tanggalWibDariWaktu(waktu: Date): string {
  return formatTanggalWib.format(waktu);
}

function bagianWaktu(parts: Intl.DateTimeFormatPart[], jenis: string): number {
  const value = parts.find((part) => part.type === jenis)?.value;
  if (!value) throw new Error(`Bagian waktu ${jenis} tidak tersedia.`);
  return Number(value);
}

export function awalTanggalWib(tanggal: string): Date {
  const bagian = bagianTanggal(tanggal);
  if (!bagian) throw new RangeError("Tanggal operasional tidak valid.");

  const perkiraanUtc = Date.UTC(bagian.tahun, bagian.bulan - 1, bagian.hari);
  const waktuLokal = formatBagianWaktuWib.formatToParts(new Date(perkiraanUtc));
  const lokalSebagaiUtc = Date.UTC(
    bagianWaktu(waktuLokal, "year"),
    bagianWaktu(waktuLokal, "month") - 1,
    bagianWaktu(waktuLokal, "day"),
    bagianWaktu(waktuLokal, "hour"),
    bagianWaktu(waktuLokal, "minute"),
    bagianWaktu(waktuLokal, "second")
  );
  return new Date(perkiraanUtc - (lokalSebagaiUtc - perkiraanUtc));
}

export function rentangTanggalWib(tanggal: string) {
  const mulai = awalTanggalWib(tanggal);
  const sebelum = awalTanggalWib(tambahHari(tanggal, 1));
  return { mulai, sebelum };
}

export function tambahHari(tanggal: string, jumlah: number): string {
  const bagian = bagianTanggal(tanggal);
  if (!bagian || !Number.isInteger(jumlah)) {
    throw new RangeError("Tanggal atau jumlah hari tidak valid.");
  }
  return new Date(Date.UTC(bagian.tahun, bagian.bulan - 1, bagian.hari + jumlah))
    .toISOString()
    .slice(0, 10);
}

export function sesiWibDariWaktu(waktu: Date): SesiKunjungan {
  return Number(formatJamWib.format(waktu)) < 12 ? "pagi" : "siang";
}

export function wargaTercatatPadaTanggal(
  tanggal: string,
  dibuatPada: Date,
  dihapusPada: Date | null
): boolean {
  const { mulai, sebelum } = rentangTanggalWib(tanggal);
  return dibuatPada < sebelum && (!dihapusPada || dihapusPada >= mulai);
}

export function perluPenandaHariTanpaKunjungan(
  tanggal: string,
  hariIni: string,
  jumlahKunjungan: number
): boolean {
  return (
    tanggal >= TANGGAL_MULAI_BUKU_TAMU &&
    tanggal < hariIni &&
    jumlahKunjungan === 0
  );
}

export function statusOperasional(
  tanggal: string,
  hariIni: string,
  jumlahHadir: number,
  adaPenandaTanpaKunjungan = false
): StatusOperasional {
  if (tanggal < TANGGAL_MULAI_BUKU_TAMU) return "belum_dicatat";
  if (tanggal > hariIni) return "mendatang";
  if (tanggal === hariIni) {
    return jumlahHadir > 0 ? "dibuka" : "belum_ada_kunjungan";
  }
  if (jumlahHadir > 0) return "dibuka";
  return adaPenandaTanpaKunjungan ? "ditutup" : "belum_dicatat";
}

export function rentangBulan(bulan: string) {
  if (!bulanValid(bulan)) throw new RangeError("Bulan operasional tidak valid.");
  const [tahun, nomorBulan] = bulan.split("-").map(Number);
  const mulaiKey = `${bulan}-01`;
  const sebelumKey = new Date(Date.UTC(tahun, nomorBulan, 1))
    .toISOString()
    .slice(0, 10);
  return {
    mulai: tanggalDatabase(mulaiKey),
    sebelum: tanggalDatabase(sebelumKey),
    mulaiKey,
    sebelumKey,
  };
}

export function tanggalDalamBulan(bulan: string): string[] {
  if (!bulanValid(bulan)) throw new RangeError("Bulan operasional tidak valid.");
  const [tahun, nomorBulan] = bulan.split("-").map(Number);
  const jumlahHari = new Date(Date.UTC(tahun, nomorBulan, 0)).getUTCDate();
  return Array.from({ length: jumlahHari }, (_, indeks) => {
    const hari = String(indeks + 1).padStart(2, "0");
    return `${bulan}-${hari}`;
  });
}

export function jarakAwalMingguBulan(bulan: string): number {
  if (!bulanValid(bulan)) throw new RangeError("Bulan operasional tidak valid.");
  const [tahun, nomorBulan] = bulan.split("-").map(Number);
  const hariDalamMinggu = new Date(Date.UTC(tahun, nomorBulan - 1, 1)).getUTCDay();
  return (hariDalamMinggu + 6) % 7;
}

export function labelBulan(bulan: string): string {
  if (!bulanValid(bulan)) throw new RangeError("Bulan operasional tidak valid.");
  const [tahun, nomorBulan] = bulan.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(tahun, nomorBulan - 1, 1)));
}

export function labelTanggal(tanggal: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(tanggalDatabase(tanggal));
}

export function bulanDariTanggal(tanggal: string): string {
  if (!tanggalValid(tanggal)) throw new RangeError("Tanggal operasional tidak valid.");
  return tanggal.slice(0, 7);
}

export function bulanBerikutnya(bulan: string, selisih: number): string {
  if (!bulanValid(bulan) || !Number.isInteger(selisih)) {
    throw new RangeError("Bulan atau jumlah bulan tidak valid.");
  }
  const [tahun, nomorBulan] = bulan.split("-").map(Number);
  return new Date(Date.UTC(tahun, nomorBulan - 1 + selisih, 1))
    .toISOString()
    .slice(0, 7);
}

export function jamDanTanggalWib(waktu: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: ZONA_WIB,
  }).format(waktu);
}
