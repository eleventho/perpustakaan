# Petunjuk Desain BILIK x SMK TI BAZMA

> **Catatan:** Panduan lengkap hasil audit menyeluruh seluruh komponen (Siswa, Admin, Global, Media) telah dipindahkan dan diperluas ke [02-sistem-desain-bilik.md](./02-sistem-desain-bilik.md). Gunakan dokumen tersebut sebagai acuan utama saat implementasi.

Dokumen ini merangkum hasil audit langsung terhadap website utama **SMK TI BAZMA (`smktibazma.sch.id`)** sebagai acuan desain untuk penyelarasan menyeluruh **BILIK (Perpustakaan Digital SMK TI BAZMA)** agar tampil konsisten, bersih, modern, dan berorientasi teknologi.

---

## 0. Prinsip Perombakan Menyeluruh & Komponen Sentral

Penyelarasan desain ini bersifat **menyeluruh berbasis token dan komponen bersama** (bukan styling terpisah per halaman):

1. **Single Source of Truth (`globals.css`):** seluruh warna, radius (`8px`), durasi transisi (`300ms`), dan bayangan didefinisikan di `frontend/src/app/globals.css`, sehingga perubahan di token otomatis berlaku ke seluruh aplikasi.
2. **Gunakan Komponen UI Sentral (`frontend/src/components/ui/`):**
   - **Penombolan:** setiap halaman baru maupun pembaruan halaman lama wajib menggunakan komponen `<Button />` (`src/components/ui/button.tsx`) dengan varian (`default`, `outline`, `ghost`, `destructive`) dan ukuran yang disesuaikan, bukan menulis ulang class tombol secara manual.
   - **Primitif Lainnya:** `<Dialog />`, `<DropdownMenu />`, `<Badge />`, dan `<Tabs />` juga diambil dari `src/components/ui/` agar radius, fokus keyboard, dan animasinya seragam.
3. **Gunakan Komponen Media & Layout Sentral:**
   - Sampul buku (`2:3`) selalu memakai `<BookCover />` dan foto profil (`1:1`) selalu memakai `<UserAvatar />` (`src/components/media/`).
   - Navigasi dan kerangka halaman memakai `<UtilityBar />`, `<Header />`, `<MobileNav />`, dan `<Footer />` (`src/components/layout/`).

---

## 1. Palet Warna Brand

| Token | Nilai Hex / RGBA | Peran |
| :--- | :--- | :--- |
| `--primary` | `#132B6D` (`rgb(19, 43, 109)`) | Warna utama brand (Header/UtilityBar, tombol aksi utama, aksen aktif) |
| `--primary-foreground` | `#FFFFFF` | Teks di atas latar `--primary` |
| `--primary-hover` | `#0F2159` | State hover tombol utama |
| `--background` | `#FFFFFF` | Latar halaman utama |
| `--card` | `#FFFFFF` | Permukaan kartu & modal |
| `--muted` | `#F5F5F5` | Permukaan netral lembut |
| `--foreground` | `#0A0A0A` | Teks judul dan isi utama |
| `--muted-foreground` | `#737373` | Teks sekunder, label, dan metadata |
| `--border` | `#E5E5E5` | Garis pemisah tipis |
| `--header-bg` | `rgba(255, 255, 255, 0.9)` | Latar sticky header dengan efek glassmorphism |

---

## 2. Sistem Tipografi

- **Font Utama:** `Plus Jakarta Sans` (seluruh heading standar, body, tombol, dan navigasi).
- **Font Aksen Hero (Opsional):** `Familjen Grotesk` (judul besar hero `30px` - `48px`, Bold `700`).
- **Font Teknis/Kode:** `Geist Mono` (kode eksemplar, kode pengajuan, NIS, label teknis `10px` - `12px`, SemiBold `600`).

| Elemen | Font | Ukuran Mobile (`< 768px`) | Ukuran Tablet & Desktop (`>= 768px`) | Bobot | Catatan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **H1 (Judul Utama)** | `Plus Jakarta Sans` | `20px - 22px` | `30px` | `700` (Bold) | `line-height` rapat (`leading-tight`) |
| **H2 (Hero Besar)** | `Familjen Grotesk` | `24px - 30px` | `30px - 48px` | `700` (Bold) | Untuk judul bagian hero/landing |
| **H2 (Standar)** | `Plus Jakarta Sans` | `18px` | `24px - 36px` | `700` (Bold) | Judul section utama |
| **H3** | `Plus Jakarta Sans` | `15px - 16px` | `16px - 20px` | `700` (Bold) | Sub-judul & judul kartu |
| **H4** | `Plus Jakarta Sans` | `14px - 15px` | `18px` | `700` (Bold) | Sub-section |
| **Body Default** | `Plus Jakarta Sans` | `14px - 15px` | `16px` | `400` (Regular) | Teks konten utama |
| **Body Secondary** | `Plus Jakarta Sans` | `13px - 14px` | `14px` | `400` (Regular) | Deskripsi & ringkasan |
| **Header (Judul Halaman Mobile / Brand)** | `Plus Jakarta Sans` | `16px - 18px` | `22px` (brand) | `700` (Bold) | Header fullscreen mobile / logo desktop |
| **Link Navigasi Header** | `Plus Jakarta Sans` | `12px` (Bottom Nav) | `13px` | `600` (SemiBold) | Menu navigasi atas & bawah |
| **Footer** | `Plus Jakarta Sans` | Disembunyikan (`desktopOnly`) | `12px - 14px` | `400 - 600` | Heading kolom `13px-14px` Bold, link `12px-13px` |
| **Tombol Utama** | `Plus Jakarta Sans` | `13px - 14px` | `14px` | `500 - 600` | Target sentuh minimal `44px` di mobile |
| **Micro / Label / Kode** | `Plus Jakarta Sans` / `Geist Mono` | `11px - 12px` | `10px - 12px` | `400 - 600` | Caption, badge, NIS, kode |

---

## 3. Shape, Elevasi, & Transisi

- **Radius Standar (`--radius-md`):** **`8px` (`0.5rem` / `rounded-lg`)** sebagai batas maksimal untuk kartu buku dan tombol agar terlihat tegas dan profesional (hindari radius `12px` - `16px` pada kartu buku yang membuat tampilan terlalu bulat).
- **Durasi Transisi (`--transition-speed`):** **`300ms`** untuk seluruh interaksi hover, garis bawah navigasi, dan perubahan elevasi.
- **Bayangan Halus:** gunakan bayangan tipis untuk pemisahan komponen modern (misalnya header sticky memakai bayangan lembut tanpa border bawah yang tebal).

```css
:root {
  --primary: #132B6D;
  --primary-foreground: #FFFFFF;
  --primary-hover: #0F2159;
  --background: #FFFFFF;
  --foreground: #0A0A0A;
  --card: #FFFFFF;
  --muted: #F5F5F5;
  --muted-foreground: #737373;
  --border: #E5E5E5;
  --header-bg: rgba(255, 255, 255, 0.9);
  --header-blur: 12px;
  --radius-md: 0.5rem;
  --transition-speed: 300ms;
}
```

---

## 4. Header "Modern Ambience" (Glassmorphism)

Sticky header menggunakan transparansi putih + blur latar belakang agar konten yang tergulir terlihat menyatu halus di belakang header:

```css
.header-glass {
  position: sticky;
  top: 0;
  z-index: 40;
  background-color: var(--header-bg);
  backdrop-filter: blur(var(--header-blur));
  box-shadow: 0 2px 10px -2px rgba(15, 23, 42, 0.06);
  transition: all var(--transition-speed) ease-in-out;
}
```

---

## 5. Navigasi "Active Underline Animation"

Menu navigasi memakai teks `13px` SemiBold dengan garis bawah yang melebar mulus selama `300ms` saat hover atau aktif:

```css
.nav-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 600;
  color: rgba(10, 10, 10, 0.85);
  transition: color var(--transition-speed) ease-in-out;
}

.nav-link:hover {
  color: #0A0A0A;
}

.nav-link::after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -4px;
  height: 2px;
  width: 0;
  background-color: var(--primary);
  transition: width var(--transition-speed) ease-in-out;
}

.nav-link:hover::after,
.nav-link[aria-current="page"]::after {
  width: 100%;
}
```

*(Untuk menu di atas latar gelap/navy seperti UtilityBar, ganti warna teks menjadi `rgba(255, 255, 255, 0.85)` -> `#FFFFFF` dan warna garis bawah menjadi `#FFFFFF`.)*

---

## 6. Standar Kartu Buku (Book Card)

- Gunakan sudut **`8px` (`rounded-lg`)** dengan border tipis `1px` (`border-border`).
- Efek hover mengangkat kartu secara halus (`hover:-translate-y-1 hover:shadow-md`) dengan durasi `300ms` (`transition-all duration-300`).
- Rasio sampul buku tetap **`2:3`** (`aspect-[2/3]`) melalui komponen `<BookCover />`.

---

## 7. Standar Ikonografi & Kontrol (Panah Back, Chevron, & Responsivitas)

### 7.1 Ikonografi
- **Panah Kembali (`ArrowLeft`):** ukuran `20px` (`h-5 w-5`), ditempatkan di **pojok kiri atas** header halaman fullscreen mobile (`44px x 44px` area sentuh, `rounded-full`, efek tekan `active:scale-95`).
- **Chevron Navigasi Baris (`ChevronRight`):** ukuran `16px - 20px` (`h-4 w-4` / `h-5 w-5`), selalu diposisikan di **kanan tengah vertikal** (`items-center`) pada item daftar (seperti menu Akun dan riwayat Peminjaman).
- **Chevron Dropdown / Accordion (`ChevronDown`):** ukuran `16px` (`h-4 w-4`), berotasi halus `180deg` (`rotate-180`) selama `300ms` saat terbuka.
- **Menu Opsi Item:** memakai ikon titik tiga horizontal (`MoreHorizontal`, `h-5 w-5`) dengan area sentuh `40px - 44px`.

### 7.2 Aturan Breakpoint Mobile vs Tablet & Desktop
Batas pemisah tunggal di seluruh aplikasi adalah **`768px` (`md:`)** agar tidak ada celah navigasi pada tablet/iPad:

- **Mode Mobile (`< 768px`):**
  - `UtilityBar`, `Header` desktop, dan `Footer` disembunyikan.
  - Halaman utama (`Home`, `Pencarian`, `Akun`) memakai `MobileNav` (`Home | Pencarian | Favorit | Akun`) dengan padding `env(safe-area-inset-bottom)`.
  - Halaman detail/sub-halaman penuh (`Detail Buku`, `Favorit`, `Peminjaman Buku`, `Antrean Buku`, `Ulasan Anda`, `Ubah Ulasan`, `Detail Peminjaman`) tampil penuh tanpa border kotak luar bertumpuk (`divide-y`) dan memiliki panah kembali (`<-`) di pojok kiri atas.
  - Target sentuh seluruh kontrol interaktif minimal `44px x 44px`.
- **Mode Tablet & Desktop (`>= 768px`):**
  - Selalu menampilkan `UtilityBar`, `Header` sticky glassmorphism, dan `Footer`.
  - Seluruh tombol melayang mobile (`<-` atau sticky bottom bar) disembunyikan (`md:hidden`) agar tidak bertabrakan dengan logo/header.
  - Kontainer konten memakai card rapi (`rounded-lg` `8px`, `border-border`) dan dialog/popup terpusat yang proporsional.

---

## 8. Elemen Artistik Opsional (Animated ASCII Art + Masking Gradient)

Jika ingin menyertakan elemen visual ASCII Art (*The Creation of Adam* atau ilustrasi literasi halus) sebagai pemanis hero atau divider:

- Gunakan container `relative w-full overflow-hidden` dengan tinggi responsif (`h-[180px] sm:h-[280px] md:h-[380px]`).
- Atur opasitas rendah (`opacity-25` - `opacity-30`) agar tidak mengganggu keterbacaan teks.
- Terapkan **masking gradient** di bagian atas dan bawah agar menyatu dengan latar putih:

```html
<div class="relative w-full overflow-hidden h-[180px] sm:h-[280px] md:h-[380px]">
  <canvas class="h-full w-full opacity-30" aria-hidden="true"></canvas>
  <div class="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-white to-transparent"></div>
  <div class="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white to-transparent"></div>
</div>
```

---

## 9. Checklist Saat Implementasi Menyeluruh

1. Perbarui `frontend/src/app/globals.css`: set `--radius` / `--radius-lg` ke `8px` (`0.5rem`), tambahkan `--header-bg`, `--header-blur`, `--transition-speed: 300ms`, dan utilitas `.nav-link`.
2. Perbarui komponen primitif di `frontend/src/components/ui/` (seperti `button.tsx`, `dialog.tsx`, `dropdown-menu.tsx`) agar mewarisi standar radius `8px` dan transisi `300ms` secara global.
3. Perbarui `frontend/src/components/layout/header.tsx`: terapkan efek glassmorphism tipis (`bg-white/90 backdrop-blur-md`) dan transisi `300ms`.
4. Perbarui `frontend/src/components/book/book-card.tsx`: gunakan `rounded-lg` (`8px`) dan `transition-all duration-300 hover:-translate-y-1 hover:shadow-md`.
5. Pastikan setiap halaman baru cukup memanggil komponen `ui/`, `media/`, dan `layout/` yang sudah ada tanpa membuat ulang gaya tombol/kartu terpisah.
6. (Opsional) Tambahkan komponen ASCII Art dengan masking gradient pada halaman beranda.
