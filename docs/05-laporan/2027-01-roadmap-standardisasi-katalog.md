# Roadmap Standardisasi Katalog

## Status singkat

Arsitektur saat ini sudah memiliki pemisahan judul dan eksemplar, QR Code, status sirkulasi, DDC yang terverifikasi, serta lokasi rak. Implementasi belum memenuhi data model katalog profesional secara lengkap.

## Gap utama

| Gap | Dampak | Prioritas |
|---|---|---|
| `Buku` mencampur karya, edisi, manifestasi, dan tampilan katalog | Sulit mendukung edisi/format ganda | Tinggi |
| ISBN tidak dinormalisasi sebagai identitas manifestasi | Data edisi dan format dapat bertumpang tindih | Tinggi |
| Tidak ada tabel authority penulis/penerbit | Nama berbeda tidak dapat disatukan | Tinggi |
| DDC hanya kolom tunggal pada `Buku` | Tidak mendukung DDC tambahan dan provenance lengkap | Tinggi |
| Nomor panggil hanya string | Tidak dapat membentuk, mengurutkan, atau mengaudit call number | Sedang |
| Lokasi rak tidak memiliki riwayat perpindahan | Sulit audit physical inventory | Tinggi |
| Tidak ada export MARC 21 atau SRU | Interoperability nasional/internasional terbatas | Tinggi |
| UI publik belum menampilkan DDC dan nomor panggil secara konsisten | Discoverability dan penelusuran rak lemah | Sedang |
| Kategori diperlakukan sebagai pengganti subject | Tidak dapat membedakan klasifikasi, genre, dan subjek | Tinggi |

## Tahap implementasi

### Tahap 1: Stabilitas dan metadata terverifikasi

- Tambahkan ISBN 10/13 normalization dan check digit.
- Batasi ISBN unik pada manifestasi.
- Tambahkan record number, source provenance, dan last verification.
- Tampilkan DDC, status, sumber, nomor panggil, dan lokasi pada detail publik yang diizinkan.
- Tambahkan filter DDC pada UI katalog, bukan hanya API.
- Validasi rak terhadap DDC/rentang DDC dengan peringatan atau aturan konfigurasi.
- Tambahkan UI dan endpoint untuk authority source DDC.

### Usulan kategori OPAC (contoh untuk ditinjau)

Kategori adalah pintu masuk penelusuran yang mudah dipahami warga; kategori bukan DDC dan bukan pengganti subjek bibliografis. Model saat ini memberi satu `Kategori` kepada satu `Buku`, belum memiliki kategori induk/anak atau tag genre tersendiri. Karena itu, contoh berikut adalah kandidat label—bukan daftar yang sudah disetujui atau harus seluruhnya dibuat:

- Fiksi
- Sejarah
- Keislaman
- Teknologi
- Sains & Matematika
- Pendidikan
- Bahasa & Sastra
- Pengembangan Diri
- Ekonomi
- Bisnis
- Biografi
- Referensi

Aturan yang disarankan:

- Buat kategori hanya bila koleksi nyata dan pola pencarian warga mendukungnya; jangan memenuhi filter dengan kategori kosong atau kategori satu-buku yang terlalu khusus.
- Pilih satu kategori utama per Buku untuk model V1. Kombinasikan filter yang dipilih sebagai AND; DDC terverifikasi menjadi lapisan klasifikasi yang lebih terperinci.
- Hindari menggabungkan dua domain berbeda hanya demi satu label panjang. Contoh: gunakan **Ekonomi** sebagai label awal; pisahkan **Keuangan** menjadi kategori hanya jika koleksi dan kebutuhan pencarian memang cukup. `SIJA` adalah konteks program sekolah, bukan nama kategori subjek; gunakan **Teknologi** sebagai kategori dan pertimbangkan topik teknis hanya bila diperlukan.
- Jangan membuat kategori seperti “Fiksi Sejarah” untuk setiap irisan tema. Untuk novel berlatar sejarah, kategori utama dapat **Fiksi**; buku nonfiksi tentang peristiwa sejarah masuk **Sejarah**. Tag/topik silang baru dipertimbangkan setelah model dan UI mendukungnya.
- Jangan menganggap `subkategori` pada data mock sebagai kemampuan database. Struktur kategori bertingkat/tag memerlukan keputusan dan perubahan model tersendiri; tidak wajib untuk V1.

### Tahap 2: Inventory dan holdings

- Tambahkan history lokasi dan history status eksemplar.
- Simpan acquisition date/source/cost secara opsional.
- Tambahkan copy number dan enum material type.
- Tambahkan physical description.
- Tambahkan indeks dan constraint untuk pencarian QR Code dan call number.
- V1 memakai nilai QR fisik yang sudah tersedia untuk menemukan Eksemplar. Pembuatan gambar dan pencetakan label QR tidak termasuk V1; evaluasi ekosistem label disimpan sebagai backlog V2 di bawah.

### Tahap 3: Pemetaan model bibliografis

- Tambahkan `Manifestasi` atau nama lokal yang setara.
- Pindahkan data edisi/format/penerbit/ISBN ke manifestasi.
- Tambahkan authority person/corporate.
- Tambahkan assignment subject dan DDC.
- Migrasi `Buku` lama menggunakan mapping dan audit.
- Tampilkan adapter lama `BukuDTO` selama masa transisi.

### Tahap 4: Interoperability

- Buat mapper MARC 21 bibliographic.
- Buat mapper holdings.
- Buat export JSON-LD/Dublin Core.
- Tambahkan SRU 2.0/CQL atau API federasi.
- Tambahkan import ISBN melalui katalog resmi/integrasi yang disepakati.
- Jangan menyimpan data berlisensi DDC secara lengkap tanpa izin.

### Tahap 5: Quality assurance

- Test duplicate manifestasi dan duplicate ISBN.
- Test edit DDC dengan perubahan source/status.
- Test pemindahan rak dan rollback transaksi.
- Test eksemplar rusak/hilang dan hubungan dengan pinjaman.
- Test QR Code collision.
- Test MARC mapping terhadap record contoh.
- Jalankan perbaikan data dan reconciliation.

## Kriteria selesai

Pekerjaan dianggap standardisasi dasar selesai bila:

- satu manifestasi dapat memiliki banyak eksemplar;
- satu karya dapat memiliki banyak manifestasi;
- ISBN tervalidasi;
- DDC memiliki assignment dan provenance;
- nomor panggil ditampilkan dan dapat dibentuk konsisten;
- lokasi fisik memiliki history;
- katalog publik menampilkan field yang semestinya;
- export/import mapping dapat diuji;
- dokumentasi API sesuai dengan model aktual.

## Backlog V2: ekosistem cetak label QR Code

**Status: ditunda; bukan bagian implementasi V1 dan belum menjadi komitmen fitur.** V1 tetap menerima, menyimpan, dan mencocokkan nilai QR fisik yang sudah dimiliki perpustakaan. Ide generator/cetak tetap dicatat untuk versi berikutnya karena dapat membuat proses penyiapan label lebih konsisten.

Jika diprioritaskan untuk V2, rancang satu alur utuh agar label tidak terlepas dari inventory:

1. Eksemplar dibuat dan memiliki ID tersimpan yang unik terlebih dahulu; QR hanya mengodekan ID Eksemplar tersebut. Hindari QR yatim atau nilai hasil cetak yang berbeda dari database.
2. Untuk label lama, cetak ulang dari ID yang sudah tersimpan tanpa memaksa penggantian nilai atau QR fisik yang masih valid.
3. Sediakan pratinjau dan template cetak/batch. Kandidat isi label: QR dan teks ID yang dapat dibaca manusia; ukuran, tata letak, printer, dan informasi tambahan ditentukan setelah kebutuhan perangkat diketahui.
4. Reprint/pergantian label harus memakai ID yang sama dan memiliki kontrol akses serta jejak audit yang sesuai.
5. QR hanya membawa identifier item; jangan menanamkan data pribadi warga, status pinjaman, atau rahasia transaksi.
6. Sebelum implementasi, putuskan format ID untuk eksemplar baru, aturan normalisasi/duplikasi, kompatibilitas label lama, ukuran label, dan perangkat cetak.

V2 tidak boleh mengubah QR menjadi identifier bibliografis: ISBN tetap identifier terbitan, sedangkan QR tetap menunjuk satu Eksemplar fisik.
