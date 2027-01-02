export interface BookItem {
  id: string;
  slug: string;
  judul: string;
  penulis: string;
  penerbit?: string;
  tahun?: number;
  isbn?: string | null;
  nomor_panggil?: string;
  kode_ddc?: string | null;
  sinopsis?: string;
  kategori_id: string;
  kategori_nama: string;
  kategori_slug?: string;
  cover_url?: string | null;
  cover_path?: string | null;
  total_eksemplar: number;
  eksemplar_tersedia: number;
  eksemplar_direservasi?: number;
  jumlah_antrean?: number;
  maks_antrean?: number;
  rating_rata?: number;
  rating?: number;
  jumlah_ulasan?: number;
  is_favorit?: boolean;
}

export interface CategoryItem {
  id: string;
  nama: string;
  slug: string;
  jumlah_judul: number;
}

export interface ReviewItem {
  id: string;
  pengguna_id: string;
  nama_pengulas: string;
  foto_pengulas?: string | null;
  kelas_atau_unit: string;
  rating: number;
  komentar: string;
  tanggal: string;
}

export interface CopyItem {
  id: string;
  kode_barcode: string;
  lokasi_rak: string;
  status: "tersedia" | "direservasi" | "dipinjam" | "rusak" | "hilang";
}

export interface BookDetailItem extends BookItem {
  posisi_antrean_user?: number | null;
  eksemplar: CopyItem[];
  ulasan: ReviewItem[];
}
