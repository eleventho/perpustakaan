# Standar Katalogisasi BILIK

## 1. Tujuan dan batas klaim

Dokumen ini menetapkan kebijakan data internal BILIK untuk katalog buku fisik, eksemplar, klasifikasi, nomor panggil, lokasi, dan identitas transaksi.

MARC 21, RDA, DDC, dan ISBN dipakai sebagai **referensi pemetaan sesuai perannya**, bukan bukti bahwa aplikasi telah mengimplementasikan atau tersertifikasi penuh terhadap standar tersebut. Perpusnas adalah rujukan nasional untuk ISBN; katalogisasi lokal tidak menggantikan proses registrasi atau verifikasi ISBN oleh Perpusnas.

V1 hanya mengelola buku fisik. E-book, serial, multimedia, DRM, dan layanan pinjam digital berada di luar cakupan.

## 2. Hierarki objek

```text
Karya
  └── Ekspresi/edisi
       └── Manifestasi/format
            └── Item eksemplar fisik
                 └── Transaksi dan peristiwa
```

| Konsep | Makna | Representasi aplikasi saat ini | Kebijakan V1 |
|---|---|---|---|
| Karya | Konten intelektual abstrak | Belum menjadi entitas tersendiri | Jangan membuat entitas `Karya` tanpa kebutuhan pengelompokan karya yang nyata |
| Edisi/manifestasi | Terbitan atau edisi yang dideskripsikan katalog | Metadata bibliografis berada pada `Buku`; tidak ada pemisahan model formal | Perlakukan `Buku` sebagai record katalog lokal. Evaluasi edisi berbeda dari data koleksi dan kebutuhan pengguna, bukan dari nama standar saja |
| Item eksemplar | Satu barang fisik yang dapat dipinjam | `Eksemplar` | Satu ID stabil untuk satu item fisik |
| Nomor panggil | Penanda penelusuran/penempatan koleksi | `Buku.nomor_panggil` berupa teks bebas | Jangan samakan dengan DDC atau lokasi rak; struktur lebih lanjut hanya bila proses kerja membutuhkannya |
| DDC | Klasifikasi subjek | `kode_ddc`, status verifikasi, sumber, dan waktu verifikasi pada `Buku` | Pertahankan bukti sumber dan status; jangan klaim validasi penuh atas jadwal DDC |
| ISBN | Pengenal terbitan buku | `Buku.isbn` saat ini wajib dan unik pada database | Target V1 mengizinkan null bila terbitan tidak memiliki ISBN; nilai yang ada tetap unik dan divalidasi sebagai ISBN bila diisi. Tetap terpisah dari ID eksemplar |
| ID eksemplar | Pengenal satu item fisik | `Eksemplar.kode_barcode` (nama field kompatibilitas lama) | Simpan nilai yang memang dibawa QR fisik; aplikasi tidak membuat ID inventaris atau gambar/cetakan QR |
| Rak | Lokasi fisik penempatan barang | `LokasiRak`, direlasikan dengan `Eksemplar` | Gunakan lokasi aktif; `rentang_ddc` saat ini hanya informasi, bukan aturan penempatan otomatis |

## 3. Aturan objek

### Karya dan edisi

- Judul yang sama tidak otomatis merupakan satu manifestasi.
- Dua edisi dengan ISBN berbeda tidak boleh dianggap satu record bibliografis hanya karena judul dan penulisnya sama.
- ISBN adalah identitas untuk satu produk terbitan pada kombinasi format dan edisi tertentu. ISBN bukan identitas karya universal.
- Perpusnas mendeskripsikan ISBN sebagai pengenal unik 13 digit untuk terbitan buku. Aplikasi saat ini mewajibkan dan mengunikkan `Buku.isbn`, tetapi validasi API yang ditemukan hanya memeriksa panjang minimal tiga karakter; format dan check digit belum ditegakkan di route CRUD.
- Kebijakan katalog yang disepakati mengizinkan buku tanpa ISBN: simpan null, bukan placeholder. Profilkan record lama sebelum migration; ISBN yang diisi harus diverifikasi sebagai ISBN-10 atau ISBN-13 dengan check digit. Nilai legacy jangan dikoreksi otomatis.

### Eksemplar

- Satu eksemplar fisik hanya memiliki satu status operasional pada satu waktu.
- `Eksemplar.status` saat ini menggabungkan keadaan seperti tersedia, direservasi, dipinjam, rusak, dan hilang. Perlakukan ini sebagai state operasional yang ada; jangan menambahkan kolom status kedua sebelum aturan transisi dan seluruh consumer disepakati.
- Status eksemplar tidak boleh menjadi satu-satunya bukti transaksi.
- ID eksemplar harus unik, stabil, dan tidak dapat dipakai kembali tanpa history.
- QR Code inventaris fisik membawa ID eksemplar (misalnya `BK-1001`); QR Code bukan identifier bibliografis.
- ISBN tetap disimpan sebagai identifier terbitan pada record bibliografis; ISBN bukan ID eksemplar dan tidak digantikan oleh QR Code inventaris.
- Aplikasi menyimpan/mencocokkan nilai dari QR Code fisik; pembuatan atau pencetakan QR Code tidak termasuk fungsi aplikasi V1. Route pembuatan Buku dan skrip seed/import saat ini masih menghasilkan nilai ID eksemplar sendiri. Nilai buatan tersebut tidak boleh diperlakukan sebagai ID label fisik tanpa rekonsiliasi; kontrak input item perlu memakai ID yang benar-benar tersedia pada label.
- Perubahan lokasi saat ini mencatat aktor, waktu, lokasi lama, dan lokasi baru melalui `LogAudit`; input alasan khusus belum tersedia. Jangan menyatakan histori pergerakan dengan alasan sudah lengkap.

### DDC

- DDC adalah klasifikasi subjek, bukan ISBN, kategori UI, nomor panggil, atau lokasi rak.
- Kode DDC yang ditampilkan publik harus berstatus `terverifikasi`.
- Perubahan kode DDC atau sumbernya harus mengembalikan status verifikasi ke `belum_ditinjau`, kecuali perubahan disetujui melalui workflow verifikasi.
- Nomor panggil dapat memakai DDC sebagai basis, tetapi tidak boleh dianggap identik dengan kode DDC.
- API saat ini membatasi DDC pada tiga digit dengan desimal opsional dan menyimpan sumber/status/waktu verifikasi, tetapi tidak menyimpan nomor edisi DDC atau identitas verifier secara langsung pada `Buku`. Sintaks DDC yang lebih luas dan assignment tambahan belum didukung.

### Nomor panggil

Contoh komponen yang dapat dipakai bila workflow lokal membutuhkannya:

```text
DDC/Cutter/penanda edisi/nomor salinan/kode koleksi
```

Ini contoh desain lokal, bukan formula universal yang ditetapkan oleh MARC/RDA. Saat ini `nomor_panggil` hanyalah string; jangan menambahkan komponen/field turunan sampai tata letak rak dan kebutuhan label/report disepakati.

## 4. Model V1 dan keputusan yang masih terbuka

Model yang benar-benar tersedia saat ini:

```text
Buku (record katalog lokal; ISBN/DDC/nomor panggil)
  1--N Eksemplar (ID item, status, lokasi rak)
       1--N Pinjaman
       0--N Reservasi yang dialokasikan
       1--N detail snapshot stock opname

Reservasi -> Buku (antrean/pengajuan tingkat judul)
Ulasan/Favorit -> Buku
PesertaLiterasi -> Buku opsional + snapshot judul/penulis
Denda -> Pinjaman -> Eksemplar -> Buku
```

Model `Karya`, `Ekspresi`, `Manifestasi`, `Authority`, `DdcAssignment`, `CallNumber`, dan `ItemMovement` adalah opsi desain, bukan tabel yang disetujui untuk V1. Tambahkan hanya jika ada use case, aturan relasi, data migrasi, dan acceptance criteria yang terukur.

## 5. Standards yang dipakai

- **MARC 21 Bibliographic** dan **MARC 21 Holdings** adalah format pertukaran; mapping bidang katalog dan item perlu ditetapkan sebelum mengklaim export kompatibel.
- **RDA** memberi prinsip deskripsi sumber daya, tetapi struktur `Buku` saat ini bukan model RDA lengkap.
- **DDC** dipakai untuk klasifikasi subjek.
- **ISBN** dipakai untuk identitas manifestasi terbitan buku.
- ISBN barcode penerbit dan QR Code inventaris memiliki tujuan berbeda: ISBN mengenali terbitan; nilai QR inventaris mengenali satu eksemplar.
- `LokasiRak` dan relasi item lokal sudah tersedia; MARC Holdings menjadi mapping masa depan bila ada penerima/kontrak pertukaran.
- **SRU/CQL** dan **Z39.50/ISO 23950** bukan kebutuhan implementasi V1 tanpa sistem mitra dan kontrak integrasi yang jelas.

Standar tersebut tidak selalu wajib diimplementasikan pada UI atau database lokal, tetapi relasi dan nama data harus memungkinkan mapping kemudian.

## 6. Sumber resmi

- Library of Congress, MARC 21 Bibliographic 082: https://www.loc.gov/marc/bibliographic/bd082.html
- Library of Congress, MARC 21 Holdings 852: https://www.loc.gov/marc/holdings/hd852.html
- Library of Congress, MARC 21 Holdings 876-878: https://www.loc.gov/marc/holdings/hd876878.html
- RDA Toolkit: https://www.rdatoolkit.org/
- OCLC, Dewey Decimal Classification: https://www.oclc.org/en/dewey.html
- OCLC Dewey linked data: https://entities.oclc.org/worldcat/ddc/
- International ISBN Agency: https://www.isbn-international.org/
- Perpustakaan Nasional RI, informasi ISBN: https://isbn.perpusnas.go.id/landing_page/isbn_info
- Library of Congress, Z39.50/SRU: https://www.loc.gov/standards/z3950/agency/ dan https://www.loc.gov/standards/sru/
- Koha manual: https://koha-community.org/documentation/
- SLiMS GitHub: https://github.com/SLiMS/slims9_bulian
