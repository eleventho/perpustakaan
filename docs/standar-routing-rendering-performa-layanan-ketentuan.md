# BILIK — Standar Routing, Rendering, Performa, Optimasi Aset, dan Halaman Layanan & Ketentuan

Dokumen ini mencatat hasil audit dan implementasi arsitektur routing, strategi rendering, cache, paginasi katalog berbasis cursor, optimasi aset, dan halaman mandiri **Layanan & Ketentuan**.

---

## 1. Inventaris Route Aktual & Matriks Audit (`Pagination.md`)

| Kelompok | Route | Layout | Initial Shell | Initial Data & Batch | Deferred Data / Pagination | Strategi Rendering & Cache |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Public Storefront** | `/` | Header + UtilityBar + Footer + MobileNav | Header, BannerCarousel, CategoryChips, Footer | `Pilihan untuk Anda` (6 buku tersedia) & `Lainnya` (batch awal maks 48, 6 kolom × 8 baris) | Batch `Lainnya` berikutnya via tombol **Muat Lebih Banyak** (`cursor` + `exclude`) | Section-level `<Suspense>` + `unstable_cache` (60s, tag `katalog`), tanpa section *Buku Terkini*. |
| **Public Storefront** | `/katalog` | Header + UtilityBar + Footer + MobileNav | Breadcrumb, Filter sidebar, Search bar | 12 buku pertama dari server (SSR) | Batch berikutnya via `IntersectionObserver` + tombol **Muat Lebih Banyak** (`cursor`) | Server Component + client `CatalogExplorer` + URL `searchParams`. |
| **Public Storefront** | `/buku/[slug]`, `/pencarian` | Header + UtilityBar + Footer + MobileNav | Header, kerangka detail/hasil | Detail 1 buku / hasil pencarian | Ulasan & rekomendasi terbatas | Dynamic / cached metadata. |
| **Public Standalone** | `/layanan-dan-ketentuan` | Layout mandiri **tanpa** Header/Footer publik; tombol **Kembali ke Beranda** di kiri atas | Header mandiri + Hero + Daftar Isi | Statis (0 query DB) | Filter FAQ client-side | `force-static` (`(standalone)/layanan-dan-ketentuan/page.tsx`). |
| **Public Info** | `/tentang`, `/tentang-pengembang` | Header + UtilityBar + Footer + MobileNav | Seluruh konten statis | Statis (0 query DB) | Tidak ada | `force-static`. |
| **Authentication** | `/masuk` | Layout minimal autentikasi | Form login | Tidak ada | Tidak ada | Dynamic per request, `no-store`. |
| **Warga** | `/profil` | Header + UtilityBar + Footer + MobileNav + `loading.tsx` | ProfileBanner + ProfileSidebar | Tab default `dashboard` hanya memuat `/api/v1/pinjaman/saya` | Tab `favorit` dimuat on-demand saat tab dibuka; tab `data-pribadi`/`pengaturan`/`blokir` instan | Dynamic per pengguna + SSE Realtime (`konteks=warga`). |
| **Warga** | `/favorit`, `/notifikasi` | Header + UtilityBar + Footer + MobileNav + `loading.tsx` | Shell & judul halaman | Daftar favorit / 40 notifikasi terbaru | Realtime update | Dynamic per pengguna + Optimistic UI + SSE (`konteks=warga`). |
| **Admin & Super Admin** | `/admin`, `/admin/sirkulasi`, `/admin/peminjaman`, `/admin/reservasi`, `/admin/eksemplar`, `/admin/pengguna`, `/admin/audit-log`, `/admin/laporan`, `/admin/notifikasi`, `/admin/denda`, `/admin/buku`, `/admin/stock-opname`, `/admin/literasi`, `/admin/manajemen-admin`, `/admin/pengaturan` | `(admin)/layout.tsx` (Sidebar + Topbar) + `loading.tsx` | AdminSidebar + AdminTopbar + Skeleton | Ringkasan / halaman 1 (`25` baris untuk `audit-log`, `eksemplar`, `pengguna`) | Cursor pagination (`audit-log` tombol **Muat Lebih Banyak**) & offset pagination (`eksemplar`, `pengguna`) | Dynamic permission-aware + SSE (`konteks=admin`) + `revalidateTag("katalog")` setelah mutasi stok/buku. |

---

## 2. Caching, Server-Side Search & Cursor Pagination

1. **Public Catalog Cache (`src/server/catalog.ts`):**
   - `getCachedPublicCatalogRaw()` menggunakan `unstable_cache` (key `["bilik-public-catalog"]`, `revalidate: 60`, `tags: ["katalog"]`) dengan `select` kolom ringkas (tanpa `sinopsis` pada daftar kartu).
   - `invalidateCatalogCache()` dipanggil pada mutasi yang memengaruhi ketersediaan (`reservasi/pengajuan`, `reservasi/[id]/batal`, `admin/sirkulasi/konfirmasi-pinjam`, `admin/sirkulasi/pengembalian`, `admin/eksemplar`, `cron/harian`).
2. **Server-Side Filtering & Cursor Pagination (`getPaginatedCatalog` & `GET /api/v1/katalog`):**
   - Parameter `q`, `kategori`, `penulis`, `tersedia`, `sort`, `cursor`, dan `limit` (default `12`, maks `48`) diproses langsung di PostgreSQL melalui Prisma.
   - Menggunakan pola `take: limit + 1`, `cursor: { id }`, `skip: 1`, serta ordering deterministik dengan tie-breaker unik `id` agar item tidak ganda atau terlewat.
3. **Progressive Loading (`CatalogExplorer`):**
   - `12` buku pertama dirender di server (SSR) agar konten langsung tampil tanpa client waterfall.
   - Batch berikutnya dimuat otomatis melalui `IntersectionObserver` dan juga tersedia tombol **Muat Lebih Banyak** yang aksesibel dengan keyboard.

---

## 3. SEO & Isolasi Route Privat
- [robots.ts](file:///c:/Users/pcbaz/Desktop/Muhammad-Choerul-Akbar/Lainnya/Proyek/TEFA/Software%20as%20a%20Service/Perpustakaan/frontend/src/app/robots.ts): Mengizinkan indeks pada `/`, `/katalog`, `/buku/`, `/layanan-dan-ketentuan`, `/tentang`, `/tentang-pengembang`, dan memblokir `/admin`, `/profil`, `/favorit`, `/notifikasi`, `/masuk`, `/api`.
- [sitemap.ts](file:///c:/Users/pcbaz/Desktop/Muhammad-Choerul-Akbar/Lainnya/Proyek/TEFA/Software%20as%20a%20Service/Perpustakaan/frontend/src/app/sitemap.ts): Menyertakan seluruh rute publik statis dan daftar buku publik.

---

## 4. Aset & Pembersihan
- Menghapus screenshot debug tidak terpakai di root: `frontend-live-view.png` (`495 KB`) dan `HalamanPeminjaman.png` (`461 KB`).
- Mengompresi PNG > `400 KB` di `frontend/public/images/` menggunakan `sharp` (total penghematan `26.9 MB`) dan mempertahankan `images.formats: ["image/avif", "image/webp"]` di `next.config.ts`.
