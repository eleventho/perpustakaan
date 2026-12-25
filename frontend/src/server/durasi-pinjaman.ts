import { z } from "zod";

export const durasiHariReservasiSchema = z
  .number()
  .int()
  .min(1)
  .max(14)
  .default(7);

export const durasiHariKonfirmasiSchema = z
  .number()
  .int()
  .min(1)
  .max(30)
  .optional();

export function tentukanDurasiHariPinjaman({
  durasi_hari_disetujui,
  durasi_hari_diminta,
  durasi_standar_hari,
}: {
  durasi_hari_disetujui: number | undefined;
  durasi_hari_diminta: number | null;
  durasi_standar_hari: number;
}): number {
  return durasi_hari_disetujui ?? durasi_hari_diminta ?? durasi_standar_hari;
}
