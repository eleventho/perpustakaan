export interface UserLoanItem {
  id: string;
  kode_pinjaman: string;
  buku_id: string;
  slug: string;
  judul: string;
  judul_buku: string;
  penulis: string;
  penulis_buku: string;
  kategori: string;
  cover_url: string;
  kode_barcode: string;
  nomor_induk_eksemplar: string;
  tanggal_pinjam: string;
  jatuh_tempo: string;
  tanggal_jatuh_tempo: string;
  tanggal_kembali?: string | null;
  status: "aktif" | "terlambat" | "kembali" | "perpanjangan_diajukan";
  sisa_hari: number;
  bisa_diperpanjang: boolean;
  alasan_perpanjangan?: string;
  denda_nominal?: number;
}

export interface UserQueueItem {
  id: string;
  buku_id: string;
  slug: string;
  judul: string;
  judul_buku: string;
  penulis: string;
  penulis_buku: string;
  kategori: string;
  cover_url: string;
  jenis: "pengajuan" | "antre";
  kode_reservasi: string;
  kode_antrean?: string | null;
  posisi_antrean?: number | null;
  nomor_antrean?: number | null;
  total_antrean?: number;
  waktu_pengajuan: string;
  waktu_tenggat?: string | null;
  sisa_waktu_teks: string;
  status: "menunggu" | "siap_diambil" | "selesai" | "batal" | "ditolak" | "kedaluwarsa";
  tenggat_teks: string;
  ketersediaan_teks?: string;
  alasan_batal?: string | null;
}

export interface UserFineItem {
  id: string;
  nominal: number;
  jumlah_hari_terlambat: number;
  status: "belum_lunas" | "lunas" | "dibebaskan";
  judul_buku: string;
  created_at: string;
}

export interface PreferensiNotifikasi {
  email_pengajuan_antrean: boolean;
  email_peminjaman_pengembalian: boolean;
  email_denda_pelanggaran: boolean;
  email_pengumuman: boolean;
  email_koleksi_baru: boolean;
  email_aktivitas_literasi: boolean;
}

export const PREFERENSI_NOTIFIKASI_DEFAULT: PreferensiNotifikasi = {
  email_pengajuan_antrean: true,
  email_peminjaman_pengembalian: true,
  email_denda_pelanggaran: true,
  email_pengumuman: false,
  email_koleksi_baru: false,
  email_aktivitas_literasi: false,
};

export interface PelanggaranPengajuanItem {
  id: string;
  tercatat_pada: string;
  kode_reservasi: string;
  judul_buku: string;
}

export interface DendaPelanggaranItem {
  id: string;
  nominal: number;
  jumlah_hari_terlambat: number;
  status: "belum_lunas" | "lunas" | "dibebaskan";
  created_at: string;
  judul_buku: string;
}

export interface DendaBerjalanPelanggaranItem {
  pinjaman_id: string;
  nominal: number;
  jumlah_hari_terlambat: number;
  tanggal_jatuh_tempo: string;
  judul_buku: string;
}
