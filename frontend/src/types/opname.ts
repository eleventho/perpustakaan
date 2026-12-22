export type OpnameStatus =
  | "berlangsung"
  | "menunggu_konfirmasi"
  | "dikonfirmasi"
  | "dibatalkan";

export type OpnameKondisiScan = "tersedia" | "rusak";

export type OpnameHasilAkhir = "tersedia" | "rusak" | "hilang";

export interface OpnameRingkasan {
  total_eksemplar: number;
  total_terverifikasi: number;
  total_belum_terverifikasi: number;
  total_tersedia: number;
  total_rusak: number;
  total_hilang: number;
  jumlah_perubahan_status: number;
}

export interface OpnameDetailItem {
  id: string;
  eksemplar_id: string;
  kode_barcode: string;
  buku_id: string;
  judul_buku: string;
  penulis_buku: string;
  cover_url: string;
  lokasi_rak: string;
  status_sistem_awal: string;
  status_fisik_temuan: OpnameHasilAkhir | null;
  sudah_dipindai: boolean;
  dipindai_oleh_id: string | null;
  dipindai_oleh_nama: string | null;
  dipindai_pada: string | null;
}

export interface OpnameSesiSummary {
  id: string;
  kode_sesi: string;
  judul: string;
  status: OpnameStatus;
  raw_status: string;
  petugas_id: string;
  petugas_nama: string;
  dikonfirmasi_oleh_nama: string | null;
  dibatalkan_oleh_nama: string | null;
  alasan_batal: string | null;
  pesan_commit: string | null;
  punya_kode_akses: boolean;
  dibuat_pada: string;
  dimulai_pada: string;
  diselesaikan_pada: string | null;
  dikonfirmasi_pada: string | null;
  dibatalkan_pada: string | null;
  ringkasan: OpnameRingkasan;
}

export interface OpnameSesiDetail extends OpnameSesiSummary {
  detail: OpnameDetailItem[];
}

export interface OpnameLastScan {
  id: string;
  kode_barcode: string;
  judul_buku: string;
  penulis_buku: string;
  cover_url: string;
  kondisi: OpnameKondisiScan;
  admin_nama: string;
  dipindai_pada: string;
  total_terverifikasi: number;
}

export interface OpnamePrasyaratResult {
  dapat_dimulai: boolean;
  jumlah_peminjaman_aktif: number;
}
