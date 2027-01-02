# Research Standar dan Referensi

## Standar internasional

### MARC 21

MARC 21 adalah format pertukaran, bukan skema database lokal yang wajib ditiru.

- Bibliographic field 082 menyimpan nomor DDC dan dapat menyatakan sumber/edisi klasifikasi;
- Holdings field 852 menyimpan lokasi/shelving data;
- Holdings fields 876-878 menyediakan data item-level.

Sumber:

- https://www.loc.gov/marc/bibliographic/bd082.html
- https://www.loc.gov/marc/holdings/hd852.html
- https://www.loc.gov/marc/holdings/hd876878.html
- https://www.loc.gov/standards/sru/
- https://www.loc.gov/z3950/agency/

Implikasi untuk BILIK:

- database lokal tidak wajib meniru 1000-an field MARC;
- `Buku.kode_ddc` tidak menyimpan seluruh data yang diperlukan untuk menyatakan edition/sumber/assignment MARC 082;
- field DDC, call number, dan rack harus dipetakan secara terpisah jika kelak ada integrasi;
- export MARC belum menjadi kebutuhan V1 karena belum ada penerima atau kontrak pertukaran.

### RDA

RDA memberi prinsip pemisahan work, expression, manifestation, dan item.

Implikasi untuk BILIK:

- `Buku` saat ini menggabungkan metadata bibliografis tanpa entitas Work/Expression/Manifestation yang eksplisit;
- `Eksemplar` sudah menjadi unit item fisik;
- jangan membuat entitas tambahan hanya agar nama tabel menyerupai istilah RDA. Perluas model jika perbedaan edisi/karya menghasilkan kebutuhan temu kembali atau transaksi yang nyata.

Sumber: https://www.rdatoolkit.org/

### DDC

DDC mengklasifikasikan subjek koleksi.

Implementasi saat ini dan batasnya:

- `Buku` menyimpan satu `kode_ddc` opsional, status, sumber, dan waktu verifikasi;
- perubahan kode/sumber mengatur ulang status/timestamp melalui helper DDC;
- API membatasi format ke tiga digit dengan desimal opsional; ini subset lokal, bukan validator lengkap terhadap seluruh notasi DDC;
- identitas verifier dan edisi WebDewey tidak tersimpan langsung pada record Buku;
- kategori UI, nomor panggil, DDC, dan lokasi rak adalah nilai berbeda.

MARC 21 field 082 juga membedakan jenis edisi dan sumber klasifikasi. Jika interoperabilitas menjadi kebutuhan, simpan metadata pemetaan yang cukup; jangan menganggap string DDC saja sebagai rekaman MARC 082 lengkap.

Sumber:

- https://www.oclc.org/en/dewey.html
- https://entities.oclc.org/worldcat/ddc/

### ISBN dan ISSN

Perpusnas menerangkan ISBN sebagai pengenal unik 13 digit untuk terbitan buku; ISBN bukan identitas eksemplar fisik.

Implementasi saat ini dan batasnya:

- `Buku.isbn` wajib dan unik pada database saat ini;
- route create/update hanya memeriksa panjang minimal tiga karakter, bukan format/check digit ISBN;
- kebijakan katalog kini mengizinkan ISBN nullable bila terbitan tidak memilikinya; sebelum migration, profilkan data dan pertahankan uniqueness untuk nilai ISBN non-null;
- jangan menambahkan ISSN atau serial holdings sampai kebutuhan serial nyata ada.

Sumber:

- https://www.isbn-international.org/
- https://isbn.perpusnas.go.id/
- https://www.issn.org/understanding-the-issn/what-is-an-issn/

## Praktik nasional Indonesia

Perpustakaan Nasional RI menjadi sumber ISBN dan penerbitan nasional.

Implikasi:

- bedakan format ISBN yang masuk akal dari bukti bahwa nomor terdaftar;
- sumber dan status verifikasi ISBN belum tersedia sebagai field khusus pada model saat ini;
- jangan mengklaim koneksi/verifikasi langsung ke Perpusnas; belum ada integrasi API atau batch ingest resmi yang teridentifikasi.

Sumber: https://isbn.perpusnas.go.id/

## Referensi open-source

### Koha

Koha menunjukkan pemisahan bibliographic record, item, hold, circulation, dan reporting.

Sumber:

- https://github.com/Koha-Community/Koha
- https://koha-community.org/documentation/

### SLiMS

SLiMS relevan untuk konteks Indonesia dan sekolah.

Pengambilan konsep:

- biblio/record dipisahkan dari item;
- call number dan lokasi penting untuk penelusuran fisik;
- QR Code dipakai sebagai item identifier;
- stock opname adalah reconciliation inventory.

Sumber:

- https://github.com/SLiMS/slims9_bulian
- https://slims.web.id/

### Evergreen

Evergreen memberikan referensi institusi multi-branch.

Pengambilan konsep:

- bibliographic record dipisahkan dari copy;
- circulation location dan owning location dapat berbeda;
- holdings/copy memiliki state dan audit.

Sumber: https://evergreen-ils.org/

## Keputusan arsitektur berdasarkan kebutuhan dan kode

- Pertahankan Next.js/Prisma modular monolith untuk lingkup ini; tidak ada bukti kebutuhan memecah layanan.
- Pertahankan `Buku` dan `Eksemplar` sebagai dua konsep berbeda. Satu `Buku` saat ini mempunyai metadata bibliografis dan ISBN; `Eksemplar` mewakili item fisik dengan ID dan lokasi.
- Reservasi dan antrean tetap tingkat `Buku`; alokasi/pinjaman tetap memakai `Eksemplar`. Denda tetap diturunkan dari `Pinjaman`; ulasan/favorit tetap tingkat `Buku`; literasi dapat menaut ke Buku tanpa mensyaratkan item.
- QR Code fisik membawa nilai ID eksemplar; aplikasi menyimpan/mencocokkan nilai tersebut. Jangan membuat gambar QR maupun ID pengganti yang tidak cocok dengan label.
- `Karya`, `Manifestasi`, multi-DDC, authority, histori pergerakan khusus, MARC export, SRU/CQL, dan Z39.50 belum disetujui sebagai tabel/fitur V1. Masing-masing memerlukan use case, pemilik data, aturan migrasi, dan kontrak konsumen.
- MARC/RDA/DDC/ISBN berfungsi sebagai kerangka pemetaan. Hasil audit tidak menyatakan aplikasi compliant penuh atau tersertifikasi.
- E-book, serial, multimedia, DRM, dan LRM penuh tetap di luar V1.

### Sumber resmi yang diverifikasi

- Library of Congress, MARC 21 Bibliographic 082: https://www.loc.gov/marc/bibliographic/bd082.html
- Library of Congress, MARC 21 Holdings 852: https://www.loc.gov/marc/holdings/hd852.html
- Library of Congress, MARC 21 Holdings 876-878: https://www.loc.gov/marc/holdings/hd876878.html
- Perpusnas RI, informasi ISBN 13 digit: https://isbn.perpusnas.go.id/landing_page/isbn_info
- OCLC, Dewey Decimal Classification: https://www.oclc.org/en/dewey.html
- RDA Toolkit: https://www.rdatoolkit.org/

Koha dan SLiMS tetap berguna sebagai contoh implementasi perangkat lunak, bukan sumber normatif untuk menyatakan kepatuhan standar.
