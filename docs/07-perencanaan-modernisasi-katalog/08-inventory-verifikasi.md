# Inventory dan Verifikasi Cakupan

## Baseline repository

- git repository: aktif;
- top-level directories: 5;
- TypeScript/JavaScript effective LOC: 53.568 pada scope `frontend`;
- TypeScript/TSX authored files: 317;
- Route Handler `route.ts`: 77;
- App Router pages: 41;
- test files: 56;
- Prisma models: 50 entity/enum declarations in schema output scan;
- source code outside `frontend` not included in effective LOC except scripts/infra because scope is application runtime.

## Status audit sumber

**Audit domain katalog dan consumer langsung/indirek telah ditelusuri pada kode, schema, tes, seed/import, dan kontrak API yang ditemukan.** Ini bukan klaim bahwa setiap baris dari seluruh aplikasi yang tidak terkait katalog dibaca manual; 317 file TS/TSX dan 77 Route Handler adalah inventaris seluruh `frontend`, sedangkan audit mendalam berfokus pada graf `Buku`/ISBN/DDC/nomor panggil/Eksemplar/QR/lokasi dan seluruh fitur yang memakai relasi tersebut.

Audit tidak membaca atau memprofilkan record produksi, tidak menjalankan browser/UI test, dan tidak menyalakan localhost. Setelah implementasi V1, hanya status schema database uji yang dikonfirmasi pengguna yang diperiksa dan satu migration aditif diterapkan; nilai legacy tidak diperiksa atau ditulis ulang. Hasil ini membuktikan kode dan schema V1 pada working tree, bukan kecocokan setiap label QR fisik atau sign-off produksi. **Implementasi terbatas V1 selesai; profiling data sebelum cutover produksi dan keputusan migration model besar tetap di luar hasil ini.**

### Validasi working tree saat ini

- `npm test`: 61 test files dan 211 tests lulus.
- `npm run typecheck`, `npm run lint`, `npx prisma validate`, `npm run api:types`, dan `npm run build`: lulus.
- Migration `202701020001_katalog_arsip_isbn_optional` diterapkan setelah target dikonfirmasi sebagai database uji; `prisma migrate status` menyatakan schema up to date.
- Tidak ada reset atau pembaruan massal isi data. Tidak ada browser, UI test, atau localhost.
- Pemeriksaan link Markdown di `docs/` sebelumnya menemukan 0 link lokal rusak; pemeriksaan itu tidak diulang pada validasi implementasi terakhir.

Validasi ini bukan bukti bahwa nilai QR di database cocok dengan label fisik atau bahwa data memenuhi kebijakan produksi.

## Route inventory

Route API yang terdeteksi:

- 77 file `route.ts` di `frontend/src/app/api/v1`;
- domain paling relevan:
  - `admin/buku/**`;
  - `admin/eksemplar/**`;
  - `admin/lokasi-rak/**`;
  - `admin/sirkulasi/**`;
  - `admin/opname/**`;
  - `admin/denda/**`;
  - `admin/laporan/**`;
  - `buku/[slug]`;
  - `katalog/**`;
  - `reservasi/**`;
  - `ulasan/**`;
  - `profil/literasi/**`;
  - `admin/literasi/**`;

Inventory lengkap route dapat dilihat langsung pada App Router:

```text
frontend/src/app/api/v1
frontend/src/app/(public)
frontend/src/app/(warga)
frontend/src/app/(admin)
```

## Direct cross-feature dependencies

### Catalog

- `Buku`
- `Kategori`
- `Kode DDC`
- `Nomor panggil`
- `Eksemplar`
- `Lokasi rak`

### Circulation

- `Reservasi.buku_id`
- `Reservasi.eksemplar_id`
- `Pinjaman.eksemplar_id`
- `Eksemplar.status`
- `Eksemplar.lokasi_rak`
- `FIFO`

### Opname

- `OpnameSesi`
- `OpnameDetail`
- `Eksemplar`
- nilai ID eksemplar (`kode_barcode` pada kontrak kompatibilitas)
- `Lokasi snapshot`
- `Status fisik`

### Fine

- `Denda`
- `Pinjaman`
- `Eksemplar`
- `Judul`
- `Tanggal jatuh tempo`

### Review

- `Ulasan.buku_id`
- `Favorit.buku_id`
- `UlasanSnapshot`

### Literacy

- `SesiLiterasi`
- `PesertaLiterasi`
- `PesertaLiterasi.buku_id optional`
- `judul_buku_snapshot`
- `penulis_buku_snapshot`

## Items explicitly not affected

Tidak perlu redesign:

- password/authentication flow;
- account roles;
- guest visit recording;
- operational calendar;
- notification delivery mechanism;
- realtime transport;
- literacy page mechanics;
- review moderation UI;
- fine policy and tariff concept;
- reservation FIFO concept.

Field katalog hanya perlu adapter atau extended metadata pada item yang terhubung langsung.

## Items with low impact

- Denda;
- ulasan;
- literasi page flow;
- notifikasi;
- laporan ulasan;
- kalender literasi;
- administrative calendar.

These areas should receive compatibility tests, not a full catalog redesign.

## Repository boundary

- `frontend/` is the only application runtime discovered in the current tree.
- `backend/` currently contains only `.gitkeep`; no second backend implementation was found.
- `infra/` contains local database/development configuration and documentation, not a parallel catalog runtime.
- `scripts/` contains QA, browser verification, and asset utilities; it is not a second application backend.

## Pemetaan kesiapan berdasarkan pemeriksaan awal

| Area | Bukti pada working tree | Penilaian |
|---|---|---|
| Identitas eksemplar | `Eksemplar.kode_barcode` unik; route sirkulasi mencari eksemplar dari nilainya; pemindai kamera memakai format `QR_CODE` dan mengirim teks hasil decode | QR fisik tetap dipakai sebagai input. Aplikasi menyimpan/mencocokkan nilai ID yang sama; tidak perlu membuat QR Code di aplikasi |
| Katalog dan DDC | `Buku` sudah memiliki ISBN, nomor panggil, kode DDC, status verifikasi, sumber, dan waktu verifikasi; form/API dan helper verifikasi sudah ada | Jangan membuat `DdcAssignment` atau memindahkan field sebelum kebutuhan multi-DDC/riwayat klasifikasi dibuktikan |
| Lokasi rak | `LokasiRak`, relasi `Eksemplar.rak`, migrasi, serta route admin lokasi rak sudah ada | Perlakukan sebagai implementasi yang sudah ada; task rencana hanya boleh berupa gap konkret, bukan membuat ulang |
| Sirkulasi | `Reservasi` menyimpan `buku_id` dan `eksemplar_id` opsional; `Pinjaman` terikat ke `eksemplar_id`; alur memakai transaksi serializable, FIFO, audit, dan realtime | Batas copy-oriented masuk akal. Migrasi harus menjaga kedua relasi dan perilaku transaksi |
| Denda, ulasan, opname, literasi | Denda -> Pinjaman; ulasan/favorit -> Buku; opname -> Eksemplar dengan snapshot; buku literasi opsional | Dampak katalog rendah-menengah; cukup adapter dan tes kontrak kecuali kebutuhan data baru ditemukan |
| Pemisahan Karya/Manifestasi | Model itu belum tampak di schema/runtime saat ini; pemetaan satu-ke-satu masih berupa proposal | Belum siap diputuskan/diimplementasikan tanpa kebutuhan nyata edisi, pengelompokan karya, atau impor/ekspor yang memerlukannya |
| ISBN | `Buku.isbn` kini nullable dan unik untuk nilai non-null; migration aditif sudah diterapkan pada database uji | Nilai baru yang diisi divalidasi ISBN-10/13/check digit. Data legacy tidak diubah; profiling sebelum cutover produksi tetap diperlukan |
| MARC/SRU | Disebut sebagai rencana interoperabilitas; belum ada kontrak mitra/format ekspor yang menjadi acceptance V1 | Jadikan fase opsional setelah ada konsumen dan contoh rekaman yang disepakati |
| Audit consumer katalog | Relasi Buku/ISBN/DDC/nomor panggil/Eksemplar/QR/lokasi ditelusuri ke route, helper, transaksi, opname, denda, ulasan/favorit, literasi, seed/import, tes, dan kontrak API | Cakupan katalog telah diaudit; audit tidak mengklaim membaca manual semua file aplikasi yang tidak terkait katalog |

### Gate sebelum cutover produksi atau migration model besar

1. Sebelum cutover produksi, profilkan ISBN, DDC, nomor panggil, lokasi, dan ID item pada salinan data yang disetujui. Migration V1 hanya mengubah nullability ISBN dan menambah kolom arsip; migration itu tidak memeriksa atau menulis ulang nilai legacy.
2. Bandingkan sampel ID Eksemplar dengan label QR fisik dan laporkan pasangan case-variant sebelum mengandalkan resolver exact-match pada cutover. Jangan ubah atau gabungkan ID otomatis.
3. Pertahankan keputusan V1 yang telah diterapkan: QR exact/case-sensitive; arsip dapat dipulihkan dan membatalkan reservasi aktif dengan alasan/notifikasi; hapus permanen menjaga riwayat dan diblokir bila ada relasi historis. Stock opname bukan UI/fitur yang diubah.
4. Sinkronisasi route/API/OpenAPI/generated schema sudah dilakukan dan tes kode lulus; contract testing terhadap integrasi eksternal tetap memerlukan consumer/kontrak nyata.
5. Migration model Karya/Manifestasi, multi-DDC, histori pergerakan, atau interoperabilitas hanya dibuat bila kebutuhan konkret disetujui, beserta backfill, rekonsiliasi, dan rollback.

**Putusan: implementasi terbatas katalog V1 selesai pada kode dan database uji; BELUM ada sign-off cutover produksi atau persetujuan migration model besar.** Peta relasi dan batas dampak tetap berlaku. Temuan non-katalog dan bukti historis UI/E2E di bawah bukan bagian dari implementasi katalog V1 dan belum divalidasi ulang.

## Audit kode katalog dan kesiapan implementasi

### Hubungan data yang benar-benar berlaku

```text
Buku (metadata katalog, ISBN, DDC, nomor panggil)
  ├── Eksemplar (ID item yang dibawa QR fisik, status, LokasiRak)
  │     ├── Pinjaman -> Denda
  │     └── snapshot OpnameDetail
  ├── Reservasi (tingkat judul; eksemplar_id terisi saat copy dialokasikan)
  ├── Ulasan / Favorit
  └── PesertaLiterasi (opsional; snapshot judul/penulis)
```

- **Sirkulasi:** pengajuan/antrean dikelola pada `Buku`; alokasi, checkout, return, dan pinjaman memakai `Eksemplar`. FIFO dan transaksi serializable tidak memerlukan DDC/ISBN di record transaksi.
- **Denda:** relasi `Denda -> Pinjaman -> Eksemplar -> Buku`; tidak perlu menyalin DDC, ISBN, atau nomor panggil ke Denda.
- **Ulasan/Favorit:** saat ini langsung mengacu ke `Buku`, bukan `Karya` dan bukan `Eksemplar`. Tidak ada alasan mengubahnya hanya karena istilah RDA.
- **Literasi:** boleh menyimpan `buku_id`, tetapi tetap memiliki snapshot judul/penulis dan tidak membutuhkan copy fisik.
- **Stock opname:** snapshot menyimpan identitas/metadata/lokasi sistem/status awal; scan menyimpan ID dan kondisi tersedia/rusak. Item yang belum dipindai ditandai hilang setelah sesi diselesaikan, dan status inventory baru diterapkan saat konfirmasi. Alur scan tidak menerima lokasi temuan.
- **Lokasi:** `Eksemplar.lokasi_rak` berelasi ke `LokasiRak`; perubahan rak mencatat aktor, waktu, nilai lama/baru ke audit, tetapi tidak meminta alasan khusus. `rentang_ddc` hanya teks dan tidak mengatur rak otomatis.

### Temuan kode: baseline dan status setelah V1

| Prioritas | Temuan terverifikasi | Dampak dan tindakan sebelum cutover |
|---|---|---|
| P1 | **ID item sintetis berisiko tidak sama dengan QR fisik.** Baseline lama membuat `BK-*` pada pembuatan Buku; V1 kini membuat metadata Buku terpisah dari Eksemplar dan menerima ID QR ketika Eksemplar ditambahkan. Seed/import lama masih perlu dipastikan tidak dipakai sebagai sumber stok produksi. | Alur admin V1 menyimpan ID Eksemplar yang diberikan secara persis. Sebelum produksi, cocokkan sampel ID tersimpan dengan label fisik; jangan mengubah atau menggabungkan ID otomatis. Tinjau seed/import sebagai sumber data terpisah bila akan dipakai untuk produksi. |
| P1 | **Lookup ID dahulu tidak konsisten.** Baseline lama punya resolver case-insensitive dan normalisasi uppercase pada beberapa jalur. | V1 mengubah jalur scan operasional menjadi exact/case-sensitive dan menambah regresi tes; perbedaan kapital/spasi sekarang tidak dinormalisasi. Profilkan pasangan case-variant lama sebelum cutover agar dampaknya diketahui, tanpa mengubah nilai otomatis. |
| P1 | **Lifecycle Arsip sebelumnya tidak lengkap.** Baseline `DELETE /admin/buku/[id]` tidak menyembunyikan Buku dengan tegas, membatalkan reservasi, atau menyediakan pemulihan. | Sudah ditangani V1: arsip/pulihkan terpisah, reservasi aktif dibatalkan dengan alasan/notifikasi, dan hapus permanen dipisahkan serta dibatasi relasi/riwayat. |
| P1 | **OpenAPI dahulu tidak cocok dengan route aktif.** Inventory baseline menemukan endpoint katalog/sirkulasi yang tidak didokumentasikan dan path stale. | Kontrak API dan generated TypeScript schema yang terkait V1 sudah diselaraskan. Sinkronisasi ini tidak menyatakan semua 77 Route Handler telah diaudit ulang atau semua kontrak consumer eksternal telah diuji. |
| Di luar scope katalog | **Awal stock opname membatalkan reservasi secara global.** Sesi ditolak bila ada pinjaman aktif, tetapi semua reservasi/pengajuan `menunggu`/`siap_diambil` dibatalkan, copy direservasi dilepas, warga diberi notifikasi, lalu snapshot semua item aktif dibuat. | Fakta ini dipertahankan sebagai catatan integrasi saja; tidak mengubah kebijakan, UI, scan, atau sesi opname dalam pekerjaan katalog. |
| P2 | **Baseline ISBN mewajibkan dan tidak memvalidasi check digit.** | V1 menjadikan ISBN nullable dan memvalidasi ISBN-10/13 untuk input baru. Migration uji tidak menulis ulang ISBN legacy; profiling data tetap pekerjaan sebelum produksi. ISBN penerbit tetap berbeda dari QR inventaris. |
| P2 | **DDC adalah subset lokal, bukan implementasi penuh.** Saat ini ada satu kode opsional, source/status/waktu; API/helper hanya menerima tiga digit numerik dengan desimal opsional. Tidak ada edisi WebDewey atau verifier langsung pada `Buku`. | Cukup untuk penggunaan lokal bila dipahami sebagai subset. Jangan klaim full DDC/RDA/MARC 082. Tambahkan provenance/assignment hanya untuk kebutuhan yang terbukti. |
| Di luar scope katalog | **Opname tidak memvalidasi lokasi fisik.** Lokasi di snapshot adalah lokasi sistem; `pindaiOpnameSchema` hanya menerima ID dan kondisi. `salah_lokasi` ada pada enum/label, tetapi tidak dapat dikirim sebagai kondisi scan. | Tidak berubah atau dikembangkan pada pekerjaan katalog ini; verifikasi rak fisik adalah scope terpisah. |
| P2 | **Nama barcode masih tertanam sebagai kontrak internal/API.** Field DB/DTO memakai `kode_barcode`; beberapa nama/query/contoh masih `barcode`. UI dapat menyebut QR Code, tetapi rename global berisiko memutus konsumen. | Pertahankan alias kompatibilitas; rencanakan perubahan istilah field/path dengan inventaris consumer, deprecation/versi, dan contract test. ISBN barcode penerbit tetap istilah berbeda dari QR inventaris. |
| P2 | **Kode SQL legacy sirkulasi/reservasi tidak terbukti sebagai runtime aktif.** Route aktif menggunakan Prisma; pencarian static import tidak menemukan pemanggilan Route Handler ke `server/domain/sirkulasi.ts`/`reservasi.ts`, sedangkan modul reservasi lama masih dirujuk tes. | Jangan mengubah lalu menganggap route modern ikut berubah. Tandai legacy dan tentukan apakah diperbarui untuk tes, dipindahkan, atau dihapus pada pekerjaan terpisah. |

### Keselarasan dengan referensi standar

- Library of Congress MARC 21 082 menjelaskan nomor DDC beserta sumber/edisi; MARC Holdings 852 menjelaskan lokasi; 876-878 menjelaskan item information. Data lokal saat ini belum cukup untuk klaim record MARC lengkap.
- Perpusnas menjelaskan ISBN sebagai nomor unik 13 digit untuk terbitan buku. Ini menguatkan pemisahan ISBN dari ID satu item.
- OCLC DDC dan RDA Toolkit adalah rujukan katalogisasi; Koha/SLiMS adalah contoh perangkat lunak, bukan dasar sertifikasi BILIK.
- **Kesimpulan standar:** model saat ini masuk akal sebagai katalog/inventory fisik modular monolith untuk V1, tetapi belum compliant penuh/tersertifikasi MARC 21, RDA, atau DDC. Mapping interoperabilitas merupakan opsi, bukan blocker V1.
- Tidak ditemukan kebutuhan untuk e-book, DRM, serial, microservice split, model Karya satu-ke-satu, multi-DDC, atau ekspor MARC pada V1.

### Status kesiapan

- **V1 katalog selesai dan tervalidasi di kode/database uji:** filter katalog, Terpopuler, pengelolaan Buku/Eksemplar, lifecycle arsip, validasi ISBN, exact QR, dan kontrak terkait sudah diimplementasikan.
- **Belum sebelum produksi:** profiling nilai legacy pada salinan database yang disetujui dan pencocokan sampel ID QR dengan label fisik. Migration uji tidak memeriksa kecocokan atau validitas seluruh data lama.
- **Bukan bagian V1:** migration model Karya/Manifestasi, multi-DDC, histori pergerakan, rename kontrak field, redesign stock opname, dan klaim kepatuhan standar penuh.
- Validasi terbaru: 61/61 test files dan 211/211 tests lulus; typecheck, lint, Prisma validate, OpenAPI type generation, dan production build lulus. Tidak ada browser, UI test, atau localhost.

## Bukti UI/E2E terdahulu (di luar audit kode ini)

Catatan di bagian ini berasal dari pemeriksaan sebelum implementasi V1 dan tidak dijalankan ulang setelahnya. Perlakukan temuan sebagai bukti historis yang perlu divalidasi bila menjadi scope kerja berikutnya, bukan sebagai hasil validasi UI terbaru.

Bagian berikut mempertahankan hasil pemeriksaan terdahulu sebagai konteks historis. Audit kode lanjutan ini tidak menjalankan ulang browser/UI/E2E/localhost dan tidak memakai temuan UI tersebut sebagai bukti status katalog.

### Perintah dan hasil

- `npm run e2e -- --reporter=line` gagal sebelum suite E2E berjalan. Tidak ditemukan `playwright.config.*`; perintah `playwright test` lalu ikut menemukan test Vitest di `src/**/__tests__/**`, yang gagal karena modul `next/server` dan konteks `vitest` tidak tersedia di runner Playwright.
- E2E terarah dengan `npx playwright test e2e/accessibility-and-images.spec.ts e2e/reservation-submission.spec.ts --reporter=line` menemukan 4 test dan keempatnya gagal.
- Tiga tes Axe menemukan pelanggaran serius `label-content-name-mismatch` pada tautan Instagram dan TikTok di footer. Tes gambar tidak mencapai assertion gambar setelah assertion Axe gagal.
- Tes pengajuan pinjaman memakai data detail tanpa properti `slug`. Halaman mengarahkan ulang berdasarkan `detail.slug`, sehingga fixture berakhir pada 404; snapshot juga menunjukkan dialog pemasangan PWA menutupi halaman dan mencegat klik. Spot-check terpisah lulus setelah fixture memberi `slug: "buku-1"` dan preferensi prompt PWA dibuat deterministik. Ini membuktikan alur UI dengan fixture tersebut, bukan keseluruhan alur produksi/database.
- `npm run check:contrast` menjalankan TypeScript melalui `node` secara langsung dan gagal. Checker yang sama dapat dijalankan melalui `npx tsx ..\\scripts\\check-contrast.ts`; hasilnya tiga pasangan token gagal ambang.

### Temuan yang perlu ditutup sebelum sign-off

Temuan UI/E2E berikut berasal dari audit sebelumnya, tidak dijalankan ulang setelah V1, dan bukan blocker untuk penyelesaian migration katalog uji. Validasi ulang bila pekerjaan UI/accessibility terpisah dimulai.

| Prioritas | Temuan dan bukti | Dampak / tindakan verifikasi |
|---|---|---|
| P1 | **Baseline ID eksemplar sintetis belum dijamin cocok dengan label fisik.** V1 sudah memisahkan pembuatan metadata Buku dan penambahan Eksemplar dengan ID yang diberikan; sumber seed/import lama belum menjadi alur produksi yang disetujui. | Untuk cutover, cocokkan sampel ID tersimpan dengan label fisik dan tinjau seed/import hanya jika dipakai untuk ingest produksi. Jangan membuat atau mengubah ID/QR fisik otomatis. |
| P1 | **Baseline pencocokan kode tidak seragam.** Sebelum V1, checkout/pengembalian mencari `kode_barcode` secara case-insensitive dan helper opname mengubah kode menjadi huruf besar. | V1 telah mengubah resolver operasional ke exact/case-sensitive dan menambah regresi tes; tidak ada normalisasi ID. Verifikasi data case-variant lama sebelum cutover, tanpa migrasi pengubahan ID otomatis. |
| P1 | **Tes E2E belum dapat dijalankan lewat script standar.** Script `e2e` hanya menjalankan `playwright test`, tanpa konfigurasi pemisah direktori. | Tambahkan konfigurasi runner yang mengunci `testDir`/pola ke `e2e/`, lalu jalankan suite terhadap fixture data deterministik. Jangan menyamakan hasil ini dengan kegagalan test unit. |
| P1 | **Nama aksesibel tautan sosial tidak memuat label yang terlihat.** `aria-label` Instagram/TikTok menyebut nama resmi sekolah, sedangkan teks terlihat adalah handle akun. Axe melaporkan `label-content-name-mismatch` pada beranda, katalog, dan detail buku. W3C mengaitkannya dengan WCAG 2.5.3, Label in Name, Level A. | Selaraskan accessible name dengan handle yang tampil; jalankan lagi tes Axe. Referensi: [W3C SC 2.5.3](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html). |
| P1 | **Fallback cover mengarah ke aset yang tidak ada.** Log server saat E2E mencatat 404 untuk `/images/defaults/cover-umum.webp`; `BookCover` juga merujuk tujuh file kategori yang tidak ada di `frontend/public/images/defaults/`. Folder hanya berisi `cover-default.webp` dan `cover-defaults.webp` sebagai kandidat cover umum. | Pilih aset yang memang tersedia atau tambahkan aset setelah persetujuan; audit setiap referensi gambar terhadap file publik dan jalankan assertion gambar terpisah agar kegagalan Axe tidak melewatinya. |
| P2 | **Tiga pasangan token gagal ambang pada checker.** `#737373` di atas `#F5F5F5` menghasilkan 4.35:1; `#E5E5E5` di atas putih menghasilkan 1.26:1 untuk input border dan border. | Petakan pemakaian tiap token ke konteks dan ukuran visual sebelum mengganti token global; uji pasangan teks minimal 4.5:1 dan batas kontrol yang bermakna minimal 3:1. |
| P2 | **Istilah QR belum konsisten di kontrak dan kode internal.** UI sirkulasi menampilkan “QR Code”, tetapi implementasi masih memakai nama seperti `barcodeInput`, query `?barcode=`, `cocok_barcode`, `FORMAT_BARCODE_TIDAK_VALID`, serta properti `barcode` pada data demo. | Pertahankan `kode_barcode` dan kontrak lama selama kompatibilitas API; inventarisasi consumer kontrak lain, lalu rencanakan nama QR yang baru hanya dengan alias/versi dan tes kontrak. Nama internal dan dokumentasi non-kontrak dapat diseragamkan terpisah. |
| P2 | **Konten banner mengandung tujuan kosong dan tanggal lampau.** Dua slide utama dan banner Pekan Literasi memakai `href="#"`; kampanye SPMB menyebut pendaftaran sebelum 31 Desember 2026, yang sudah lewat pada tanggal audit. | Hapus banner kedaluwarsa atau minta konten/tanggal/URL yang sudah dikonfirmasi. Tautan placeholder harus punya tujuan nyata atau tidak ditampilkan. |
| P2 | **Carousel bergerak otomatis setiap enam detik tanpa kontrol pause yang terlihat.** Kode berhenti ketika pointer/keyboard berada di carousel, tetapi tidak menyediakan tombol pause/resume untuk pengguna. | Tambahkan kontrol eksplisit atau matikan auto-advance. WCAG 2.2 SC 2.2.2 mewajibkan mekanisme pause/stop/hide untuk gerakan otomatis yang memenuhi kondisi; [referensi W3C](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html). |
| P2 | **Prompt pemasangan PWA dapat menjadi dialog pemblokir.** Komponen global membuka dialog saat browser menyediakan mekanisme pemasangan. Snapshot E2E menunjukkan overlay mencegat klik pada halaman detail. | Pastikan prompt tidak menghalangi tugas utama, dapat ditunda, dan preferensi penolakan dihormati; uji pada browser yang mendukung event pemasangan. |
| P2 | **Beranda tidak memiliki `h1` pada pemeriksaan browser sebelumnya.** | Tetapkan satu heading tingkat halaman yang menjelaskan fungsi katalog tanpa menambah slogan atau klaim yang tidak bersumber; ulangi pemeriksaan heading/landmark. |
| P3 | **Fallback embed Instagram tidak sejelas TikTok.** Instagram dimuat secara lazy, tetapi tidak menangani kegagalan embed; TikTok menyediakan status dan tautan profil. Request Instagram pernah diblokir pada lingkungan audit, sehingga ini membuktikan risiko dependensi eksternal, bukan kegagalan universal. | Sediakan fallback profil/tautan yang tetap berfungsi saat skrip pihak ketiga gagal atau diblokir. |

## Tindak lanjut stock opname (2027-01-02)

- Jika QR yang sudah terverifikasi dipindai kembali dengan kondisi berbeda, sistem meminta konfirmasi perubahan langsung dari kondisi lama ke kondisi baru. Konfirmasi memperbarui temuan tetapi mempertahankan status terverifikasi; inventaris utama tetap menunggu konfirmasi sesi.
- Koreksi mencatat nilai lama/baru, barcode, pelaku, dan waktu ke audit. Kondisi lama yang dikirim saat konfirmasi diperiksa kembali di server agar perubahan bersamaan oleh Admin lain tidak tertimpa.
- Aksi **Batalkan verifikasi** tetap tersedia pada baris terverifikasi dan tetap berbeda dari koreksi kondisi. Menu aksi diarahkan ke dalam viewport dengan collision padding pada layar sempit.
- Panel utilitas samping pada workspace admin dibatasi ke lebar viewport dan isi modul dapat menyusut pada layar sempit. Karena panel berasal dari layout admin bersama, pembatasannya konsisten pada Data Warga, Stock Opname, dan tab admin lainnya.
- Ini merupakan tindak lanjut terbatas pada pemindaian/koreksi temuan, bukan redesign stock opname atau verifikasi lokasi fisik.

## Putusan akhir audit kode

Dokumen perencanaan `00`–`09` sudah diselaraskan: V1 mempertahankan model `Buku`/`Eksemplar` yang ada; perbandingan sebelum/sesudah merinci pencarian warga, popularitas beranda, dan alur admin. Stock opname tetap dipetakan sebagai batas integrasi tetapi bukan scope UI/fitur; usulan model baru ditandai bersyarat, bukan wajib.

**Keputusan kesiapan:** V1 katalog warga/admin yang dipetakan pada [09-perbandingan-sebelum-sesudah.md](09-perbandingan-sebelum-sesudah.md) sudah diimplementasikan; migration aditif ISBN/arsip telah diterapkan ke database uji yang dikonfirmasi. Yang belum adalah profiling data legacy dan verifikasi label QR fisik sebelum cutover produksi, serta keputusan terpisah untuk perubahan model besar atau interoperabilitas. Audit katalog V1 tidak merombak stock opname; tindak lanjut terbatas untuk koreksi kondisi scan dicatat di atas. Klaim kepatuhan standar penuh dan hasil profiling produksi tidak termasuk audit ini.
