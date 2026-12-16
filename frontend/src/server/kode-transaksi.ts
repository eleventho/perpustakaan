import { randomBytes } from "node:crypto";

type AwalanKodeTransaksi = "ANT" | "RSV" | "PNJ";

function tanggalWIB(tanggal: Date): string {
  const bagianTanggal = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(tanggal);
  const nilaiBagian = (tipe: Intl.DateTimeFormatPartTypes) =>
    bagianTanggal.find((bagian) => bagian.type === tipe)?.value;
  const tahun = nilaiBagian("year");
  const bulan = nilaiBagian("month");
  const hari = nilaiBagian("day");

  if (!tahun || !bulan || !hari) {
    throw new Error("Gagal membentuk tanggal kode transaksi.");
  }

  return `${tahun}${bulan}${hari}`;
}

export function buatKodeTransaksi(
  awalan: AwalanKodeTransaksi,
  tanggal = new Date()
): string {
  return `${awalan}-${tanggalWIB(tanggal)}-${randomBytes(12).toString("hex").toUpperCase()}`;
}

export function buatKodeTransaksiHistoris(
  awalan: "ANT" | "PNJ",
  tanggal: Date,
  id: string
): string {
  const sufiks = id.replace(/-/g, "").toUpperCase();
  if (!/^[A-F0-9]{32}$/.test(sufiks)) {
    throw new Error("ID transaksi historis tidak valid.");
  }

  return `${awalan}-${tanggalWIB(tanggal)}-${sufiks.slice(0, 24)}`;
}
