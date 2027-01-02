# Rencana Implementasi Katalog Fisik BILIK

**Status:** Implementasi V1 selesai dan tervalidasi; migration aditif diterapkan pada database uji yang dikonfirmasi pengguna.

**Indeks paket:** [00-indeks.md](00-indeks.md)

**Bukti dan blocker:** [08-inventory-verifikasi.md](08-inventory-verifikasi.md)

**Kebutuhan implementasi:** [10-kebutuhan-implementasi-v1.md](10-kebutuhan-implementasi-v1.md)

## Tujuan dan batas

Perbaiki integritas katalog/inventory dan kontrak lintas fitur tanpa merombak seluruh aplikasi. Pertahankan Next.js App Router, Prisma/PostgreSQL, Route Handler `/api/v1/**`, serta modular monolith yang ada. Perubahan schema dibatasi pada migration aditif untuk arsip Buku dan ISBN nullable; tidak ada migration model besar.

V1 hanya mengelola buku fisik. QR Code fisik sudah ada dan membawa nilai ID eksemplar; aplikasi menyimpan/mencocokkan nilai tersebut. Jangan membuat gambar QR atau ID pengganti yang tidak sesuai label. ISBN adalah pengenal terbitan yang berbeda dari ID item.

## Model dan fitur yang dipertahankan

```text
Buku -> Eksemplar -> Pinjaman -> Denda
  ├── Reservasi (tingkat judul; item opsional setelah dialokasikan)
  ├── Ulasan / Favorit
  └── Literasi (tautan Buku opsional + snapshot)
Eksemplar -> snapshot OpnameDetail
Eksemplar -> LokasiRak
```

- `Buku` saat ini menggabungkan metadata record katalog; `Eksemplar` adalah item fisik.
- Reservasi/antrean tetap di tingkat `Buku`; alokasi/pinjaman tetap memakai item.
- Denda tetap diturunkan dari Pinjaman; tidak menyimpan salinan DDC/ISBN/nomor panggil.
- Ulasan/Favorit tetap pada `Buku`; literasi tidak membutuhkan ketersediaan copy.
- DDC, kategori, nomor panggil, dan lokasi rak tetap konsep yang berbeda.
- `Karya`, `Manifestasi`, multi-DDC, authority, movement table, MARC export, SRU/CQL, e-book, serial, DRM, dan pemecahan microservice tidak termasuk scope V1 tanpa kebutuhan serta kontrak yang dibuktikan.

## Keputusan implementasi yang telah disetujui

| Topik | Implementasi sekarang | Keputusan yang dibutuhkan |
|---|---|---|
| ID eksemplar | Route create Buku dan seed/import dapat menghasilkan nilai `BK-*`; route tambah Eksemplar juga menerima ID manual | Simpan nilai pada QR fisik sebagai ID persis; jangan trim, ubah kapital, atau mengganti ID diam-diam. Jalur operasional tidak membuat item tanpa ID QR sumber |
| Pencocokan ID | DB unik pada teks mentah; checkout/return case-insensitive; opname memakai normalizer/pola sendiri | Terapkan kecocokan persis dan case-sensitive di resolver QR. `BK-1001` berbeda dari `bk-1001`; jangan trim atau mengganti nilai |
| Arsip dan hapus Buku | Route DELETE menolak pinjaman aktif lalu memberi `deleted_at` ke seluruh Eksemplar; tidak ada status arsip Buku, pemulihan khusus, atau pembatalan reservasi | Pisahkan **Arsipkan** yang dapat dipulihkan dari **Hapus permanen** yang diblokir bila ada riwayat/relasi yang harus dipertahankan |
| Stock opname | Proses sesi, scan, kondisi, snapshot, dan konfirmasi sudah ada; awal sesi menolak pinjaman aktif dan membatalkan reservasi aktif secara global | Tidak redesign UI/fitur opname. Resolver QR harus cocok persis; tambahkan tes regresi scan tanpa mengubah alur sesi |
| ISBN | Wajib/unik di Prisma; CRUD hanya memeriksa panjang minimal tiga karakter | ISBN boleh kosong/null bila tidak ada; nilai baru yang diisi harus lolos ISBN-10/13 dan check digit. Migration tidak menulis ulang nilai legacy |
| DDC | Satu kode opsional; source/status/timestamp; sintaks lokal tiga digit dengan desimal | Pertahankan subset dan provenance saat ini; jangan mengklaim jadwal DDC lengkap |

## Urutan pekerjaan aktif

### 1.1 Menjaga ID QR dan inventory

- Ubah alur produksi create/import agar setiap Eksemplar menerima ID yang benar-benar terdapat pada QR fisik.
- Hindari ID sintetis untuk stock operasional; seed tetap dipisahkan sebagai data demo.
- Terapkan perbandingan exact/case-sensitive pada input, pencarian ID, checkout, return, dan scan opname. Jangan mengubah kapitalisasi atau spasi payload menjadi ID lain; nilai hasil pemindaian harus sama persis dengan ID tersimpan.
- Tolak nilai yang tidak cocok. Sebelum mengubah resolver, laporkan pasangan data yang hanya berbeda kapitalisasi karena pencarian lama yang case-insensitive dapat memilih hasil secara ambigu; jangan menggabungkan atau mengubah nilainya otomatis.

**Acceptance:** hanya payload yang sama persis yang menemukan Eksemplar; `BK-1001` tidak cocok dengan `bk-1001`; duplikat teks persis ditolak; tidak ada transformasi ID diam-diam.

### 2.1 Menutup celah lifecycle Buku dan reservasi

- **Arsipkan** berarti menarik judul dari katalog aktif warga agar tidak dapat dicari/dipesan; record tetap terlihat di area admin dengan status Arsip dan aksi **Pulihkan**. Gunakan untuk judul yang sengaja ditarik dari koleksi aktif atau record katalog yang tidak lagi boleh dipakai; jangan arsipkan hanya karena stok sementara habis atau satu copy rusak.
- Saat mengarsipkan, tolak aksi bila masih ada pinjaman aktif/terlambat. Dalam transaksi yang sama, tandai Buku diarsipkan, batalkan reservasi `menunggu` dan `siap_diambil`, simpan alasan pembatalan, lepaskan copy yang sedang berstatus `direservasi`, catat audit, kirim notifikasi ke setiap pemohon, dan invalidasi cache katalog.
- Notifikasi menyebut judul, alasan spesifik yang diberikan admin (atau alasan standar “judul ditarik dari koleksi aktif”), serta bahwa warga dapat mengajukan kembali jika judul dipulihkan. Reservasi lama tetap batal setelah pemulihan; jangan menghidupkannya kembali otomatis.
- **Pulihkan** mengembalikan Buku ke katalog aktif dan membuat copy yang masih valid dapat ditemukan menurut status inventory-nya. Pulihkan tidak membatalkan riwayat audit atau mengaktifkan reservasi lama.
- **Hapus permanen** adalah aksi berbeda dan tidak dapat dipulihkan. Tolak bila ada pinjaman aktif/terlambat atau relasi/riwayat yang perlu dipertahankan (pinjaman/denda lama, reservasi, ulasan, favorit, literasi, opname, atau audit). Eksemplar tanpa relasi/riwayat boleh ikut dihapus bersama judul; status `rusak`/`hilang` sendiri tidak menghalangi. Jangan cascade-delete riwayat.

**Acceptance:** judul terarsip tidak dapat dicari/dipesan warga tetapi tetap muncul di daftar admin berstatus Arsip; reservasi aktif dibatalkan dengan alasan dan notifikasi; tidak ada pinjaman aktif yang ikut terhapus; Pulihkan mengembalikan judul tanpa mengaktifkan reservasi lama; Hapus permanen mengizinkan Eksemplar rusak/hilang hanya bila tidak ada pinjaman aktif maupun relasi/riwayat yang harus dipertahankan.

### 3.1 Menyamakan kontrak API

- Cocokkan path dan metode OpenAPI dengan Route Handler aktif; inventaris saat ini menemukan 77 file route dan 59 path terdokumentasi.
- Hapus/perbarui contoh stale (`staff/sirkulasi`, `EXM-*`, dan route yang tidak aktif) atau tandai bila memang kontrak legacy eksternal.
- Pertahankan `kode_barcode` sebagai alias kompatibilitas sampai migrasi nama disetujui; konsistensikan label UI/dokumentasi sebagai QR Code.
- Regenerasi `schema.d.ts` dari spesifikasi yang sudah benar dan tambahkan contract test.

**Acceptance:** seluruh endpoint yang disepakati punya path, metode, request/response, status error, dan contoh yang cocok dengan route; consumer lama tidak rusak.

### 4.1 Menata katalog warga dan discovery beranda

- Pertahankan pencarian teks judul/penulis/ISBN, kategori, penulis, dan filter “hanya tersedia”; tampilkan filter DDC yang sudah didukung API agar warga dapat memakai kelas/rentang DDC yang terverifikasi.
- Tidak perlu halaman khusus kategori: sediakan filter kategori di halaman Pencarian. Setiap Buku memakai satu kategori utama yang terkontrol; kategori final dipetakan dari koleksi nyata. Filter penulis, DDC, dan ketersediaan tetap terpisah; hierarki kategori/tag silang tidak dibuat pada V1.
- Terapkan filter pilihan sebagai irisan (AND), sedangkan pencarian teks tetap mencocokkan judul/penulis/ISBN (OR). URL menjadi sumber state yang bisa dibagikan dan pagination tetap cursor-based.
- Perbaiki semantik urutan “Paling relevan”: ketika ada query, urutkan berdasarkan kecocokan tepat/prefix/contains pada judul, lalu penulis, lalu ISBN; tanpa query, gunakan urutan Terbaru. Popularitas tetap modul Terpopuler di beranda; tidak perlu menambah sort popularitas di halaman Pencarian V1.
- Untuk “Buku Terpopuler”, hitung peminjaman yang benar-benar terjadi dalam 90 hari terakhir dari `Pinjaman` yang terhubung melalui `Eksemplar`; jangan menghitung antrean/reservasi atau rating.
- Saring judul yang memiliki sedikitnya satu Eksemplar aktif berstatus `tersedia` **sebelum** memilih Top 10, sehingga buku tanpa stok tidak mengambil slot dan kandidat berikutnya dapat menggantikannya.
- Jangan mengganti metrik 90 hari dengan pinjaman sepanjang masa ketika periode terkini kosong; tampilkan section hanya bila ada kandidat dengan peminjaman pada periode itu. Tie-break deterministik: pinjaman 90 hari, total sepanjang masa, judul, lalu ID. Rating bukan tie-break.
- Ketersediaan bukan filter global: daftar pencarian tetap dapat menampilkan judul yang sedang habis agar warga tahu koleksinya/antreannya; pengecualian stok berlaku khusus untuk modul Terpopuler sesuai kebutuhan pengguna.
- Pisahkan sumber ulasan unggulan dari kandidat Terpopuler bila perubahan eligibility membuat carousel ulasan ikut menyusut. Pertahankan kriteria ulasan existing (rating dan komentar) sebagai aturan ulasan, bukan faktor ranking katalog.

**Acceptance:** gabungan filter menghasilkan hitungan dan halaman yang konsisten; DDC yang belum terverifikasi tidak dapat dipakai untuk klasifikasi publik; urutan populer menggunakan window dan tie-break terdokumentasi; judul tanpa stok tidak mengisi slot Top 10; judul unavailable tetap dapat ditemukan tanpa filter “tersedia”.

### 5.1 Merapikan alur admin katalog dan inventory

- Pertahankan tiga area navigasi yang sudah ada: **Katalog Buku** untuk metadata judul, **Eksemplar** untuk setiap item/ID QR/status/rak, dan **Lokasi Rak** untuk master lokasi.
- Di Katalog Buku, sediakan quick tabs **Semua**, **DDC belum ditinjau**, dan **DDC terverifikasi** (menggantikan atau mempresentasikan filter status DDC yang sekarang); tambahkan filter kategori dan status ketersediaan/keberadaan eksemplar hanya bila query admin dapat menghitungnya secara benar.
- Kelompokkan form Buku menjadi tab/step **Bibliografi** (judul, penulis, penerbit, tahun, ISBN, kategori, sinopsis, cover) dan **Klasifikasi** (DDC, status/sumber verifikasi, nomor panggil). Jangan menaruh QR ID atau lokasi item pada metadata judul.
- Hapus konsep “jumlah eksemplar awal” yang menghasilkan ID sintetis dari alur create Buku. Simpan metadata judul dahulu, lalu daftarkan tiap item melalui Eksemplar dengan nilai ID yang benar-benar dibawa QR fisik serta lokasi rak yang valid.
- Di Katalog Buku tampilkan tautan/jumlah tersedia dan total eksemplar; pengelolaan ID, status, dan lokasi tetap berada di Eksemplar. Pengelolaan kode/zona/rentang DDC rak tetap di Lokasi Rak; rentang DDC tidak otomatis memindahkan item.
- Jangan menggabungkan ketiga halaman menjadi satu mega-form atau mengubah meja sirkulasi hanya demi konsistensi layar.

**Acceptance:** record Buku tidak membuat item fisik palsu; item baru memakai QR fisik yang unik; admin dapat menemukan data DDC yang belum ditinjau; perubahan metadata tidak mengubah status/lokasi item; navigasi ke item/rak tetap jelas.

### 6.1 Validasi ISBN dan DDC

- Setelah kebijakan disepakati, terapkan validasi yang sama pada API, seed, dan import.
- Ubah ISBN menjadi nullable sesuai keputusan agar Buku tanpa ISBN dapat dicatat; profilkan nilai existing sebelum migration dan jangan mengoreksi stored values otomatis.
- Bila ISBN diisi, validasi format/check digit ISBN-10 atau ISBN-13 pada input baru/edit; laporkan nilai existing yang tidak valid untuk penanganan terkontrol.
- Jangan menyatakan DDC subset lokal sebagai jadwal DDC lengkap atau mapping MARC 082 penuh.

**Acceptance:** contoh valid/invalid dan legacy yang disetujui punya hasil konsisten; sumber/status verifikasi tetap dapat diaudit.

### 7.1 Perluasan model (opsional, bukan blocker V1)

Buat rencana terpisah hanya jika kebutuhan grouping edisi, multi-DDC, histori pergerakan/query audit, atau pertukaran katalog disetujui. Rencana harus mencakup pemilik data, relasi, consumer, migration/backfill, rekonsiliasi, rollback, dan acceptance. Jangan membuat satu `Karya`/`Manifestasi` per Buku secara otomatis.

## Dampak yang wajib dipertahankan

- **Sirkulasi:** checkout/return selalu mengidentifikasi item; pertahankan FIFO, transaksi serializable, status pinjaman, audit, notifikasi, dan aturan denda.
- **Denda:** tetap terkait ke Pinjaman, bukan ke metadata katalog.
- **Ulasan/Favorit:** tetap terikat ke record `Buku`; tidak bergantung pada item yang tersedia.
- **Literasi:** pertahankan `buku_id` opsional dan snapshot judul/penulis.
- **Opname:** tidak ada redesign UI, snapshot, status, konfirmasi, atau kebijakan sesi. Resolver scan harus mengikuti pencocokan ID persis; uji regresi terarah untuk QR yang cocok persis dan penolakan perbedaan kapital/spasi.
- **Rak:** FK `LokasiRak` dipertahankan. `rentang_ddc` tidak digunakan sebagai aturan penempatan otomatis.

## Verifikasi implementasi berikutnya

Perubahan source harus menambah tes terarah untuk pencarian/filter DDC, ranking Terpopuler dengan stok dan window 90 hari, pemisahan rating dari ranking, exact-match ID QR/casing, arsip-pulihkan-hapus dan notifikasi reservasi, kontrak OpenAPI, serta pembuatan Eksemplar yang memakai ID fisik. Uji regresi resolver opname tanpa mengubah UI/alurnya. Jalankan unit test, typecheck, Prisma validation, serta route/database integration test pada lingkungan uji yang disetujui. Browser/UI/localhost bukan bagian dari audit ini dan tidak dijalankan.

Standar MARC 21, RDA, DDC, dan ISBN digunakan sebagai pemetaan/rujukan, bukan klaim sertifikasi. Rujukan resmi dan keterbatasan model dirangkum di [01-research.md](01-research.md) dan [00-standar-katalogisasi.md](../00-konteks/00-standar-katalogisasi.md).

## Task breakdown implementasi V1

Task berikut dijalankan bertahap. Jangan jalankan migration terhadap database sampai target koneksi dipastikan sebagai database uji yang disetujui. Perubahan UI divalidasi dengan tes kode, typecheck, lint, dan build; browser/localhost/UI testing tidak dijalankan.

### Phase 1: Foundational

- [x] T001 [Plan:1.1] Tambahkan regresi exact-match ID pada resolver opname di `frontend/src/server/opname/__tests__/` dan ubah pencarian scan di `frontend/src/server/opname/service.ts` agar mempertahankan payload persis.
- [x] T002 [Plan:1.1] Ubah lookup ID inventaris menjadi exact/case-sensitive pada `frontend/src/app/api/v1/admin/sirkulasi/route.ts`, `frontend/src/app/api/v1/admin/sirkulasi/konfirmasi-pinjam/route.ts`, `frontend/src/app/api/v1/admin/sirkulasi/pengembalian/route.ts`, `frontend/src/app/api/v1/admin/buku-tamu/route.ts`, dan `frontend/src/app/api/v1/admin/literasi/buku/route.ts`; tambah tes terarah.
- [x] T003 [Plan:1.1,5.1] Hilangkan jumlah eksemplar awal dan generator ID operasional dari `frontend/src/app/api/v1/admin/buku/route.ts` dan form `frontend/src/app/(admin)/admin/buku/page.tsx`; create Buku hanya menyimpan metadata.

### Phase 2: User story 1, siklus arsip dan ISBN

- [x] T004 [US1] [Plan:2.1,6.1] Tambahkan `Buku.archived_at` nullable dan jadikan `Buku.isbn` nullable di `frontend/prisma/schema.prisma`; buat migration aditif di `frontend/prisma/migrations/` tanpa mengubah isi ISBN legacy.
- [x] T005 [US1] [Plan:2.1] Implementasikan service arsip atomik di `frontend/src/server/` untuk memblokir pinjaman aktif, membatalkan reservasi aktif dengan alasan, melepaskan item yang direservasi, membuat notifikasi warga, mencatat audit, dan menginvalidasi cache.
- [x] T006 [US1] [Plan:2.1] Tambahkan aksi pulihkan dan hapus permanen yang menjaga riwayat pada `frontend/src/app/api/v1/admin/buku/[id]/route.ts` serta route aksi khusus bila diperlukan; tambah tes untuk konflik dan transaksi.
- [x] T007 [US1] [Plan:6.1] Tambahkan validator ISBN-10/13 dengan check digit dan terapkan pada API create/edit Buku; perbarui tes create/edit terkait.
- [x] T008 [US1] [Plan:2.1,4.1] Saring Buku Arsip dari katalog, detail, sitemap, dan jalur pengajuan/antrean warga pada `frontend/src/server/catalog.ts`, `frontend/src/app/api/v1/buku/[slug]/route.ts`, `frontend/src/app/api/v1/reservasi/pengajuan/route.ts`, `frontend/src/app/api/v1/reservasi/antre/route.ts`, dan `frontend/src/app/sitemap.ts`.

### Phase 3: User story 2, pencarian dan discovery

- [x] T009 [US2] [Plan:4.1] Terapkan ranking Terpopuler 90 hari dengan eligibility stok sebelum Top 10, tie-break deterministik, tanpa fallback lifetime, dan tanpa rating pada `frontend/src/server/catalog.ts`; tambah tes ranking.
- [x] T010 [US2] [Plan:4.1] Implementasikan urutan relevansi query judul/penulis/ISBN dengan cursor stabil di `frontend/src/server/catalog.ts`; tambah tes filter dan urutan.
- [x] T011 [US2] [Plan:4.1,5.1] Tampilkan filter DDC terverifikasi yang sudah didukung backend pada `frontend/src/components/catalog/catalog-explorer.tsx`; sinkronkan URL, state responsif, reset, dan pagination serta tambah tes builder/parser URL.

### Phase 4: User story 3, admin katalog dan kontrak

- [x] T012 [US3] [Plan:2.1,5.1] Tambahkan state/filter Arsip, aksi Arsipkan/Pulihkan/Hapus permanen, dan konfirmasi alasan pada `frontend/src/app/(admin)/admin/buku/page.tsx` tanpa membuat route UI baru.
- [x] T013 [US3] [Plan:5.1] Pisahkan bagian Bibliografi/Klasifikasi dan hapus kontrol jumlah eksemplar awal pada form Buku; pastikan pembuatan item tetap melalui `frontend/src/app/(admin)/admin/eksemplar/page.tsx` dengan QR fisik persis.
- [x] T014 [US3] [Plan:3.1] Sinkronkan kontrak `docs/02-api/openapi.yaml` dan generated schema `frontend/src/lib/api/schema.d.ts`; pertahankan `kode_barcode` sebagai nama field kompatibilitas.
- [x] T015 [Plan:1.1,2.1,3.1,4.1,5.1,6.1] Jalankan tes terarah dan penuh, `npm run typecheck`, `npm run lint`, `npx prisma validate`, OpenAPI type generation, serta production build dari `frontend/`; tanpa browser, localhost, atau UI test.

## Requirement Mapping

| REQ ID | Ringkasan | Plan items | Implementasi yang menjadi bukti |
|---|---|---|---|
| REQ-001 | ID Eksemplar sama persis dengan QR fisik; create Buku tidak membuat item | 1.1, 5.1 | `frontend/src/server/opname/service.ts`, route sirkulasi, route Eksemplar/Buku, tes resolver |
| REQ-002 | ISBN opsional dan validasi check digit untuk input baru | 6.1 | `frontend/prisma/schema.prisma`, migration ISBN nullable, validator, route Buku, tes |
| REQ-003 | Arsip Buku dapat dipulihkan dan tersembunyi dari warga | 2.1, 4.1, 5.1 | schema/migration, route Buku, `frontend/src/server/catalog.ts`, halaman admin, tes |
| REQ-004 | Reservasi dibatalkan dengan alasan dan notifikasi saat arsip | 2.1 | service arsip, model Reservasi/Notifikasi, tes transaksi dan route |
| REQ-005 | Hapus permanen menjaga riwayat dan menolak relasi historis | 2.1 | route aksi hapus, pemeriksaan relasi, tes konflik |
| REQ-006 | Filter katalog konsisten dan DDC publik hanya terverifikasi | 4.1 | `frontend/src/server/catalog.ts`, API katalog, `catalog-explorer.tsx`, tes |
| REQ-007 | Relevansi pencarian deterministik dan pagination stabil | 4.1 | `frontend/src/server/catalog.ts`, tes urutan/cursor |
| REQ-008 | Terpopuler memakai pinjaman 90 hari, stok sebelum Top 10 | 4.1 | `frontend/src/server/catalog.ts`, tes ranking |
| REQ-009 | Tanggung jawab UI admin tetap pada halaman yang ada | 5.1 | halaman Katalog Buku dan Eksemplar, validasi build/typecheck |
| REQ-010 | Stock opname tidak dirombak | 1.1 | resolver scan persis dan regression test |
| REQ-011 | Dampak sirkulasi, denda, ulasan, literasi dibatasi | 1.1, 2.1, 4.1 | tes regresi lintas fitur yang disentuh |
| REQ-012 | API/OpenAPI tetap cocok dan backward-compatible | 3.1 | `docs/02-api/openapi.yaml`, `frontend/src/lib/api/schema.d.ts`, tes route |

## Bukti validasi implementasi

- `npm test`: 61 file dan 211 tes lulus.
- `npm run typecheck`, `npm run lint`, `npx prisma validate`, dan `npm run api:types`: lulus.
- `npm run build`: lulus setelah migration diterapkan; 88 halaman statis berhasil diproses.
- Migration `202701020001_katalog_arsip_isbn_optional` diterapkan satu-satunya karena database target telah dikonfirmasi sebagai database uji. Status `prisma migrate status` kemudian menyatakan schema up to date.
- Tidak ada reset atau perubahan massal isi database. Tidak ada browser, localhost, atau UI test yang dijalankan.
