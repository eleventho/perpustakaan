# Arsitektur Katalog Buku

## 1. Status implementasi

BILIK saat ini menyimpan katalog dalam model monolitik `Buku` dan `Eksemplar`.

Model yang ada sudah tepat untuk MVP karena:

- pemisahan record judul dan item fisik sudah ada;
- QR Code unik dipakai pada eksemplar;
- status sirkulasi memiliki enum;
- DDC terpisah dari kategori dan nomor panggil;
- lokasi rak memiliki master data;
- perubahan DDC memiliki provenance dasar;

Perubahan berikut diperlukan agar arsitektur dapat berkembang dengan aman:

1. pisahkan konsep bibliografis dari inventory;
2. jangan pakai ISBN sebagai ID karya;
3. jangan pakai kategori sebagai subjek bibliografis;
4. jadikan DDC sebagai assignment yang tervalidasi dan memiliki sumber;
5. simpan nomor panggil terstruktur;
6. buat audit trail perpindahan rak;
7. pertahankan mapper ke DTO/MARC untuk interoperability.

## 2. Boundary domain

```text
Bibliographic metadata
  - karya
  - ekspresi/edisi
  - manifestasi
  - contributor dan authority
  - subject dan DDC

Holdings
  - lokasi
  - call number
  - inventory instance
  - acquisition dan material

Copy/item
  - QR Code
  - physical status
  - copy status
  - movement history

Circulation
  - reservation
  - loan
  - renewal
  - fine

Discovery
  - OPAC search
  - filters
  - ranking
  - availability
```

## 3. Relasi target

```text
Karya 1--N Manifestasi
Manifestasi 1--N Eksemplar
Manifestasi 1--N IdentifikasiTerbitan
Manifestasi 1--N DdcAssignment
Manifestasi 1--N SubjectAssignment
Manifestasi 1--N ContributorAssignment
Eksemplar 1--1 LokasiAktif
Eksemplar 1--N PergerakanLokasi
Eksemplar 1--N Reservasi
Eksemplar 1--N Pinjaman
```

## 4. Prinsip implementasi

### Metadata tetap

Metadata yang jarang berubah disimpan sebagai bibliographic/manifestation record:

- judul
- penulis atau contributor
- penerbit
- tahun terbit
- ISBN
- edisi
- bahasa
- format
- sinopsis
- sampul

### Holdings/availability dinamis

Ketersediaan, status, lokasi, reservasi, dan peminjaman diperlakukan sebagai data operasional yang dapat berubah.

Cache publik tidak boleh menyimpan hasil availability melewati masa berlaku invalidasi yang aman.

### DDC

```text
DdcAssignment
- assignment_id
- manifestation_id
- code
- scheme
- source
- verified_status
- verified_by
- verified_at
- source_record_or_uri
- provenance_note
```

Kode DDC tetap dapat disimpan sebagai kolom ringkas pada `Buku` selama tahap migrasi, tetapi pemodelan assignment menjadi target agar satu manifestasi dapat memiliki:

- DDC utama
- DDC tambahan
- kode lokal
- status verifikasi terpisah

### Authority

Penulis, penerbit, dan topik tidak boleh hanya berupa string yang tidak dapat diselesaikan.

Tahap target:

1. buat tabel authority untuk person/corporate;
2. simpan preferred label dan variant label;
3. simpan authoritative identifier bila tersedia;
4. gunakan `contributor_role` untuk membedakan penulis, editor, penerjemah, illustrator, dan penerbit;
5. jangan menghapus nama lama saat authority diselesaikan, simpan provenance.

## 5. Naming dan API

Nama model dan field yang dipertahankan sebagai publik API dapat menggunakan Bahasa Indonesia sesuai repository.

Mapping internal:

```text
Buku       -> ManifestasiBibliografis pada naming baru
Eksemplar  -> ItemInventaris
Kategori   -> Kelompok penelusuran atau subject lokal
LokasiRak  -> LokasiFisik
kode_ddc   -> DdcAssignment.code
```

Migrasi nama tidak boleh diubah sekaligus pada API publik. Gunakan:

1. adapter DTO;
2. versi API;
3. deprecation period;
4. mapping OpenAPI;
5. integration test.

## 6. Interoperability

Mapper target harus menghasilkan format yang dapat dipertukarkan:

- MARC 21 bibliographic;
- MARC 21 holdings, bila perlu;
- Dublin Core subset;
- ModS/MODS, bila diadopsi;
- JSON-LD berbasis schema/library vocabularies;
- SRU 2.0/CQL untuk pencarian lintas katalog.

Mapper tersebut tidak boleh memakai `Buku` atau `Eksemplar` sebagai record pertukaran mentah. Mapper harus menghasilkan field semantics yang lengkap.

## 7. Batas saat ini

Belum boleh dinyatakan compliant penuh terhadap RDA atau MARC 21 hanya karena aplikasi menyimpan:

- judul;
- penulis;
- penerbit;
- ISBN;
- DDC;
- tahun.

Compliance memerlukan data authority, edition/manifestation, responsibility, format, subject, holdings, dan exchange mapping yang lengkap sesuai penggunaan.
