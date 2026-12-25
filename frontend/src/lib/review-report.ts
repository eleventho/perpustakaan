export type AlasanLaporanKey =
  | "kata_kasar"
  | "konten_tidak_pantas"
  | "spoiler"
  | "tidak_relevan"
  | "spam"
  | "privasi"
  | "lainnya";

export type StatusLaporanKey = "menunggu" | "selesai" | "ditolak";

export const ALASAN_LAPORAN_OPTIONS: Array<{
  value: AlasanLaporanKey;
  label: string;
  shortLabel: string;
}> = [
  {
    value: "kata_kasar",
    label: "Ulasan berisi kata-kata kasar, menghina, atau tidak sopan",
    shortLabel: "Kata kasar / menghina",
  },
  {
    value: "konten_tidak_pantas",
    label: "Ulasan berisi konten pornografi, asusila, atau vulgar",
    shortLabel: "Konten tidak pantas",
  },
  {
    value: "spoiler",
    label: "Ulasan membocorkan jalan cerita penting buku (spoiler)",
    shortLabel: "Spoiler cerita buku",
  },
  {
    value: "tidak_relevan",
    label: "Ulasan tidak sesuai dengan buku terkait",
    shortLabel: "Tidak sesuai dengan buku",
  },
  {
    value: "spam",
    label: "Ulasan spam, iklan, atau komentar tidak relevan",
    shortLabel: "Spam / iklan",
  },
  {
    value: "privasi",
    label: "Ulasan menyebarkan informasi pribadi orang lain (no. HP, alamat, dll)",
    shortLabel: "Menyebarkan data pribadi",
  },
  {
    value: "lainnya",
    label: "Alasan lainnya",
    shortLabel: "Alasan lainnya",
  },
];

export const ALASAN_LAPORAN_LABEL_MAP: Record<AlasanLaporanKey, string> =
  Object.fromEntries(
    ALASAN_LAPORAN_OPTIONS.map((item) => [item.value, item.shortLabel])
  ) as Record<AlasanLaporanKey, string>;

export function formatKodeLaporan(id: string, createdAt: string | Date): string {
  const date = typeof createdAt === "string" ? new Date(createdAt) : createdAt;
  const yyyymmdd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(date)
    .replace(/-/g, "");
  const suffix = id.slice(0, 4).toUpperCase();
  return `#RPT-${yyyymmdd}-${suffix}`;
}
