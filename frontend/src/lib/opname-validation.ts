import { z } from "zod";
import type { OpnameStatus } from "@/types/opname";

export const buatSesiOpnameSchema = z.object({
  judul: z
    .string()
    .trim()
    .min(3, "Judul sesi minimal 3 karakter.")
    .max(120, "Judul sesi maksimal 120 karakter."),
  kode_akses: z
    .string()
    .trim()
    .min(4, "Kode akses minimal 4 karakter.")
    .max(32, "Kode akses maksimal 32 karakter."),
});

export const verifikasiKodeAksesSchema = z.object({
  kode_akses: z
    .string()
    .trim()
    .min(4, "Kode akses minimal 4 karakter.")
    .max(32, "Kode akses maksimal 32 karakter."),
  aksi: z.enum(["buka", "keluar"]).default("buka"),
});

export const pindaiOpnameSchema = z.object({
  kode_barcode: z.string().min(1, "QR Code eksemplar wajib diisi."),
  kondisi: z.enum(["tersedia", "rusak"]),
  konfirmasi_perubahan: z.boolean().optional().default(false),
  kondisi_sebelumnya: z.enum(["tersedia", "rusak"]).optional(),
}).superRefine((data, ctx) => {
  if (data.konfirmasi_perubahan && !data.kondisi_sebelumnya) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["kondisi_sebelumnya"],
      message: "Kondisi awal diperlukan untuk mengonfirmasi perubahan.",
    });
  }
  if (
    data.konfirmasi_perubahan &&
    data.kondisi_sebelumnya === data.kondisi
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["kondisi_sebelumnya"],
      message: "Kondisi baru harus berbeda dari kondisi sebelumnya.",
    });
  }
});

export const batalkanVerifikasiOpnameSchema = z.object({
  detail_ids: z
    .array(z.string().uuid())
    .min(1, "Pilih minimal satu eksemplar terverifikasi.")
    .max(1000, "Pembatalan dibatasi maksimal 1.000 eksemplar sekaligus.")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Daftar eksemplar tidak boleh berulang.",
    }),
});

export const selesaiOpnameSchema = z.object({
  kode_akses: z
    .string()
    .trim()
    .min(4, "Kode akses minimal 4 karakter.")
    .max(32, "Kode akses maksimal 32 karakter.")
    .optional()
    .default(""),
});

export const konfirmasiOpnameSchema = z.object({
  kode_akses: z
    .string()
    .trim()
    .min(4, "Kode akses minimal 4 karakter.")
    .max(32, "Kode akses maksimal 32 karakter.")
    .optional()
    .default(""),
  pesan_commit: z
    .string()
    .trim()
    .max(300, "Catatan konfirmasi maksimal 300 karakter.")
    .optional(),
});

export const batalOpnameSchema = z.object({
  kode_akses: z
    .string()
    .trim()
    .min(4, "Kode akses minimal 4 karakter.")
    .max(32, "Kode akses maksimal 32 karakter.")
    .optional()
    .default(""),
  alasan_batal: z
    .string()
    .trim()
    .max(300, "Alasan pembatalan maksimal 300 karakter.")
    .optional(),
});

export function normalizeOpnameStatus(status: string): OpnameStatus {
  if (status === "berjalan" || status === "draf") return "berlangsung";
  if (status === "selesai_commit") return "dikonfirmasi";
  if (
    status === "berlangsung" ||
    status === "menunggu_konfirmasi" ||
    status === "dikonfirmasi" ||
    status === "dibatalkan"
  ) {
    return status;
  }
  return "berlangsung";
}

export function isLikelyIsbn(raw: string): boolean {
  const compact = raw.replace(/[-\s]/g, "").toUpperCase();
  if (/^97[89]\d{10}$/.test(compact)) return true;
  if (/^\d{9}[\dX]$/.test(compact)) return true;
  return false;
}

export function isBilikInventoryBarcode(raw: string): boolean {
  if (!raw || isLikelyIsbn(raw)) return false;
  return /^[A-Za-z]{2,6}-\d{2,}(?:-[A-Za-z0-9]+)*$/.test(raw);
}

export const OPNAME_STATUS_LABEL: Record<OpnameStatus, string> = {
  berlangsung: "Berlangsung",
  menunggu_konfirmasi: "Menunggu Konfirmasi",
  dikonfirmasi: "Dikonfirmasi",
  dibatalkan: "Dibatalkan",
};

export const KONDISI_ITEM_LABEL: Record<string, string> = {
  tersedia: "Tersedia",
  cocok: "Tersedia",
  direservasi: "Direservasi",
  dipinjam: "Dipinjam",
  rusak: "Rusak",
  hilang: "Hilang",
  salah_lokasi: "Tersedia",
};
