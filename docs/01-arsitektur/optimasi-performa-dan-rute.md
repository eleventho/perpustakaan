# Arsitektur Performa, Pembagian Rute, dan Optimasi BILIK

Dokumen ini menetapkan standar pembagian rute, strategi rendering, caching, paginasi progresif ala e-commerce, optimasi aset media, dan sinkronisasi realtime pada platform **BILIK**.

---

## 1. Prinsip Pembagian Rute (Public vs Warga vs Admin)

| Segmen Rute | Karakteristik | Strategi Rendering & Data |
| :--- | :--- | :--- |
| **`(public)`** (`/`, `/katalog`, `/pencarian`, `/buku/[slug]`) | Dibaca banyak pengguna, data utama bersifat katalog publik | **Static Shell + Server Cache (`unstable_cache`, tag `katalog`, TTL 60s)** + query kolom minimal (`select`) + **Progressive / Load-More Loading** (render batch awal yang terlihat dulu, muat batch berikutnya saat scroll). |
| **`(warga)`** (`/profil`, `/favorit`, `/notifikasi`) | Spesifik per akun login, harus selalu akurat | **Dynamic Route + `loading.tsx` Skeleton** + **Optimistic UI** pada aksi cepat (favorit, tandai dibaca) + **SSE Realtime (`/api/v1/realtime/stream?konteks=warga`)**. |
| **`(admin)`** (`/admin/**`) | Operasional perpustakaan, butuh data real-time & konsisten | **Dynamic Route + `loading.tsx` Skeleton** + **SSE Realtime (`/api/v1/realtime/stream?konteks=admin`)** + transaksi atomik Prisma + `revalidateTag("katalog")` setelah mutasi stok/buku. |

---

## 2. Strategi Performa Inti

### A. Static Shell Muncul Lebih Dulu (`loading.tsx`)
Setiap grup rute (`(public)`, `(warga)`, `(admin)/admin`) memiliki file `loading.tsx` tersendiri. Saat navigasi berlangsung, kerangka statis (Navbar, Utility Bar, Admin Sidebar, Topbar, Footer) langsung tampil instan sementara data dinamis di-stream.

### B. Server Caching & Invalidasi Terarah (`unstable_cache` + `revalidateTag`)
1. Data katalog publik dan master kategori di-cache di server selama `60` detik dengan tag `"katalog"` dan `"kategori"`.
2. Status favorit personal (`is_favorit`) diambil terpisah hanya jika pengguna memiliki sesi aktif, sehingga cache katalog publik tetap dapat dipakai bersama (*shared cache*).
3. Setiap mutasi yang memengaruhi ketersediaan atau metadata buku (`pengajuan`, `batal`, `konfirmasi-pinjam`, `pengembalian`, `admin/eksemplar`, `admin/buku`, `cron/harian`) memanggil `revalidateTag("katalog")` agar cache publik langsung diperbarui.

### C. Progressive / Windowed Loading (Standar E-Commerce)
1. Halaman katalog dan pencarian tidak mengunduh seluruh ribuan baris sekaligus ke browser.
2. Batch awal (misalnya `12–20` buku pertama yang terlihat di viewport) dirender lebih dulu; batch berikutnya dimuat otomatis saat pengguna menggulir ke bawah (`IntersectionObserver` + paginasi server `/api/v1/katalog?page=...&limit=...`).
3. Daftar panjang di sisi Admin (riwayat transaksi, audit log, data warga) wajib menggunakan filter dan paginasi server.

### D. Optimasi Gambar & Aset Media
1. Konfigurasi `next.config.ts` mengaktifkan `formats: ["image/avif", "image/webp"]`.
2. Seluruh sampul buku wajib melalui `<BookCover />` (rasio `2:3`) dan avatar melalui `<UserAvatar />` (rasio `1:1`) dengan atribut `sizes` responsif agar browser tidak mengunduh gambar berukuran penuh untuk thumbnail kecil.
3. Screenshot debug dan file kosong yang tidak dipakai wajib dibersihkan dari root repositori.

### E. Koneksi Database Supabase (Pooler)
- `DATABASE_URL` untuk runtime aplikasi disarankan menggunakan **Transaction Mode Pooler (`:6543?pgbouncer=true&connection_limit=5`)** agar tidak terkena batas `EMAXCONNSESSION (pool_size: 15)` pada Session Mode (`:5432`).
- `DIRECT_URL` tetap menggunakan koneksi langsung (`:5432`) khusus untuk migrasi Prisma (`db push` / `migrate`).

### F. Realtime yang Aman (Server-Mediated SSE + Supabase Setup)
- Karena BILIK memakai cookie sesi custom (`bilik_session`), event privat (`notifikasi`, `pinjaman`, `reservasi`, `ajuan_perpanjangan`, `denda`) disalurkan melalui SSE terautentikasi (`/api/v1/realtime/stream`) dengan isolasi `pengguna_id` dan `target_peran`.
- `supabase_realtime` publication & `REPLICA IDENTITY FULL` aktif di Supabase dengan `ENABLE ROW LEVEL SECURITY` pada seluruh tabel privat.
