# THE NEW DESIGN SYSTEM - BILIK (SMK TI BAZMA)

Dokumen ini adalah **panduan acuan tunggal (Single Source of Truth)** untuk perombakan dan standarisasi menyeluruh antarmuka **BILIK (Perpustakaan Digital SMK TI BAZMA)**, menggabungkan:
1. Hasil audit visual langsung terhadap website resmi **`smktibazma.sch.id`**.
2. Aturan bisnis & terminologi baku perpustakaan di `AGENTS.md` dan `docs/01-arsitektur/`.
3. Hasil audit komponen nyata di seluruh `frontend/src/components/` dan `frontend/src/app/`.

---

## 1. Prinsip Utama & Penyesuaian Domain (Wajib Dipatuhi)

1. **Bukan E-Commerce, Melainkan Perpustakaan Sekolah:**
   - **Dilarang** memakai istilah jual-beli seperti `+ Keranjang`, `Checkout`, `CartDrawer`, `Wishlist`, atau `Booking` / `Dibooking`.
   - Gunakan istilah resmi BILIK: **Ajukan Peminjaman**, **Masuk Antrean** (FIFO), **Pengajuan Peminjaman**, **Direservasi**, **Favorit**, dan **Ringkasan Aktivitas** (`ReservationPopover`).
2. **Perombakan Menyeluruh Berbasis Token & Komponen Sentral:**
   - Seluruh warna, radius, bayangan, dan durasi transisi didefinisikan terpusat di `frontend/src/app/globals.css`.
   - Halaman baru maupun pembaruan halaman lama **wajib** memakai komponen bersama dari `src/components/ui/`, `src/components/media/`, `src/components/layout/`, dan `src/components/admin/` dengan menyesuaikan `variant` / `size` / props, bukan membuat ulang style tombol, kartu, atau tabel secara manual.
3. **Breakpoint Tunggal Responsif (`768px` / `md:`):**
   - **Mobile (`< 768px`):** `MobileNav` (`Home | Pencarian | Favorit | Akun`), header fullscreen dengan panah kembali (`<-`) di pojok kiri atas, daftar konten penuh tanpa border kotak luar bertumpuk (`divide-y`), serta target sentuh minimal `44px x 44px`.
   - **Tablet & Desktop (`>= 768px`):** `UtilityBar` + `Header` sticky glassmorphism + `Footer`, kontainer card (`rounded-lg`), dialog terpusat, dan seluruh tombol melayang mobile disembunyikan (`md:hidden`) agar tidak bertabrakan dengan header.

---

## 2. Audit Fondasi Visual (Kondisi Saat Ini vs Target `smktibazma.sch.id`)

### 2.1 Palet Warna Brand (`globals.css`)
| Token | Nilai | Status Audit | Penggunaan |
| :--- | :--- | :--- | :--- |
| `--primary` | `#132B6D` | Sinkron | Header/UtilityBar, CTA utama, aksen aktif |
| `--primary-hover` | `#0F2159` | Sinkron | Hover tombol utama |
| `--primary-active` | `#0A1840` | Sinkron | Active/pressed tombol utama |
| `--primary-soft` | `#EBF0FB` | Sinkron | Surface tint, highlight menu, badge soft |
| `--background` | `#FFFFFF` | Sinkron | Latar halaman utama |
| `--card` | `#FFFFFF` | Sinkron | Permukaan kartu, popover, modal |
| `--muted` | `#F5F5F5` | Sinkron | Latar sekunder & disabled state |
| `--foreground` | `#0A0A0A` | Sinkron | Teks judul & isi utama |
| `--muted-foreground` | `#737373` | Sinkron | Teks sekunder, tanggal, metadata |
| `--border` | `#E5E5E5` | Sinkron | Garis pemisah tipis |
| `--header-bg` | `rgba(255, 255, 255, 0.9)` | Baru (Target) | Latar sticky header glassmorphism tipis |
| `--destructive` | `#E40014` | Sinkron | Aksi hapus, denda, stok habis |
| `--success-bg` / `fg` | `#E6F4EA` / `#1B6B3A` | Sinkron | Status tersedia / tepat waktu |
| `--warning-bg` / `fg` | `#FFF1DB` / `#8A4B00` | Sinkron | Perhatian, antrean menunggu |
| `--danger-bg` / `fg` | `#FDEBEC` / `#B3141B` | Sinkron | Terlambat, stok habis, diblokir |

### 2.2 Sistem Tipografi (Mobile vs Tablet & Desktop)
- **Font Utama:** `Plus Jakarta Sans`
- **Font Aksen Hero (Opsional):** `Familjen Grotesk`
- **Font Teknis/Kode:** `Geist Mono`

| Elemen | Font | Mobile (`< 768px`) | Tablet & Desktop (`>= 768px`) | Bobot | Catatan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **H1 (Judul Utama)** | `Plus Jakarta Sans` | `20px - 22px` | `30px` | `700` | `leading-tight` (rapat) |
| **H2 (Hero Besar)** | `Familjen Grotesk` | `24px - 30px` | `30px - 48px` | `700` | Hero / landing section |
| **H2 (Standar)** | `Plus Jakarta Sans` | `18px` | `24px - 36px` | `700` | Judul section utama |
| **H3** | `Plus Jakarta Sans` | `15px - 16px` | `16px - 20px` | `700` | Judul kartu & sub-judul |
| **H4** | `Plus Jakarta Sans` | `14px - 15px` | `18px` | `700` | Sub-section |
| **Body Default** | `Plus Jakarta Sans` | `14px - 15px` | `16px` | `400` | Teks konten utama |
| **Body Secondary** | `Plus Jakarta Sans` | `13px - 14px` | `14px` | `400` | Deskripsi & sinopsis |
| **Header (Judul/Brand)** | `Plus Jakarta Sans` | `16px - 18px` | `22px` (brand) | `700` | Header mobile / logo desktop |
| **Navigasi** | `Plus Jakarta Sans` | `12px` (Bottom Nav) | `13px` | `600` | Menu atas & bawah |
| **Footer** | `Plus Jakarta Sans` | Tersembunyi (`desktopOnly`) | `12px - 14px` | `400 - 600` | Kolom footer desktop |
| **Tombol Utama** | `Plus Jakarta Sans` | `13px - 14px` | `14px` | `500 - 600` | Tinggi minimal `44px` di mobile |
| **Micro / Kode / Badge** | `Plus Jakarta Sans` / `Geist Mono` | `11px - 12px` | `10px - 12px` | `400 - 600` | NIS, kode eksemplar, caption |

### 2.3 Shape, Elevasi, & Transisi (Hasil Evaluasi Kritis)
- **Temuan Audit:** Saat ini `button.tsx` (`default`, `lg`, `icon`) dan `book-card.tsx` masih memakai `rounded-xl` (`12px`), serta `globals.css` memakai `--radius: 0.625rem` (`10px`) dan `--radius-lg: 0.75rem` (`12px`).
- **Standar Target:**
  - Turunkan radius standar kartu buku, tombol utama, dan container ke **`8px` (`0.5rem` / `rounded-lg`)** agar konsisten dengan kesan tegas web `smktibazma.sch.id`.
  - Gunakan durasi transisi **`300ms`** (`--transition-speed: 300ms`) pada hover kartu, underline navigasi, rotasi chevron, dan tombol.
  - Gunakan bayangan tipis modern (`shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)]`) pada header dan avatar (`border border-border/40 shadow-sm`), tanpa border tebal.

### 2.4 Ikonografi & Kontrol Standar
- **Panah Back (`ArrowLeft`):** `h-5 w-5` (`20px`) di pojok kiri atas header mobile, tombol `44px x 44px`, `rounded-full`, `active:scale-95`.
- **Chevron Daftar (`ChevronRight`):** `h-5 w-5` selalu di **kanan tengah vertikal** (`items-center`) pada daftar menu Akun & riwayat Peminjaman.
- **Chevron Dropdown / Akordeon (`ChevronDown`):** `h-4 w-4` berotasi `180deg` (`rotate-180`) selama `300ms` saat terbuka.
- **Menu Opsi (`MoreHorizontal`):** titik tiga horizontal (`h-5 w-5`) untuk aksi sekunder seperti `Ubah` & `Hapus` ulasan.

---

## 3. Audit & Spesifikasi Komponen Sentral

### 3.1 Komponen Halaman Siswa (Publik & Warga)

1. **`BookCard` (`src/components/book/book-card.tsx`)**
   - **Kondisi Saat Ini:** Memakai `rounded-xl`, `duration-200`, rasio sampul `2:3` (`<BookCover />`), tanpa titik status, menampilkan label pill di tengah sampul buram (`Stok Habis` / `Antrean Penuh` / `Tidak Tersedia`) bila `eksemplar_tersedia <= 0`.
   - **Evaluasi & Target:** Ubah ke `rounded-lg` (`8px`) dan `transition-all duration-300 hover:-translate-y-1 hover:shadow-md` sesuai standar `AI.md`. Tetap klik-able menuju `/buku/[id]` (tidak perlu tombol `+ Keranjang` di kartu karena aturan BILIK adalah 1 buku aktif dan pengajuan dilakukan di halaman detail).

2. **`CategoryChips` / Filter Kapsul (`src/components/home/category-chips.tsx`)**
   - **Kondisi Saat Ini:** Sudah ada kapsul kategori dengan scroll horizontal & tombol geser.
   - **Evaluasi & Target:** Pastikan tombol geser kiri-kanan memakai `min-h-[40px] min-w-[40px]` dan transisi `300ms`, serta dropdown filter (seperti di `Favorit`) memakai rotasi chevron `180deg`.

3. **`StatusBadge` (`src/components/ui/badge.tsx`)**
   - **Kondisi Saat Ini:** Memiliki varian `tersedia` (hijau), `perhatian` (kuning), `bahaya` (merah), `soft`, `outline`, `antre`, `penuh`, serta varian lama `dibooking`.
   - **Evaluasi & Target:** Hapus varian `dibooking` (ganti/alias ke `pengajuan` sesuai `AGENTS.md` R-27 agar 100% Bahasa Indonesia baku).

4. **`SearchBar` + Autocomplete (`src/components/layout/header.tsx`)**
   - **Kondisi Saat Ini:** Search bar desktop dengan dropdown kategori + saran judul & penulis; search mobile fullscreen dengan `type="search"` tanpa tombol X ganda.
   - **Evaluasi & Target:** Pertahankan perilaku saat ini; tambahkan transisi `300ms` pada border fokus & panel saran.

5. **`ReservationPopover` (`src/components/layout/reservation-popover.tsx`)**
   - **Kondisi Saat Ini:** Pengganti `CartDrawer` untuk menampilkan status 1 pengajuan/antrean aktif warga di header desktop.
   - **Evaluasi & Target:** Pastikan link di dalamnya mengarah ke `/profil?tab=peminjaman` atau `/profil?tab=antrean` secara konsisten.

6. **Komponen Profil & Aktivitas Warga (`src/components/profile/`)**
   - **`ProfileBanner`, `ProfileSidebar`, `TabDashboard`, `TabPeminjamanSaya` (akordeon 3 bagian + halaman `/profil/peminjaman/[id]`), `TabAntreanBuku`, `TabUlasanAnda` (menu titik tiga + halaman `/profil/ulasan/[bukuId]`), `TabRiwayatMembaca` (riwayat literasi; e-book bukan fitur V1 dan tidak ditampilkan sebagai "Segera Hadir"), `TabDataPribadi` (crop & upload foto ke Supabase Storage `foto_profil`), `TabPengaturanAkun`, `TabDaftarBlokir`.**
   - **Target:** Terapkan `rounded-lg` (`8px`) pada card desktop, pertahankan layout borderless (`divide-y`) di mobile.

### 3.2 Komponen Halaman Admin (Manajemen Perpustakaan)

1. **`StatCard` (Belum tersentralisasi -> Target: `src/components/admin/stat-card.tsx`)**
   - **Kondisi Saat Ini:** Kartu ringkasan statistik di `/admin`, `/admin/buku-tamu`, dan halaman admin lainnya masih ditulis berulang dengan markup div manual.
   - **Target:** Ekstrak menjadi `<StatCard title value icon subtitle variant />` (`rounded-lg`, border tipis, mendukung variasi warna semantik BILIK).

2. **`DataTable` (Belum tersentralisasi -> Target: `src/components/admin/data-table.tsx`)**
   - **Kondisi Saat Ini:** Halaman `admin/buku`, `admin/peminjaman`, `admin/pengguna`, `admin/buku-tamu`, `admin/denda` menulis elemen `<table>`, pagination, dan search bar masing-masing.
   - **Target:** Buat komponen `<DataTable />` standar yang mendukung search bar terintegrasi, sorting kolom, pagination, state kosong (`<EmptyState />`), dan opsi pemilihan baris (`checkbox` per baris & pilih semua) untuk aksi massal.

3. **`ConfirmModal` (Belum tersentralisasi -> Target: `src/components/ui/confirm-modal.tsx`)**
   - **Kondisi Saat Ini:** Dialog konfirmasi (Hapus Ulasan, Keluar Akun, Batal Pengajuan, Batal Antrean, Aksi Admin) dibuat terpisah di tiap file.
   - **Target:** Buat `<ConfirmModal open onOpenChange title description confirmLabel variant="default" | "destructive" loading onConfirm />` di atas primitif `<Dialog />`.

4. **`FormInput` & `ImageUploader` (Belum tersentralisasi -> Target: `src/components/ui/form-field.tsx` & `src/components/media/image-uploader.tsx`)**
   - **Kondisi Saat Ini:** Input form & upload foto profil/sampul masih memakai `<input>` HTML polos dengan class panjang di tiap halaman.
   - **Target:**
     - `<FormInput />` / `<FormTextarea />` standar (`rounded-lg`, label `htmlFor`, pesan error aksesibel, tinggi minimal `44px` di mobile).
     - `<ImageUploader />` mendukung drag & drop + preview rasio (`2:3` untuk `sampul_buku`, `1:1` untuk `foto_profil`), validasi format JPG/PNG/WEBP, dan batas 2 MB.

### 3.3 Komponen Global & Media (Muncul di Semua Halaman)

1. **`Header` & `UtilityBar` (`src/components/layout/header.tsx`, `utility-bar.tsx`)**
   - **Target:** Terapkan **glassmorphism tipis** (`bg-white/90 backdrop-blur-md shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)]`) pada `<Header />` serta utilitas `.nav-link` (underline animasi `300ms`) pada tautan navigasi.
2. **`MobileNav` (`src/components/layout/mobile-nav.tsx`)**
   - Tab tetap: `Home` (`/`), `Pencarian` (`/pencarian`), `Favorit` (`/favorit`), `Akun` (`/profil`), tampil `< 768px` (`md:hidden`) dengan `env(safe-area-inset-bottom)`.
3. **`AdminSidebar` & `AdminTopbar` (`src/components/admin/`)**
   - Pertahankan struktur navigasi admin; bersihkan warning lint (`cn` tidak terpakai di `admin-topbar.tsx`).
4. **`UserAvatar` (`src/components/media/user-avatar.tsx`) - Sentralisasi Foto Profil**
   - **Temuan Audit Penting:** Saat ini `<UserAvatar />` sudah dipakai di `Header`, `ProfileBanner`, `TabDataPribadi`, `AdminSidebar`, dan daftar ulasan di `buku/[id]/page.tsx`. Namun, API `/api/v1/buku/[id]` dan `/api/v1/ulasan` **belum memilih kolom `pengguna.foto_url`** (masih di-hardcode `pengguna_avatar: null` di frontend).
   - **Target:** Kembalikan `foto_url` pengulas dari endpoint `/api/v1/buku/[id]` dan `/api/v1/ulasan`, sehingga cukup memanggil `<UserAvatar src={rev.pengguna_avatar} nama={rev.pengguna_nama} />` di ulasan maupun tempat lain agar foto profil langsung tampil sinkron.
5. **`ToastNotification` (`src/components/ui/toast.tsx`)**
   - Tetap gunakan `ToastProvider` (`useToast()`) top-layer secara global; hapus toast lokal manual jika masih ada di komponen lama (seperti di `tab-peminjaman-saya.tsx` yang masih memiliki `toastMessage` state lokal).
6. **`BookSkeleton` (`src/components/ui/skeleton.tsx`)**
   - Tambahkan komponen `<BookCardSkeleton />` (cover `2:3` + 3 baris teks skeleton `rounded-lg`) di `skeleton.tsx` agar dipakai seragam saat memuat daftar buku di Beranda, Pencarian, dan Favorit.

---

## 4. Roadmap Implementasi Menyeluruh

1. **Fase 1 - Token & Primitif UI (`globals.css`, `button.tsx`, `badge.tsx`, `skeleton.tsx`, `confirm-modal.tsx`):**
   - Set `--radius` ke `8px` (`0.5rem`), `--transition-speed: 300ms`, variabel glassmorphism header, dan `.nav-link`.
   - Selaraskan radius tombol ke `rounded-lg`, hapus varian badge `dibooking`, tambah `<BookCardSkeleton />` dan `<ConfirmModal />`.
2. **Fase 2 - Layout Global & Media (`header.tsx`, `book-card.tsx`, `api/v1/buku/[id]`, `api/v1/ulasan`):**
   - Terapkan glassmorphism tipis di `Header`, `rounded-lg` + `duration-300` di `BookCard`, dan sertakan `foto_url` pengulas dari API agar `<UserAvatar />` tampil otomatis di ulasan.
3. **Fase 3 - Primitif Admin & Pembersihan Duplikasi (`stat-card.tsx`, `data-table.tsx`, `image-uploader.tsx`):**
   - Ekstrak komponen admin berulang dan migrasikan halaman admin secara bertahap tanpa mengubah business logic.
