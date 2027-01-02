# Dokumentasi Sistem Desain & Token Warna BILIK

> **Status:** Single Source of Truth (P1) untuk implementasi warna BILIK  
> **Terakhir Diperbarui:** 2026-12-05  
> **Versi:** 2.1.0 — Navy Institutional, White-Dominant, tanpa Dark Mode  
> **Acuan:** WCAG 2.1 AA, Anti-Slop, konsistensi token semantik

---

## 1. Filosofi dan Karakter Visual

1. **Amanah, Religius, dan Profesional**  
   BILIK membawa identitas institusional SMK TI BAZMA melalui tampilan yang rapi, tegas, modern, dan terpercaya. Warna utama adalah Navy Institutional `#132B6D`, didukung permukaan putih `#FFFFFF` dan teks kontras tinggi `#0A0A0A`.

2. **White-Dominant dan E-Commerce Rhythm**  
   Gunakan latar putih sebagai permukaan dominan, abu-abu lembut `#F5F5F5` untuk pembeda area, serta tata letak lapang. Pengalaman publik mengutamakan penemuan buku seperti platform e-commerce modern, tanpa mengubah BILIK menjadi aplikasi jual-beli.

3. **Navy Institutional sebagai Identitas Utama**  
   `#132B6D` adalah satu-satunya warna brand utama untuk UI. Warna `#093A71` hanya boleh dipertahankan untuk utility bar atas apabila memang dibutuhkan oleh implementasi dan desain yang sudah ada. Keduanya tidak boleh dipakai secara acak atau saling menggantikan.

4. **Tanpa Aksen Lime pada UI**  
   Aksen lime tidak menjadi bagian dari palet UI BILIK. Tidak perlu menambahkan token lime atau menerapkannya pada tombol, badge, navigasi, section, maupun dekorasi komponen. Warna asli pada logo dan aset visual institusi tetap dipertahankan sebagai bagian dari aset tersebut, bukan alasan untuk menyebarkan lime ke seluruh UI.

5. **Tanpa Dark Mode**  
   BILIK hanya menyediakan tampilan terang. Tampilan harus tetap terang meskipun sistem operasi atau browser pengguna menggunakan preferensi gelap.

6. **Anti-Slop**  
   Hindari gradien generik, dekorasi tanpa fungsi, warna acak, card seragam tanpa hierarki, dan penggunaan hex langsung di markup komponen. Setiap warna harus berasal dari token atau pengecualian yang terdokumentasi.

7. **Aksesibilitas**  
   Pasangan warna teks normal ditargetkan memenuhi rasio kontras minimal 4.5:1. Teks besar minimal 3:1. Kontrol, indikator fokus, dan komponen interaktif harus memiliki kontras dan keterlihatan yang memadai. Target sentuh mobile minimal 44px × 44px.

> Warna pada banner promosi, banner pekan literasi, sampul buku, logo, dan aset editorial merupakan warna milik aset masing-masing. Aset tersebut tidak dijadikan acuan untuk mengubah palet UI global atau menambah fitur e-book ke V1.

---

## 2. Palet Token Warna Resmi

Nilai berikut merupakan palet desain yang harus dicocokkan dengan implementasi aktual di `frontend/src/app/globals.css` sebelum perubahan kode dilakukan. File CSS tersebut menjadi sumber implementasi token; dokumen ini menjadi sumber keputusan desain.

```css
:root {
  /* Canonical Brand Tokens */
  --primary: #132B6D;
  --primary-foreground: #FFFFFF;
  --primary-hover: #0F2159;
  --primary-active: #0A1840;
  --primary-soft: #EBF0FB;
  --primary-soft-foreground: #132B6D;
  --ring: #132B6D;

  /* Neutral Surface & Typography Tokens */
  --background: #FFFFFF;
  --foreground: #0A0A0A;
  --card: #FFFFFF;
  --card-foreground: #0A0A0A;
  --popover: #FFFFFF;
  --popover-foreground: #0A0A0A;
  --secondary: #F5F5F5;
  --secondary-foreground: #132B6D;
  --muted: #F5F5F5;
  --muted-foreground: #737373;
  --accent: #F5F5F5;
  --accent-foreground: #132B6D;
  --border: #E5E5E5;
  --input: #E5E5E5;

  /* Semantic Status Tokens */
  --destructive: #E40014;
  --destructive-foreground: #FFFFFF;
  --success-bg: #E6F4EA;
  --success-fg: #1B6B3A;
  --warning-bg: #FFF1DB;
  --warning-fg: #8A4B00;
  --danger-bg: #FDEBEC;
  --danger-fg: #B3141B;

  /* Base Radius: 10px */
  --radius: 0.625rem;
}
```

### 2.1. Navy utility bar

`#093A71` bukan warna brand utama kedua. Nilai ini hanya boleh digunakan oleh utility bar atas apabila tampilan tersebut memang masih digunakan dan perbedaan visualnya diperlukan.

- Tombol utama, tombol sekunder berbasis brand, navigasi aktif, link penting, focus ring, serta komponen interaktif brand menggunakan token `--primary` (`#132B6D`).
- Jangan mengganti `--primary` dengan `#093A71`.
- Jika utility bar tidak lagi memerlukan warna terpisah, gunakan token utama atau hapus token lama setelah seluruh pemakaiannya diaudit.
- Jangan mempertahankan token yang tidak digunakan hanya demi kompatibilitas semu.

### 2.2. Pemetaan peran warna

| Peran | Token / CSS Variable | Kelas Tailwind semantik | Nilai |
|---|---|---|---|
| Latar halaman | `--background` | `bg-background` | `#FFFFFF` |
| Permukaan kartu dan modal | `--card` | `bg-card` | `#FFFFFF` |
| Teks utama | `--foreground` | `text-foreground` | `#0A0A0A` |
| Teks sekunder | `--muted-foreground` | `text-muted-foreground` | `#737373` |
| Permukaan sekunder | `--secondary` / `--muted` | `bg-secondary`, `bg-muted` | `#F5F5F5` |
| Border | `--border` | `border-border` | `#E5E5E5` |
| Border input | `--input` | `border-input` | `#E5E5E5` |
| Brand utama | `--primary` | `bg-primary`, `text-primary` sesuai konteks | `#132B6D` |
| Teks di atas brand | `--primary-foreground` | `text-primary-foreground` | `#FFFFFF` |
| Hover brand | `--primary-hover` | `hover:bg-primary-hover` | `#0F2159` |
| Active brand | `--primary-active` | `active:bg-primary-active` | `#0A1840` |
| Soft brand surface | `--primary-soft` | `bg-primary-soft` | `#EBF0FB` |
| Soft brand foreground | `--primary-soft-foreground` | `text-primary-soft-foreground` | `#132B6D` |
| Success | `--success-bg`, `--success-fg` | `bg-success-bg`, `text-success-fg` | `#E6F4EA`, `#1B6B3A` |
| Warning | `--warning-bg`, `--warning-fg` | `bg-warning-bg`, `text-warning-fg` | `#FFF1DB`, `#8A4B00` |
| Danger | `--danger-bg`, `--danger-fg` | `bg-danger-bg`, `text-danger-fg` | `#FDEBEC`, `#B3141B` |
| Aksi destruktif | `--destructive` | `bg-destructive` | `#E40014` |
| Utility bar (pengecualian) | `--color-navy` jika masih digunakan | `bg-navy` | `#093A71` |

Catatan implementasi:
- Pastikan nama kelas Tailwind yang tercantum benar-benar terhubung dengan CSS variable pada konfigurasi Tailwind proyek.
- `text-heading` hanya boleh digunakan jika memang didefinisikan sebagai alias semantik yang konsisten. Jika tidak, gunakan `text-foreground`; jangan menganggap `--color-heading` sudah tersedia tanpa memeriksa CSS.
- Jangan membuat token warna baru yang menduplikasi peran token yang sudah tersedia.

---

## 3. Aturan Penggunaan Warna

### 3.1. Brand dan interaksi

- Navy `#132B6D` adalah warna utama untuk tombol primer, navigasi aktif, link penting, ikon atau indikator brand, serta elemen identitas UI.
- Hover menggunakan `#0F2159`; active/pressed menggunakan `#0A1840`.
- Soft navy `#EBF0FB` digunakan untuk selected state, chip, badge brand, atau permukaan pendukung yang membutuhkan penekanan ringan.
- Putih digunakan untuk teks pada permukaan navy apabila pasangan warnanya memenuhi kontras.

### 3.2. Surface dan tipografi

- Putih menjadi background dominan.
- `#F5F5F5` digunakan untuk area sekunder, kelompok filter, panel pendukung, atau pemisah visual yang tidak memerlukan border kuat.
- `#0A0A0A` digunakan untuk teks utama.
- `#737373` digunakan untuk metadata dan teks sekunder setelah rasio kontrasnya diverifikasi pada permukaan yang dipakai.
- `#E5E5E5` digunakan untuk border dan pemisah yang tidak mengganggu hierarki konten.

### 3.3. Warna status

Warna status tidak perlu dibuat seragam dengan warna brand karena mempunyai makna semantik tersendiri.

- **Success:** gunakan pasangan `--success-bg` dan `--success-fg`.
- **Warning:** gunakan pasangan `--warning-bg` dan `--warning-fg`.
- **Danger:** gunakan pasangan `--danger-bg` dan `--danger-fg`.
- **Destructive:** gunakan `--destructive` untuk tindakan berisiko seperti hapus atau pembatalan permanen, sesuai konteks.

Setiap komponen status harus konsisten dalam penggunaan background, teks, border, ikon, dan label. Jangan mencampur token status dengan warna Tailwind mentah seperti `emerald-300`, `amber-300`, atau `red-300` tanpa alasan yang terdokumentasi.

### 3.4. Warna dekoratif

Warna dekoratif boleh dipertahankan jika mempunyai fungsi yang jelas dan tidak mengganggu sistem warna utama. Contoh:

- Bintang rating boleh menggunakan warna kuning.
- Ikon favorit dapat menggunakan warna yang sesuai dengan state interaksi.
- Warna sampul buku dan banner mengikuti aset aslinya.

Pengecualian dekoratif tidak boleh berkembang menjadi palet brand tambahan.

### 3.5. Larangan

- Jangan menambahkan aksen lime sebagai warna UI.
- Jangan menambahkan merah sebagai aksen branding; merah hanya untuk status/tindakan semantik.
- Jangan menggunakan gradien dekoratif generik tanpa kebutuhan desain yang jelas.
- Jangan menulis kode hex langsung pada markup komponen ketika token semantik tersedia.
- Jangan menggunakan warna indigo, ungu, atau biru lain untuk ringkasan dashboard tanpa peran yang jelas.
- Jangan mengubah nilai token global hanya untuk menyelesaikan satu komponen; audit dampaknya pada seluruh aplikasi.

---

## 4. Dark Mode: Tidak Didukung

BILIK hanya mendukung tema terang. Dark Mode tidak menjadi fitur produk dan tidak boleh aktif berdasarkan preferensi sistem operasi.

Audit dan hapus implementasi Dark Mode yang memang hanya digunakan untuk tema gelap, termasuk:

1. Theme provider atau theme switcher yang hanya berfungsi mengaktifkan Dark Mode.
2. Dependency seperti `next-themes` apabila tidak mempunyai fungsi lain yang masih diperlukan.
3. Class Tailwind `dark:` pada seluruh komponen.
4. Selector CSS `.dark` dan token tema gelap.
5. Media query `prefers-color-scheme: dark` yang mengubah tampilan aplikasi.
6. Logika pemilihan tema pada layout/provider.
7. Penyimpanan preferensi dark/light di localStorage, cookie, atau database apabila hanya digunakan untuk tema.
8. Dokumentasi, kontrol UI, dan test yang mengasumsikan Dark Mode tersedia.

Ketentuan keselamatan perubahan:
- Audit semua pemakaian sebelum menghapus dependency atau provider.
- Jangan menghapus provider jika masih mengelola fungsi lain yang dibutuhkan.
- Setelah perubahan, pastikan tampilan tetap terang ketika OS/browser berada pada Dark Mode.
- Pastikan seluruh route publik, autentikasi, Warga, Admin, dan Super Admin tidak lagi memiliki tampilan gelap yang tidak disengaja.
- Jangan mengganti Dark Mode dengan mekanisme tema baru.

---

## 5. Tipografi

- **Font utama:** Plus Jakarta Sans (`font-sans`), sesuai implementasi yang sudah digunakan proyek.
- Pertahankan feature settings yang sudah berlaku setelah diverifikasi pada `globals.css` dan layout.
- Gunakan hierarki heading, body, metadata, dan microcopy secara konsisten.
- Jangan mengubah font atau skala tipografi pada pekerjaan standardisasi warna ini kecuali ditemukan bug implementasi yang harus dilaporkan terpisah.

Catatan audit: dokumentasi lama menyebut `H2` menggunakan `text-lg sm:text-xl`, tetapi juga menyatakan ukuran 24px/30px. Kedua keterangan tersebut belum tentu cocok. Verifikasi ukuran hasil render dan perbarui dokumentasi tipografi pada tahap audit tipografi tersendiri; jangan mengubah skala secara diam-diam dalam pekerjaan warna.

---

## 6. Shape Language, Radius, dan Elevasi

Tahap pekerjaan saat ini berfokus pada warna. Bentuk komponen belum menjadi ruang lingkup standardisasi final.

Untuk sementara, pertahankan radius dan bentuk komponen yang sudah berjalan sambil menginventarisasi pemakaiannya:

- Radius dasar yang tercatat: 10px (`0.625rem`).
- Skala radius yang tercatat: 4px, 8px, 10px, 12px, 16px, 18px, dan full.
- Bayangan harus tetap ringan dan tidak memakai drop shadow hitam yang berat.

Standardisasi bentuk tombol, variasi button, input, card, badge, modal, dropdown, dan komponen lain akan dibahas pada tahap Shape Language tersendiri dengan referensi visual SMK TI BAZMA. Jangan melakukan redesign bentuk komponen sebagai bagian dari tugas warna.

---

## 7. Tata Letak dan Skala Spasi

Pertahankan standar layout yang sudah ditetapkan:

- Lebar kontainer publik maksimal 1280px dan terpusat.
- Grid buku mengikuti breakpoint responsif proyek.
- Mobile tetap mempunyai target sentuh minimal 44px × 44px.
- Jangan mengubah komposisi halaman atau spacing dalam pekerjaan standardisasi warna kecuali untuk memperbaiki konflik visual yang terbukti.

Banner promosi dan aset editorial tidak boleh digunakan untuk menyimpulkan bahwa palet UI global harus diubah.

---

## 8. Aksesibilitas dan Pemeriksaan Kontras

`WCAG 2.1 AA` merupakan target yang harus diverifikasi, bukan klaim otomatis hanya karena token telah ditentukan.

Periksa sekurang-kurangnya:

- Teks normal terhadap background.
- Teks besar terhadap background.
- Teks tombol terhadap warna tombol.
- Label dan teks badge terhadap background badge.
- Teks placeholder dan metadata.
- Focus ring terhadap permukaan di sekitarnya.
- Batas kontrol input dan komponen interaktif.
- Status yang tidak boleh dibedakan hanya dengan warna.

Selaraskan `scripts/check-contrast.ts` dengan token yang benar-benar digunakan. Pastikan script memeriksa pasangan foreground/background aktual, bukan hanya membaca daftar hex tanpa mengetahui peran penggunaannya.

Jangan melaporkan seluruh UI lulus WCAG hanya berdasarkan pemeriksaan beberapa token. Catat pasangan warna yang gagal dan komponen yang menggunakannya.

---

## 9. Tindak Lanjut Implementasi

Lakukan audit sebelum mengubah file.

1. Bandingkan dokumen ini dengan `frontend/src/app/globals.css`.
2. Periksa konfigurasi Tailwind dan pemetaan CSS variable ke utility class.
3. Inventarisasi warna hardcoded pada seluruh komponen.
4. Audit pemakaian `#132B6D` dan `#093A71`; pastikan navy kedua hanya digunakan untuk utility bar jika masih relevan.
5. Audit pemakaian warna status mentah seperti `emerald-*`, `amber-*`, dan `red-*`.
6. Audit penggunaan indigo, ungu, dan biru tambahan pada dashboard.
7. Hapus implementasi Dark Mode sesuai Bagian 4.
8. Perbarui `scripts/check-contrast.ts` dan jalankan pemeriksaan kontras.
9. Perbarui `docs/03-desain/00-design-system.md` agar tidak ada status `PENDING MIGRATION` yang bertentangan dengan implementasi aktual.
10. Periksa seluruh route: publik, halaman standalone, autentikasi, Warga, Admin, dan Super Admin.

### Batas perubahan

- Jangan mengubah nilai warna utama yang telah ditetapkan tanpa keputusan desain baru.
- Jangan menambahkan aksen lime.
- Jangan melakukan redesign besar.
- Jangan mengubah shape language pada tahap warna ini.
- Jangan menghapus pengecualian dekoratif yang memang mempunyai fungsi tanpa memeriksa dampaknya.
- Jangan menghapus dependency atau provider sebelum memeriksa seluruh pemakaiannya.
- Jangan mengklaim penghapusan Dark Mode selesai sebelum seluruh route dan preferensi OS gelap diuji.

---

## 10. Acceptance Criteria

### Warna
- [ ] `#132B6D` menjadi satu-satunya warna brand utama UI.
- [ ] `#093A71` hanya digunakan untuk utility bar jika masih diperlukan; tidak dipakai acak.
- [ ] Putih dan neutral tetap menjadi permukaan dominan.
- [ ] Tidak ada aksen lime pada UI.
- [ ] Tidak ada warna hardcoded yang tidak terdokumentasi ketika token semantik tersedia.
- [ ] Warna status konsisten berdasarkan peran semantik.
- [ ] Warna dekoratif yang dikecualikan terdokumentasi.

### Dark Mode
- [ ] Tidak ada theme switcher Dark Mode.
- [ ] Tidak ada class `dark:` yang masih mengubah tampilan.
- [ ] Tidak ada selector `.dark` atau dark token yang tidak diperlukan.
- [ ] Tidak ada media query OS gelap yang mengubah UI.
- [ ] Tidak ada preferensi tema gelap yang masih diproses.
- [ ] Semua route tetap terang pada OS/browser Dark Mode.

### Aksesibilitas dan konsistensi
- [ ] Pemeriksaan kontras menggunakan token aktual.
- [ ] Pasangan warna yang gagal telah didata.
- [ ] Status tidak dibedakan hanya berdasarkan warna.
- [ ] Tombol, input, badge, navigasi, tabel, dan modal menggunakan token warna semantik.
- [ ] Tidak ada regresi visual pada halaman publik maupun administrasi.

### Dokumentasi dan verifikasi
- [ ] `globals.css` dan dokumen ini konsisten.
- [ ] Pemetaan Tailwind telah diverifikasi.
- [ ] `DESIGN_SYSTEM.md` telah diperbarui.
- [ ] Typecheck, lint, test, dan build dijalankan sesuai ketersediaan environment.
- [ ] Hasil pengujian dan pengecualian dilaporkan secara jujur.

---

## 11. Keputusan Final

Sistem warna BILIK menggunakan arah visual:

**Navy Institutional × White-Dominant × Neutral.**

Tidak menggunakan aksen lime sebagai warna UI dan tidak menyediakan Dark Mode. Navy `#132B6D` menjadi identitas utama, sedangkan `#093A71` hanya boleh digunakan sebagai warna utility bar jika memang dibutuhkan. Warna hijau, kuning, dan merah tetap dipakai untuk menyampaikan status semantik. Warna dekoratif pada aset, sampul buku, rating, atau ikon tertentu merupakan pengecualian yang terkontrol.

Pekerjaan tahap ini hanya menstandarkan warna, menghapus Dark Mode, dan memastikan aksesibilitas serta dokumentasi konsisten. Standardisasi bentuk tombol dan komponen akan dilakukan pada tahap Shape Language terpisah.
