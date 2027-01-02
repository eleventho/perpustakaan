# Quality Gates dan Verifikasi

## Gate 1: model/catalog

- `Buku` tetap berbeda dari `Eksemplar`; jangan mengasumsikan ada Work/Manifestation;
- ISBN current contract adalah required/unique pada `Buku`; target mengizinkan null bila tidak ada ISBN dan mensyaratkan validasi ISBN-10/13/check digit bila diisi;
- DDC memiliki source/status/timestamp; format yang diterima API saat ini hanya subset numerik lokal;
- nomor panggil tidak dianggap identik dengan DDC;
- ID item harus cocok persis/case-sensitive dengan teks yang dibawa QR fisik; tidak ada trim/uppercase otomatis;
- foreign key lokasi rak aktif; rentang DDC rak bukan aturan yang ditegakkan;
- no orphan item/loan/reservation/opname detail.

## Gate 2: route compatibility

- `/api/v1/katalog` tetap;
- `/api/v1/buku/[slug]` tetap;
- admin `/api/v1/admin/buku/**` tetap;
- admin `/api/v1/admin/eksemplar/**` tetap;
- transaction route tetap menerima nilai ID dari QR fisik;
- route API aktif dan metode HTTP cocok dengan OpenAPI/generated schema;
- kontrak lama `kode_barcode` tetap kompatibel sampai alias/deprecation disetujui;
- contoh ID di dokumentasi tidak boleh membuat kode sintetis tampak sebagai label fisik.

## Gate 3: transaction

Uji:

- double loan terhadap eksemplar yang sama;
- reservation allocation conflict;
- FIFO promotion race;
- checkout rollback;
- return rollback;
- checkout/return hanya menerima ID QR yang sama persis (case-sensitive); beda kapitalisasi atau spasi tidak boleh resolve ke item;
- Arsip membatalkan reservasi aktif dengan alasan dan notifikasi, melepaskan copy yang direservasi, dan menolak saat ada pinjaman aktif;
- Pulihkan membuat Buku aktif kembali tetapi tidak mengaktifkan reservasi lama; Buku Arsip tetap terlihat bagi admin dan tidak terlihat/terpesan oleh warga;
- Hapus permanen ditolak bila ada pinjaman aktif atau relasi/riwayat yang perlu dipertahankan; Eksemplar tanpa riwayat dapat ikut dihapus, termasuk status rusak/hilang; tidak ada cascade-delete histori;
- fine calculation 24 jam;
- borrow/return transaction does not change metadata accidentally.

## Gate 4: katalog warga dan discovery

Uji:

- pencarian teks mencocokkan judul/penulis/ISBN dengan OR, sedangkan kategori, penulis, DDC, dan availability aktif digabung sebagai AND;
- filter DDC menolak parameter invalid dan tidak mengembalikan kode yang belum terverifikasi;
- query URL, cursor, urutan stabil, total hasil, dan load-more tetap konsisten untuk gabungan filter;
- `relevan` memeringkat kecocokan query sesuai urutan yang ditetapkan; tanpa query tidak salah dilabeli sebagai skor relevansi;
- daftar umum tetap menampilkan buku habis stok ketika filter “Hanya yang tersedia” tidak dipilih;
- batas 90 hari menggunakan zona waktu yang disepakati; item unavailable dikeluarkan sebelum Top 10 sehingga kandidat berikutnya mengisi slot;
- tidak ada fallback lifetime ketika window 90 hari kosong; tie-break deterministik; rating tidak memengaruhi ranking;
- ulasan unggulan tidak berubah hanya karena satu judul dikeluarkan dari kandidat Terpopuler;
- perubahan status/arsip Eksemplar menginvalidasi hasil discovery yang bergantung pada availability.

## Gate 5: alur admin katalog dan item

- daftar Katalog Buku memfilter status DDC, kategori, dan status inventory secara benar;
- warga memfilter kategori langsung di halaman Pencarian; tidak dibuat halaman khusus kategori; satu Buku memiliki satu kategori utama;
- tab/shortcut DDC hanya menyajikan status yang bersesuaian dan tidak menciptakan status bisnis baru;
- create Buku tidak membuat ID atau jumlah Eksemplar sintetis;
- create Eksemplar menerima dan menyimpan nilai pada QR fisik tanpa trim/uppercase otomatis, menolak duplikat persis, serta mempertahankan validasi lokasi rak aktif;
- Buku tanpa ISBN dapat disimpan dengan null; ISBN yang diisi harus lolos ISBN-10/13 dan check digit;
- perubahan metadata Buku tidak mengubah status/lokasi item; pengelolaan item dan master rak tetap pada area admin terpisah.

## Batas verifikasi stock opname

Stock opname tidak diubah atau diuji ulang sebagai fitur/UI dalam perombakan katalog ini. Pertahankan halaman, aksi, scan, snapshot, aturan sesi, dan konfirmasi existing. Resolver scan harus exact/case-sensitive: tambahkan regression test terbatas untuk memastikan nilai QR yang identik menemukan item yang benar dan beda kapitalisasi/spasi ditolak; jangan menambah popup Detail atau mengubah alur opname.

## Gate 6: review/fine/literacy

Uji:

- review/favorite tetap terikat ke `Buku` selama belum ada model Karya;
- fine can render without denormalized DDC;
- literacy activity snapshot remains readable;
- no DDC/ISBN storage inserted to Fine;
- no review or literacy transaction depends on physical copy availability.

## Gate 7: interoperability (conditional)

Saat export/adapter siap:

- MARC 21 bibliographic map has source mapping;
- MARC Holdings/location map has item mapping;
- ISBN field represented as identifier;
- DDC assignment represented in subject fields;
- call number represented in holdings/location equivalent;
- unknown values tidak ditulis sebagai text kosong yang ambigu;
- no MARC claim for fields not implemented.

Gate ini tidak wajib untuk V1 sebelum ada penerima/kontrak ekspor.

## Gate 8: security and audit

- catalog mutation admin-only;
- DDC mutation dibatasi admin; verifier identity belum tersimpan langsung pada record Buku;
- audit lokasi saat ini mencatat aktor/waktu/lokasi lama-baru; alasan khusus belum tersedia;
- public API tidak mengungkap borrower's private data;
- no service_role key in browser;
- no cross-user cache data.

## Gate 9: performance

- katalog uses cursor or paginated query;
- availability per page dihitung dengan aggregate;
- detail buku tidak fetch unrelated collection;
- bulk dropdown terbatas;
- DDC and QR Code query indexed;
- migration reconciliation can run by batch only if a schema migration is approved.

Unit test, typecheck, dan validasi schema tidak memerlukan browser atau server localhost. Audit ini tidak menjalankan UI/browser test; validasi UI adalah tahap terpisah.
