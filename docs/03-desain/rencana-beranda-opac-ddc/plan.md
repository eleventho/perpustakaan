# Implementation Plan: Perombakan Beranda, OPAC, dan DDC

**Tanggal**: 2026-12-31 | **Spec**: [spec.md](./spec.md) | **Status**: Implementasi selesai; validasi visual untuk pengguna

## Summary

Implementasi menyusun beranda dengan 10 kelas utama DDC sebagai navigasi koleksi, Buku Terpopuler, kelas DDC terlaris, dan bagian katalog lainnya. Kategori tematik tetap tersimpan sebagai metadata sekunder dan tidak dipakai sebagai pengganti klasifikasi. Kode DDC tidak ditebak atau diisi otomatis; nomor panggil tetap terpisah.

## Technical Context

- **Language/Version**: TypeScript, mengikuti versi proyek yang sedang digunakan
- **Primary Dependencies**: Next.js App Router, React, Prisma, dan komponen UI yang sudah ada
- **Storage**: Model `Buku`, `Kategori`, `Pinjaman`, `Eksemplar`, dan `Ulasan` pada `frontend/prisma/schema.prisma`
- **Testing**: 54 file/187 tes, typecheck, dan lint lulus. Build produksi belum dijalankan ulang; pengujian visual/browser tidak dijalankan atas permintaan pengguna.
- **Target Platform**: Web publik BILIK, desktop dan ponsel
- **Performance Goals**: Pertahankan query/pagination server-side yang ada; jangan mengambil seluruh katalog ke browser.
- **Constraints**: Bahasa dan nama API mengikuti standar proyek; gunakan token Design System; jangan menghitung reservasi sebagai pinjaman; gunakan embed profil TikTok dan Instagram resmi; fixture ulasan harus jelas ditandai demo.

## Constitution Check

Tidak ditemukan `constitution.md`. Pemeriksaan memakai sumber standar proyek yang tersedia di `AGENTS.md`, `frontend/AGENTS.md`, kontrak API, skema basis data, dan Design System.

| Prinsip | Hasil | Penerapan |
|---|---|---|
| Pertahankan perilaku kontrak dan pagination katalog | PASS | Pembatasan daftar hanya di beranda; OPAC tetap memakai cursor. |
| Gunakan sumber data resmi dan hindari klaim palsu | PASS | Popularitas dari `Pinjaman`; tautan sosial harus resmi; DDC ambigu tidak ditebak. |
| Ikuti Bahasa Indonesia dan pola API proyek | PASS | Payload, validasi, dokumentasi, dan UI mengikuti kontrak proyek. |
| Responsif, aksesibel, dan sesuai Design System BILIK | PASS | Footer dan filter mengikuti token, navigasi keyboard, serta ukuran layar. |

## Applied Guidelines

- Tidak ada panduan migrasi teknologi yang cocok; pekerjaan ini adalah penambahan fitur pada stack yang sudah ada.
- Terapkan `AGENTS.md`, `frontend/AGENTS.md`, `docs/03-desain/00-design-system.md`, `docs/02-api/README.md`, dan `docs/02-api/openapi.yaml` sebagai acuan.
- Untuk UI, gunakan aturan antislop dan aksesibilitas proyek saat implementasi.
- Cursor pagination dan pembatasan query mengikuti [Prisma ORM 6 Pagination](https://www.prisma.io/docs/orm/v6/prisma-client/queries/pagination); data server dan batas kepercayaan mengikuti [Next.js Fetching Data](https://nextjs.org/docs/app/getting-started/fetching-data) serta [Next.js Data Security](https://nextjs.org/docs/app/guides/data-security).
- Carousel kontinu memakai [Embla Carousel React v8](https://www.embla-carousel.com/docs/v8/get-started/react) dan [plugin Auto Scroll v8](https://www.embla-carousel.com/docs/v8/plugins/auto-scroll); auto-scroll berhenti setelah interaksi/fokus dan tidak berjalan untuk reduced-motion. Tombol play/pause tidak ditampilkan sesuai permintaan pengguna.
- [react-social-media-embed](https://github.com/justinmahar/react-social-media-embed) menampilkan embed Instagram berbasis URL; dokumentasi [Instagram oEmbed resmi Meta](https://developers.facebook.com/documentation/instagram-platform/oembed) mencantumkan URL profil sebagai format yang didukung.
- TikTok Creator Profile Embed resmi mendukung URL profil publik dan menampilkan hingga 10 video terbaru tanpa API key: [TikTok Embed Creator Profiles](https://developers.tiktok.com/docs/en/embed-creator-profiles).

## Implementation Steps

### Phase 1: Fondasi data dan pengelolaan buku

#### Step 1.1: Menambahkan kode DDC terstruktur dan migrasi aman
- **Requirements**: REQ-005
- **Design inputs**: `frontend/prisma/schema.prisma`, `docs/01-arsitektur/panduan-basis-data.md`, `research.md`
- **Description**: Tambahkan field opsional untuk kode DDC yang terpisah dari `nomor_panggil`. Pertahankan semua nilai lama; jangan menebak kode dari nomor panggil. Isi kode hanya melalui pemetaan katalog yang ditinjau.

#### Step 1.2: Memperbarui input dan validasi metadata buku admin
- **Requirements**: REQ-006, REQ-007
- **Design inputs**: Formulir dan API admin buku, kontrak API
- **Description**: Tambahkan input kode DDC dan nomor panggil terpisah; validasi kode di sisi server; pertahankan dropdown kategori tematik yang bersumber dari katalog. Jangan menambah hierarki atau CRUD kategori pada tahap ini.

**Tasks**

- [x] T001 [Plan:1.1] Tambahkan field opsional `kode_ddc` ke model Buku dan buat migrasi aditif di `frontend/prisma/schema.prisma` serta `frontend/prisma/migrations/`.
- [x] T002 [Plan:1.1] Jangan memecah `nomor_panggil` lama secara otomatis; biarkan DDC kosong kecuali ada pemetaan yang ditinjau.
- [x] T003 [Plan:1.2] Tambahkan input kode DDC dan nomor panggil terpisah pada formulir admin serta pertahankan dropdown kategori berbasis data di `frontend/src/app/(admin)/admin/buku/page.tsx`.
- [x] T004 [Plan:1.2] Validasi dan kembalikan `kode_ddc` serta `nomor_panggil` pada endpoint admin buku di `frontend/src/app/api/v1/admin/buku/route.ts` dan `frontend/src/app/api/v1/admin/buku/[id]/route.ts`.

### Phase 2: Beranda terbatas dan buku terpopuler (US1, Priority P1)

#### Step 2.1: Menghitung buku terpopuler dari transaksi pinjaman aktual
- **Requirements**: REQ-002
- **Design inputs**: Model `Pinjaman`, `Reservasi`, `Ulasan`, dan layanan katalog
- **Description**: Hitung pinjaman aktual berdasarkan `tanggal_pinjam` pada 90 hari bergulir dengan batas periode konsisten terhadap `Asia/Jakarta`; gunakan jumlah sepanjang waktu sebagai fallback bila periode kosong. Reservasi tidak dihitung. Pemecah seri: jumlah sepanjang waktu, lalu rata-rata ulasan tayang hanya bila ada minimal 3 ulasan, lalu judul deterministik. Batasi hasil menjadi 10.

#### Step 2.2: Membatasi daftar beranda dan menyediakan katalog penuh
- **Requirements**: REQ-001, REQ-009, REQ-010, REQ-012, REQ-014
- **Design inputs**: Halaman beranda dan komponen daftar buku
- **Description**: Susun urutan banner → kelas DDC → Buku Terpopuler → Kelas DDC Terlaris → Buku Terbaru → Lainnya → TikTok/Instagram → Ulasan Pembaca → footer. Ganti heading “Pilihan untuk Anda” menjadi “Buku Terpopuler”, hilangkan subjudul generik, batasi “Lainnya” hingga 24 buku, dan arahkan tombol akhir daftar ke `/pencarian`. Tidak mengubah pagination OPAC.

#### Step 2.3: Menggunakan sepuluh kelas utama DDC pada chip beranda
- **Requirements**: REQ-003, REQ-007, REQ-014, REQ-015
- **Design inputs**: Daftar kelas DDC terpusat dan filter DDC OPAC
- **Description**: Tampilkan sepuluh kelas utama DDC sebagai navigasi utama beranda dan tautkan berdasarkan `kelas_ddc`. Kategori tematik tetap menjadi metadata/filter sekunder.

#### Step 2.4: Menambahkan Kelas DDC Terlaris dan Buku Terbaru
- **Requirements**: REQ-010, REQ-015
- **Design inputs**: Kode DDC terverifikasi, model `Pinjaman`, `Buku`, dan `Ulasan`
- **Description**: Urutkan maksimal 6 kelas DDC dari jumlah pinjaman aktual 90 hari terakhir (fallback sepanjang waktu); gunakan hanya kode DDC tersimpan dan sembunyikan bagian jika tidak ada peminjaman berkode. Tiap kelas menampilkan buku dengan rating tertinggi jika memiliki sedikitnya 3 ulasan tayang. Tambahkan maksimal 8 buku terbaru.

**Tasks**

- [x] T005 [Plan:2.1] Tambahkan query ranking berdasarkan `Pinjaman.tanggal_pinjam` di `frontend/src/server/catalog.ts`, termasuk fallback historis dan aturan pemecah seri yang disepakati.
- [x] T006 [US1] [Plan:2.1,2.2] Tampilkan maksimal 10 hasil ranking pada `frontend/src/app/(public)/page.tsx`; jangan memberi label populer bila tidak ada catatan pinjaman sama sekali.
- [x] T007 [US1] [Plan:2.2] Susun urutan bagian beranda, batasi Lainnya hingga 24 judul, dan ganti pemuatan berulang dengan tautan katalog penuh di `frontend/src/app/(public)/page.tsx` dan `BookRow`.
- [x] T008 [US1] [Plan:2.3] Tampilkan 10 kelas utama DDC sebagai navigasi chip di `frontend/src/components/home/ddc-class-chips.tsx`.
- [x] T009 [US1] [Plan:2.4] Tambahkan bagian Kelas DDC Terlaris berdasarkan pinjaman buku berkode DDC dan Buku Terbaru maksimal 8 judul.

### Phase 3: OPAC dengan filter DDC dan kategori (US2, Priority P1)

#### Step 3.1: Menambahkan filter DDC ke layanan dan kontrak katalog
- **Requirements**: REQ-004, REQ-005
- **Design inputs**: `frontend/src/server/catalog.ts`, `/api/v1/katalog`, `docs/02-api/openapi.yaml`
- **Description**: Terima filter kode/prefix DDC di query katalog dan teruskan ke pencarian server-side. Pastikan pagination cursor mempertahankan semua filter.

#### Step 3.2: Memperbarui kontrol dan metadata hasil OPAC
- **Requirements**: REQ-004, REQ-005, REQ-009
- **Design inputs**: Halaman `/pencarian`, `CatalogExplorer`, `BookItem`, dan detail buku
- **Description**: Tambahkan kontrol filter DDC, sinkronkan nilai dengan URL/navigasi browser, dan tampilkan kode DDC serta nomor panggil sebagai nilai berbeda bila tersedia.

**Tasks**

- [x] T010 [US2] [Plan:3.1] Perluas parameter dan query `getPaginatedCatalog` untuk filter prefix/kode DDC di `frontend/src/server/catalog.ts`.
- [x] T011 [US2] [Plan:3.1] Teruskan dan validasi filter DDC pada `frontend/src/app/api/v1/katalog/route.ts` serta dokumentasikan parameter dan pagination di `docs/02-api/openapi.yaml`.
- [x] T012 [US2] [Plan:3.2] Tambahkan kontrol filter DDC yang mempertahankan kategori, kata kunci, ketersediaan, urutan, dan cursor di `frontend/src/app/(public)/pencarian/page.tsx` dan `frontend/src/components/catalog/catalog-explorer.tsx`.
- [x] T013 [US2] [Plan:3.2] Tampilkan kode DDC terstruktur terpisah dari nomor panggil pada tipe buku dan tampilan OPAC/detail yang relevan, termasuk keadaan metadata kosong.

### Phase 4: Kanal sosial dan footer responsif (US4, Priority P2)

#### Step 4.1: Menampilkan embed profil TikTok dan Instagram resmi
- **Requirements**: REQ-008
- **Design inputs**: TikTok @smktibazmaibs, Instagram @smktibazma, serta dokumentasi embed resmi kedua platform
- **Description**: Tampilkan TikTok Creator Profile di kiri dengan rasio 8:5 dan Instagram profile embed di kanan dengan rasio 6:7; gunakan layout lebar sekitar 1,85:1. Tumpuk pada layar kecil, tanpa header, bingkai, atau CTA profil tambahan dari BILIK.

**Tasks**

- [x] T014 [US4] [Plan:4.1] Gunakan URL resmi TikTok @smktibazmaibs dan Instagram @smktibazma sebagai sumber embed profil.
- [x] T017 [US4] [Plan:4.1] Tampilkan TikTok Creator Profile dan Instagram Profile Embed resmi tanpa header atau bingkai tambahan di `frontend/src/components/home/social-profile-links.tsx`, `frontend/src/components/home/tiktok-profile-embed.tsx`, dan `frontend/src/components/home/instagram-profile-embed.tsx`.

#### Step 4.2: Memperbarui footer bersama untuk semua layar publik
- **Requirements**: REQ-008, REQ-009
- **Design inputs**: `frontend/src/components/layout/footer.tsx`, Design System BILIK, referensi visual yang diberikan pengguna
- **Description**: Buat baris identitas horizontal berisi logo/wordmark “BILIK BAZMA” di kiri dan slogan resmi sekolah di kanan; lanjutkan dengan area navy yang lebih ringkas berisi kelompok tautan dan baris hak cipta/sosial. Buat responsif dan jaga jarak dari navigasi bawah. Ambil susunan Gramedia dan bahasa visual situs sekolah sebagai inspirasi, bukan salinan layout atau klaim.

**Tasks**

- [x] T015 [US4] [Plan:4.2] Sederhanakan `frontend/src/components/layout/footer.tsx`: baris logo/wordmark dan slogan resmi “Energi masa depan Indonesia, jago IT pinter ngaji”, kelompok tautan ringkas, profil sosial resmi, dan copyright; hilangkan promosi aplikasi seluler.

### Phase 5: Dokumentasi dan pemeriksaan penerimaan

#### Step 5.1: Menyelaraskan dokumentasi serta memeriksa seluruh kriteria
- **Requirements**: REQ-001 through REQ-014
- **Design inputs**: `spec.md`, kontrak OpenAPI, panduan basis data, Design System
- **Description**: Sinkronkan dokumentasi API dan aturan data; periksa jumlah batas buku, ranking hanya dari pinjaman, filter multi-kriteria, navigasi cursor, migrasi data lama, dan tampilan footer di ponsel/desktop. Tambahkan tes terarah saat implementasi fitur.

**Tasks**

- [x] T016 [Plan:5.1] Perbarui dokumentasi terkait di `docs/02-api/README.md`, `docs/02-api/openapi.yaml`, `docs/01-arsitektur/panduan-basis-data.md`, dan `spec.md`.
- [x] T018 [US1] [Plan:2.2] Buat carousel ulasan kontinu berbasis Embla tanpa tombol play/pause, dengan penghentian saat interaksi/fokus dan reduced-motion di `frontend/src/components/home/review-carousel.tsx`.
- [x] T019 [Plan:1.1] Jalankan migrasi DDC dan skrip idempoten `frontend/prisma/import-top100.ts`; verifikasi 8 judul, dua eksemplar minimal per judul, kategori yang relevan, DDC, dan nomor panggil yang tidak berubah.
- [ ] T020 [Plan:5.1] Jalankan build produksi bila diperlukan; pemeriksaan visual beranda/OPAC desktop dan ponsel dilakukan pengguna, bukan otomatis.
- [x] T021 [US2] [Plan:3.1,3.2] Pusatkan serialisasi query halaman, validasi respons runtime, validasi cursor/limit/sort API, dan perlindungan request basi di `frontend/src/lib/catalog-pagination.ts`, `frontend/src/app/api/v1/katalog/route.ts`, serta `frontend/src/components/catalog/catalog-explorer.tsx`.
- [x] T022 [US1] [Plan:2.4] Tambahkan fixture ulasan demo berlabel dan opt-in untuk database tester melalui `frontend/prisma/seed-homepage-review-demos.ts`; jaga agar impor Top 100 tetap tidak membuat akun atau ulasan.
- [x] T023 [US1] [Plan:2.2,2.4] Hilangkan subjudul deskriptif generik pada bagian utama beranda di `frontend/src/app/(public)/page.tsx`, `frontend/src/components/home/book-row.tsx`, `frontend/src/components/home/ddc-class-best-sellers.tsx`, dan komponen sosial/ulasan.

### Phase 6: Perluasan verifikasi DDC dan lokasi fisik

#### Step 6.1: Menyimpan provenance dan status tinjauan DDC
- **Requirements**: REQ-005, REQ-016
- **Description**: Pertahankan nilai klasifikasi lama sebagai belum ditinjau; simpan sumber serta waktu verifikasi, dan batalkan verifikasi bila kode berubah tanpa bukti baru.

#### Step 6.2: Membuat master lokasi rak dan penempatan eksemplar
- **Requirements**: REQ-017, REQ-018
- **Description**: Relasikan kode lokasi lama ke master rak, mulai salinan baru pada `Belum ditentukan`, kelola zona/label rentang secara eksplisit, dan cegah perpindahan salinan yang sedang dalam sirkulasi.

#### Step 6.3: Menyelaraskan OPAC, beranda, serta detail buku
- **Requirements**: REQ-015, REQ-019
- **Description**: Batasi filter/ranking/payload publik pada kode terverifikasi; kartu publik memakai kategori tematik dan detail buku merangkum lokasi seluruh eksemplar tersedia.

#### Step 6.4: Mendokumentasikan dan memvalidasi cakupan baru
- **Requirements**: REQ-009, REQ-016, REQ-017, REQ-018, REQ-019
- **Description**: Perbarui kontrak API dan panduan migrasi; uji validasi status DDC, filter publik, pemeliharaan lokasi, typecheck, lint, dan tes frontend. Jangan menerapkan migrasi ke database yang identitas/backup-nya belum dikonfirmasi.

**Tasks**

- [x] T024 [Plan:6.1] Tambahkan status/sumber/tanggal verifikasi DDC dan migrasi aditif yang mempertahankan kode lama di `frontend/prisma/schema.prisma` dan `frontend/prisma/migrations/`.
- [x] T025 [Plan:6.1] Tambahkan alur edit metadata katalog serta validasi sumber verifikasi dan reset status saat kode berubah di `frontend/src/app/(admin)/admin/buku/page.tsx` dan endpoint admin buku.
- [x] T026 [Plan:6.2] Tambahkan master `LokasiRak`, preservasi semua kode lokasi lama, dan default lokasi `Belum ditentukan` pada skema/migrasi serta importer.
- [x] T027 [Plan:6.2] Tambahkan API dan UI master rak serta penempatan eksemplar aktif di `frontend/src/app/api/v1/admin/lokasi-rak/route.ts`, `frontend/src/app/(admin)/admin/lokasi-rak/page.tsx`, dan halaman/API admin eksemplar.
- [x] T028 [Plan:6.3] Batasi query/payload publik pada DDC terverifikasi, hilangkan angka/badge DDC dari beranda, dan tampilkan seluruh lokasi yang tersedia pada detail buku.
- [x] T029 [Plan:6.4] Tambahkan tes terarah untuk transisi verifikasi DDC dan selaraskan dokumentasi API, panduan basis data, spesifikasi, serta rencana.

## Project Structure

```text
frontend/
  prisma/
    schema.prisma
    migrations/<timestamp>_buku_kode_ddc/migration.sql
    migrations/<timestamp>_ddc_verification_and_shelf_locations/migration.sql
    import-top100.ts
  src/
    app/(public)/page.tsx
    app/(public)/pencarian/page.tsx
    app/api/v1/katalog/route.ts
    app/api/v1/admin/buku/route.ts
    app/api/v1/admin/buku/[id]/route.ts
    app/api/v1/admin/lokasi-rak/route.ts
    app/(admin)/admin/lokasi-rak/page.tsx
    components/catalog/catalog-explorer.tsx
    components/home/ddc-class-chips.tsx
    components/home/ddc-class-best-sellers.tsx
    components/home/review-carousel.tsx
    components/home/social-profile-links.tsx
    components/home/instagram-profile-embed.tsx
    components/home/tiktok-profile-embed.tsx
    components/home/book-row.tsx
    lib/ddc.ts
    lib/catalog-pagination.ts
    components/layout/footer.tsx
    server/catalog.ts
    types/library.ts
docs/
  01-arsitektur/panduan-basis-data.md
  02-api/README.md
  02-api/openapi.yaml
```

## Rekomendasi Konsep Footer

- **Baris identitas bergaya Gramedia**: logo/wordmark BILIK di kiri, slogan sekolah di kanan. Gunakan kalimat resmi “Energi masa depan Indonesia, jago IT pinter ngaji”; boleh memecahnya menjadi headline dan subline tanpa mengubah kata. Pada ponsel, susun logo lalu slogan secara vertikal.
- **Area informasi bergaya situs sekolah**: gunakan bidang navy BILIK dengan teks kontras dan kelompok tautan ringkas untuk katalog, layanan, profil, dan alamat.
- **Baris bawah**: copyright di satu sisi dan ikon profil sosial resmi di sisi lain. Kartu posting di beranda tetap terpisah dari tautan profil di footer.
- Hilangkan baris kategori koleksi yang berulang, paragraf identitas yang panjang, rincian jam dan aturan peminjaman, tile “Koleksi Digital - Segera hadir”, serta kredit pengembang yang tidak perlu untuk footer publik. Arahkan ke halaman layanan untuk rincian.
- BILIK hanya PWA: jangan tampilkan blok “Aplikasi Seluler Kami” atau badge App Store/Google Play. Gunakan CTA “Jelajahi Katalog” jika diperlukan.
- Gunakan token warna/tipografi dan logo BILIK yang ada. Ambil pola hierarki Gramedia dan warna navy/kerapian situs sekolah sebagai referensi, bukan salinan visual mentah.
- Pada ponsel, susun kelompok tautan menjadi blok vertikal dengan target sentuh memadai dan pastikan footer tidak tertutup navigasi bawah.

## Validation Strategy

- Pastikan batas maksimum yang terukur: 10 populer dan 24 Lainnya.
- Bandingkan urutan Buku Terpopuler dengan catatan pinjaman pada rentang 90 hari; pastikan reservasi tidak dihitung.
- Pastikan Kelas DDC Terlaris hanya menghitung buku berkode DDC terverifikasi, tersembunyi bila tidak ada data, buku unggulan memiliki minimal 3 ulasan tayang, dan Buku Terbaru tidak melebihi 8 judul.
- Pastikan beranda menampilkan TikTok @smktibazmaibs di kiri dan Instagram @smktibazma di kanan, setelah ulasan dan sebelum footer; keduanya memakai URL profil resmi tanpa bingkai/header buatan BILIK.
- Pastikan carousel ulasan bergerak kontinu tanpa play/pause; berhenti saat interaksi/fokus, tidak autoplay untuk reduced-motion, dan chevron desktop hanya tampil saat tersedia item.
- Pastikan chevron carousel buku/kategori mengambang di sisi, hanya terlihat di desktop, dan menghilang pada batas scroll.
- Verifikasi fallback periode dan keadaan tanpa riwayat pinjaman.
- Verifikasi kombinasi kata kunci, kategori, DDC, ketersediaan, pengurutan, dan pagination cursor.
- Periksa bahwa migrasi tidak mengubah nilai `nomor_panggil` atau `kode_ddc` lama, menandai kode lama belum ditinjau, serta mempertahankan snapshot lokasi Stock Opname.
- Pastikan kode DDC yang diedit kembali menjadi belum ditinjau kecuali petugas memberi sumber baru; filter dan tampilan publik hanya menggunakan kode terverifikasi.
- Pastikan lokasi lama terdaftar pada master rak, eksemplar baru memakai `Belum ditentukan`, serta perubahan rentang DDC tidak mengubah klasifikasi atau lokasi salinan.
- Periksa footer dan interaksi filter di ponsel/desktop, termasuk embed sosial dan navigasi carousel.
- Verifikasi impor hanya mengubah delapan judul terpilih, menjaga sedikitnya dua eksemplar per judul, membersihkan kategori kosong/duplikat yang disepakati, dan tidak menyentuh akun atau ulasan.
- Jalankan pemeriksaan frontend yang diwajibkan proyek dan tes terarah yang dibuat selama implementasi.

## Requirement Mapping

| REQ ID | Deskripsi | Plan Items | Implementation Evidence |
|---|---|---|---|
| REQ-001 | Batasi daftar beranda dan tautkan katalog penuh | 2.2 | `frontend/src/app/(public)/page.tsx`, `frontend/src/components/home/lainnya-grid.tsx` |
| REQ-002 | Ranking memakai peminjaman aktual | 2.1, 2.2 | `frontend/src/server/catalog.ts`, `frontend/src/app/(public)/page.tsx` |
| REQ-003 | Chip beranda menampilkan 10 kelas utama DDC | 2.3 | `frontend/src/lib/ddc.ts`, `frontend/src/components/home/ddc-class-chips.tsx` |
| REQ-004 | OPAC mendukung filter DDC utama, kategori tematik sekunder, dan cursor tervalidasi | 3.1, 3.2 | `frontend/src/server/catalog.ts`, `frontend/src/app/api/v1/katalog/route.ts`, `frontend/src/components/catalog/catalog-explorer.tsx`, `frontend/src/lib/catalog-pagination.ts` |
| REQ-005 | DDC disimpan terpisah dan migrasi aman | 1.1, 3.1, 3.2 | `frontend/prisma/schema.prisma`, migrasi Prisma, tipe buku, layanan katalog |
| REQ-006 | Form dan API admin memvalidasi metadata | 1.2 | `frontend/src/app/(admin)/admin/buku/page.tsx`, endpoint admin buku |
| REQ-007 | Kategori tematik disimpan sebagai metadata sekunder | 1.2, 2.3 | Formulir admin buku dan `frontend/src/components/catalog/catalog-explorer.tsx` |
| REQ-008 | Embed profil TikTok/Instagram resmi dan footer responsif | 4.1, 4.2 | `frontend/src/components/home/social-profile-links.tsx`, `frontend/src/components/home/tiktok-profile-embed.tsx`, `frontend/src/components/home/instagram-profile-embed.tsx`, `frontend/src/components/layout/footer.tsx` |
| REQ-009 | Pertahankan standar visual, kontrak, dan pagination | 2.2, 3.2, 4.2, 5.1 | Komponen beranda/OPAC/footer dan dokumentasi API |
| REQ-010 | Susunan beranda, Kelas DDC Terlaris, dan Buku Terbaru | 2.2, 2.4 | `frontend/src/app/(public)/page.tsx`, `frontend/src/server/catalog.ts`, `frontend/src/components/home/ddc-class-best-sellers.tsx` |
| REQ-011 | Impor delapan judul terverifikasi dengan dua eksemplar minimal | 1.1, 5.1 | `frontend/prisma/import-top100.ts` |
| REQ-012 | Carousel ulasan publik bergerak kontinu dan aksesibel | 2.2, 5.1 | `frontend/src/server/catalog.ts`, `frontend/src/components/home/review-carousel.tsx`, `frontend/prisma/seed-homepage-review-demos.ts` |
| REQ-013 | Hilangkan subjudul generik di bawah judul bagian | 2.2, 5.1 | `frontend/src/app/(public)/page.tsx`, `frontend/src/components/home/book-row.tsx`, `frontend/src/components/home/ddc-class-best-sellers.tsx`, `frontend/src/components/home/social-profile-links.tsx` |
| REQ-014 | Swipe carousel; chevron desktop kondisional di carousel buku/kategori | 2.2, 2.3, 5.1 | `frontend/src/components/home/book-row.tsx`, `frontend/src/components/home/ddc-class-chips.tsx` |
| REQ-015 | Label DDC baku; hanya gunakan kode DDC terverifikasi | 2.3, 2.4, 6.3 | `frontend/src/lib/ddc.ts`, `frontend/src/server/catalog.ts`, komponen chip dan kelas terlaris DDC |
| REQ-016 | Status, sumber, dan waktu verifikasi DDC; kode berubah memerlukan tinjauan ulang | 6.1 | `frontend/prisma/schema.prisma`, `frontend/src/lib/ddc-review.ts`, endpoint admin buku |
| REQ-017 | Master lokasi rak aditif, lokasi lama dan snapshot tetap utuh; salinan baru belum ditempatkan | 6.2 | Migrasi lokasi rak, `frontend/prisma/import-top100.ts`, `frontend/src/server/opname/` |
| REQ-018 | Admin mengelola zona dan menetapkan lokasi eksemplar tanpa memindahkan item sirkulasi | 6.2 | `frontend/src/app/api/v1/admin/lokasi-rak/route.ts`, halaman lokasi rak dan eksemplar |
| REQ-019 | OPAC/beranda hanya menampilkan DDC terverifikasi; beranda bebas angka/badge, detail merangkum lokasi tersedia | 6.3 | `frontend/src/server/catalog.ts`, halaman detail buku, komponen kartu/beranda |

## Gerbang yang Masih Harus Dituntaskan

- Terapkan migrasi DDC dan jalankan impor hanya pada database tester yang dituju; periksa kembali metadata dan jumlah eksemplar.
- Jalankan seluruh tes/build, lalu uji tampilan beranda dan OPAC pada desktop/ponsel.
- Embed profil mengikuti ketersediaan, privasi, dan tampilan yang diatur masing-masing platform.
- Pengujian visual/browser diserahkan kepada pengguna sesuai permintaan; jangan jalankan browser/UI test tanpa diminta.
