# Model Target Bertahap

## Prinsip

- target model harus teruji dengan kebutuhan sekolah;
- V1 hanya untuk koleksi fisik; e-book, serial, multimedia, dan DRM bukan bagian dari implementasi;
- tidak menambah entitas bibliografis hanya untuk meniru kosakata standar;
- eksemplar fisik dipertahankan sebagai inventory utama;
- setiap migration harus compatible dan reversible; saat ini belum ada migration model baru yang disetujui;
- database tetap PostgreSQL/Prisma untuk modular monolith.

## Model V1 yang terverifikasi

```text
Buku (record katalog lokal: ISBN, DDC, nomor panggil, kategori)
  1--N Eksemplar (ID item dari QR fisik, status, lokasi rak)
       1--N Pinjaman
       0--N Reservasi yang dialokasikan
       1--N detail snapshot stock opname

Reservasi -> Buku (pengajuan/antrean judul)
Ulasan/Favorit -> Buku
PesertaLiterasi -> Buku opsional + snapshot judul/penulis
Denda -> Pinjaman -> Eksemplar -> Buku
```

Model yang ada adalah batas V1 saat ini, bukan implementasi RDA lengkap. Saat ini ISBN masih required/unique pada `Buku`; kebijakan target mengizinkan ISBN null bila terbitan memang tidak memilikinya, dengan keunikan dipertahankan untuk nilai yang terisi. DDC satu kode opsional dengan source/status/timestamp; nomor panggil teks bebas; eksemplar memakai satu state operasional dan relasi lokasi rak.

## Phase A: stabilisasi tanpa model/entitas baru

Fase ini tidak menambah entitas atau tabel baru. Untuk merepresentasikan siklus Arsip/Pulihkan dengan aman, diperlukan perubahan aditif kecil pada `Buku` (misalnya `archived_at` nullable); jangan memakai `Eksemplar.deleted_at` sebagai penanda arsip satu judul. Selesaikan terlebih dahulu:

- identitas Eksemplar yang cocok dengan nilai pada QR fisik;
- exact-match/case-sensitive untuk ID QR; jangan trim, ubah kapital, atau mengubah payload menjadi nilai lain;
- penanganan reservasi aktif saat Buku diarsipkan;
- aksi arsip yang dapat dipulihkan, dibedakan tegas dari hapus permanen;
- kesesuaian OpenAPI/generated schema dengan route aktif;
- tidak ada perubahan kebijakan atau UI stock opname dalam scope katalog; perilaku sesi yang ada dipertahankan.

Jangan membuat ID item atau gambar QR di aplikasi untuk menggantikan label QR fisik.

## Model tambahan bersyarat (belum disetujui)

Entitas berikut hanya kandidat bila use case dan data profile membuktikan kebutuhannya:

```text
Karya
Manifestasi
IdentifikasiManifestasi
AuthorityPerson
AuthorityCorporate
ContributorAssignment
DdcAssignment
CallNumber
ItemMovement
CatalogSource
CatalogMutation
```

```text
Satu Karya -> beberapa record edisi/manifestasi hanya jika pengelompokan edisi memang dibutuhkan.
Satu record terbitan -> beberapa Eksemplar fisik tetap menjadi pola item.
```

Jangan membuat satu `Karya` dan satu `Manifestasi` untuk setiap `Buku` secara otomatis; itu hanya memindahkan baris ke tabel lain tanpa kemampuan pengelompokan yang diminta.

## Kategori dan filter katalog V1

- Tidak membuat halaman/area navigasi khusus kategori. Warga menggunakan filter kategori di halaman Pencarian.
- Satu Buku memiliki satu kategori utama ringkas, misalnya Fiksi, Sejarah, atau Teknologi; contoh tersebut kandidat untuk pemetaan ke koleksi nyata, bukan daftar final.
- DDC, penulis, dan ketersediaan tetap filter terpisah yang dapat digabung dengan kategori. V1 tidak menambahkan hierarki kategori atau tag/topik silang.

## Kandidat relasi bila kebutuhan terbukti

Relasi berikut adalah opsi desain, bukan state yang sudah ada:

```text
Karya 1--N Manifestasi
Manifestasi 1--N Identifikasi
Manifestasi 1--N DdcAssignment
Manifestasi 1--N ContributorAssignment
Manifestasi 1--N Eksemplar
Eksemplar 1--N PergerakanEksemplar
Eksemplar 1--N Reservasi
Eksemplar 1--N Pinjaman
```

Field yang mungkin dibutuhkan pada record edisi/manifestasi:

- judul;
- subjudul;
- edisi;
- penerbit;
- tahun terbit;
- bahasa;
- format fisik;
- sinopsis;
- cover;
- ISBN;
- slug;
- kategori lokal;
- call number;
- source/provenance.

Field yang tetap menjadi bagian item fisik:

- FK ke record terbitan yang disetujui;
- item identifier (field compatibility saat ini: `kode_barcode`);
- lokasi_rak_id;
- nomor_salinan;
- call_number;
- status fisik;
- status sirkulasi;
- tanggal perolehan;
- sumber perolehan;
- deleted_at.

## Kandidat authority

Authority hanya ditambahkan untuk entitas yang benar-benar dibutuhkan:

- person;
- corporate body;
- publisher;
- subject heading lokal.

Tahap awal dapat memakai:

- nama utama;
- nama varian;
- sumber authority;
- identifier external;
- peran contributor.

Jangan menambahkan authority graph penuh jika tidak ada workflow maintain atau sumber authoritative.

## Field yang tidak boleh diduplikasi

Jangan tambahkan ke Pinjaman/Denda/OpnameDetail:

- nomor panggil lengkap;
- DDC lengkap;
- ISBN lengkap;
- cover URL;
- full sinopsis;
- nama authority penuh;
- display category;
- display publisher.

Relasikan kembali ke Manifestasi dan ambil DTO field.

## Snapshot

Snapshot yang tersedia saat ini atau kandidat yang perlu alasan audit/report:

- ID item hasil scan;
- judul saat transaksi/opname;
- lokasi sistem saat opname;
- status sistem saat opname;
- nomor panggil/DDC hanya jika laporan historis membutuhkannya;
- acquisition cost jika laporan membutuhkan.

Stock opname saat ini menyimpan snapshot judul/penulis/lokasi dan status awal. Scan tidak menyimpan lokasi fisik temuan; jangan menyatakan opname dapat memvalidasi perpindahan rak.

## Format dan extension policy

Format dapat ditambah sebagai enum terbatas:

- fisik.

V1 hanya mengelola buku fisik. Tidak ada format e-book, file digital, DRM, repository, atau subscription pada implementasi awal.

## Identitas eksemplar dan QR Code

- ID alfanumerik eksemplar (misalnya `BK-1001`) tetap menjadi identifier yang dicari dan disimpan.
- QR Code fisik yang sudah ada adalah media pemindaian yang membawa ID tersebut, bukan jenis identifier baru.
- Route pembuatan Buku, seed, dan import saat ini dapat membuat nilai ID sintetis. Pada inventory operasional, nilai ID harus sama dengan QR fisik; seed harus diperlakukan sebagai demo, dan import tidak boleh membuat copy fisik tanpa ID sumber.
- Field database dan payload API `kode_barcode` tetap menjadi compatibility contract sementara. Perubahan istilah ke `kode_qr` perlu alias/deprecation dan contract test; perubahan nama tidak mengubah nilai ID.
- ISBN tetap identifier bibliografis terpisah dan tidak boleh dipakai sebagai ID eksemplar atau dipindai sebagai QR Code inventaris.
- Aplikasi hanya menyimpan dan mencocokkan nilai hasil pemindaian; aplikasi tidak membuat atau mencetak QR Code.
- Pemindai inventaris berbasis kamera membaca QR Code; pemindai perangkat keras mengirim nilai yang sama melalui input keyboard (HID).
- Pencocokan ID bersifat persis dan case-sensitive: payload `BK-1001` hanya cocok dengan nilai tersimpan `BK-1001`; `bk-1001` atau payload lain ditolak/tidak ditemukan. Tidak ada uppercase/trim otomatis atas nilai ID.

## Kebijakan ISBN V1

- ISBN boleh null/kosong bila terbitan memang tidak memilikinya; jangan mengarang nilai placeholder.
- Nilai ISBN yang diisi harus divalidasi sebagai ISBN-10 atau ISBN-13, termasuk check digit. Simpan keunikan untuk nilai non-null.
- Sebelum migration, profilkan nilai lama. Jangan mengubah, menebak, atau menghapus ISBN legacy secara otomatis; laporkan nilai bermasalah untuk koreksi terkontrol.

## Arsip, pemulihan, dan hapus permanen

- **Arsip** adalah status katalog, bukan penghapusan Eksemplar. Buku dan seluruh relasi/riwayatnya tetap tersimpan; judul tersembunyi dari warga dan tidak menerima reservasi baru, tetapi tetap dapat dicari admin di tampilan/filter Arsip.
- **Pulihkan** mengembalikan Buku ke katalog warga dan mengizinkan penggunaan lagi menurut status masing-masing Eksemplar. Reservasi yang dibatalkan saat pengarsipan tetap batal dan harus diajukan ulang.
- Arsipkan hanya saat judul sengaja ditarik dari koleksi aktif atau record tidak boleh dipakai lagi. Jangan menyembunyikan judul hanya karena stok habis atau ada satu Eksemplar rusak; gunakan status/ketersediaan item untuk itu.
- Sebelum arsip, tolak bila ada pinjaman aktif/terlambat. Batalkan reservasi `menunggu` dan `siap_diambil` secara atomik, simpan alasan, lepaskan Eksemplar yang sedang direservasi, dan kirim notifikasi kepada pemohon dengan alasan pembatalan.
- **Hapus permanen** adalah aksi terpisah, tidak dapat dipulihkan. Tolak jika ada pinjaman aktif/terlambat atau riwayat/relasi yang wajib dipertahankan (pinjaman/denda lama, reservasi, ulasan, favorit, literasi, opname, atau audit). Eksemplar tanpa relasi/riwayat boleh ikut dihapus bersama judul; status `rusak`/`hilang` sendiri bukan blocker. Jangan cascade-delete riwayat.
