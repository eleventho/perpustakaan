# Spesifikasi Fitur: Perombakan Beranda, OPAC, dan DDC

**Tanggal**: 2026-12-31

**Status**: Implementasi berjalan; validasi kode selesai, verifikasi visual dilakukan pengguna

**Input**: Permintaan pengguna untuk memperbarui susunan beranda, katalog OPAC, penggunaan DDC, kategori, batas daftar buku, ulasan, kanal sosial, dan footer.

## Scope Baseline

- **Metode discovery**: Menelusuri halaman beranda, komponen kategori dan daftar buku, layanan/API katalog, halaman pencarian OPAC, skema data buku/pinjaman, formulir admin buku, dan footer bersama.
- **Area yang ditemukan**: 8 area fungsional.
- **Area yang masuk lingkup**: Susunan beranda bertahap; kelas utama DDC sebagai navigasi koleksi; buku terpopuler; kelas DDC terlaris dan buku terbaru; ulasan publik; kategori tematik sekunder; penyimpanan dan penelusuran DDC; filter OPAC; input serta verifikasi metadata buku oleh admin; pengelolaan lokasi fisik dan penempatan eksemplar; tautan profil sosial resmi; footer; impor terkurasi dari spreadsheet Top 100.
- **Di luar lingkup**: Mengubah isi/algoritma banner; membuat rekomendasi personal; sinkronisasi feed otomatis melalui Instagram API; promosi aplikasi native/toko aplikasi; membangun klasifikasi DDC otomatis; membuat hierarki kategori atau CRUD kategori baru; menetapkan rentang fisik rak tanpa verifikasi denah perpustakaan.

## User Scenarios & Testing

### User Story 1 - Menemukan buku pilihan dari beranda (Priority: P1)

Sebagai pengunjung, saya ingin menjelajahi beberapa bagian beranda yang tersusun jelas - dari kategori dan buku populer sampai kategori terlaris dan buku terbaru - agar dapat menemukan koleksi tanpa daftar yang terus memanjang tanpa arah.

**Why this priority**: Beranda menjadi pintu masuk utama katalog dan perubahan batas daftar adalah inti permintaan.

**Independent Test**: Buka beranda dan verifikasi urutan bagian, batas jumlah kartu, tautan menuju katalog, serta footer setelah konten berakhir.

**Acceptance Scenarios**:

1. **Given** terdapat catatan peminjaman aktual dalam 90 hari terakhir, **When** pengunjung membuka beranda, **Then** bagian Buku Terpopuler menampilkan maksimal 10 judul berdasarkan jumlah peminjaman pada periode tersebut.
2. **Given** tidak ada pinjaman dalam periode 90 hari tetapi ada riwayat pinjaman lebih lama, **When** bagian populer dimuat, **Then** urutan memakai jumlah pinjaman sepanjang waktu dan tidak menghitung reservasi sebagai pinjaman.
3. **Given** katalog memiliki lebih dari 24 judul lain, **When** pengunjung mencapai akhir bagian Lainnya, **Then** paling banyak 24 judul ditampilkan dan tersedia tombol menuju katalog penuh, bukan pemuatan tanpa batas.
4. **Given** tidak ada data pinjaman sama sekali, **When** beranda dibuka, **Then** buku terbaru tidak diberi label “Terpopuler” secara keliru.
5. **Given** tersedia data pinjaman dan buku berkode DDC yang terverifikasi, **When** pengunjung melihat Kelas DDC Terlaris, **Then** kelas diurutkan berdasarkan peminjaman aktual dan setiap kelas menampilkan buku dengan rating tertinggi yang memenuhi ambang ulasan.
6. **Given** beranda dibuka, **When** pengunjung menggulir halaman, **Then** bagian utama tampil berurutan: banner, kelas DDC, Buku Terpopuler, Kelas DDC Terlaris, Buku Terbaru, Lainnya, kanal sosial, Ulasan Pembaca, lalu footer.
7. **Given** belum ada catatan pinjaman berkode DDC, **When** beranda dibuka, **Then** bagian Kelas DDC Terlaris tidak membuat klaim kelas populer tanpa data terverifikasi.

### User Story 2 - Menjelajah katalog dengan kelas DDC (Priority: P1)

Sebagai pengunjung, saya ingin menjelajah koleksi dengan 10 kelas utama DDC, lalu memakai kategori tematik sebagai filter sekunder, agar susunan perpustakaan dan topik buku tidak tercampur.

**Why this priority**: OPAC dan penataan koleksi adalah bagian eksplisit dari perombakan dan perlu konsisten dengan metadata buku.

**Independent Test**: Pilih kelas DDC di beranda atau OPAC dan pastikan hasilnya mempertahankan filter kelas serta kategori tematik sekunder saat berpindah halaman.

**Acceptance Scenarios**:

1. **Given** sebuah buku memiliki kode DDC terverifikasi, **When** pengunjung memilih kelas DDC, **Then** hasil hanya berisi buku dengan prefix kelas yang dipilih; kategori tematik tetap tersedia sebagai filter sekunder.
2. **Given** pengunjung memakai beberapa filter dan membuka batch berikutnya, **When** hasil berikutnya dimuat, **Then** filter tetap berlaku dan buku tidak terduplikasi.
3. **Given** sebuah buku belum memiliki kode DDC, **When** pengunjung menyaring berdasarkan DDC, **Then** buku tanpa kode tidak muncul pada hasil filter DDC tetapi tetap dapat ditemukan melalui pencarian atau kategorinya.
4. **Given** pengunjung membuka detail buku, **When** metadata klasifikasi tersedia, **Then** kode DDC dan nomor panggil ditampilkan sebagai informasi yang berbeda.
5. **Given** request katalog memiliki cursor non-UUID, limit di luar 1–48, atau sort tidak dikenal, **When** API menerima request, **Then** API mengembalikan 400 dengan detail problem yang dapat ditindaklanjuti.

### User Story 3 - Mengelola metadata katalog dengan jelas (Priority: P2)

Sebagai admin, saya ingin memilih kategori tematik dan mengisi kode DDC serta nomor panggil secara terpisah agar metadata katalog bisa dicari dan ditata secara konsisten.

**Why this priority**: Data yang benar di sumbernya mencegah OPAC dan filter DDC bergantung pada tebakan terhadap string nomor panggil.

**Independent Test**: Tambahkan atau perbarui data buku, lalu pastikan kategori, kode DDC, dan nomor panggil tersimpan dan tampil sesuai.

**Acceptance Scenarios**:

1. **Given** admin sedang mengisi data buku, **When** admin memilih kategori, **Then** pilihan berasal dari kategori katalog yang tersedia, bukan daftar nama yang ditanam di komponen.
2. **Given** admin memasukkan kode DDC yang formatnya tidak valid, **When** data dikirim, **Then** sistem menolak data dengan pesan validasi yang jelas.
3. **Given** data lama tidak cukup jelas untuk memisahkan kode DDC dari nomor panggil, **When** migrasi dilakukan, **Then** kode DDC dibiarkan kosong untuk ditinjau dan nilai nomor panggil lama tidak ditimpa.

### User Story 4 - Mengunjungi kanal sosial resmi (Priority: P2)

Sebagai pengunjung, saya ingin menemukan kanal sosial resmi SMK TI BAZMA dari beranda, lalu mengenali identitas BILIK pada footer.

**Why this priority**: Pratinjau posting resmi memberi konteks visual seperti kanal sosial pada referensi, sementara tautan profil dan footer memperkuat identitas sekolah/perpustakaan.

**Independent Test**: Periksa dua panel Instagram dan navigasi postingnya, lalu buka tautan profil resmi.

**Acceptance Scenarios**:

1. **Given** dua profil Instagram resmi tersedia untuk di-embed, **When** pengunjung membuka beranda, **Then** masing-masing menampilkan pratinjau profil dari URL profil, bukan embed sebuah posting.
2. **Given** sebuah embed gagal dimuat, **When** pratinjau dirender, **Then** pengunjung tetap dapat membuka profil/posting melalui tautan dan tidak melihat kartu konten palsu.
3. **Given** pengunjung memakai layar ponsel, **When** membuka kartu sosial dan footer, **Then** interaksi tetap responsif, aksesibel, dan tidak tertutup navigasi bawah.
4. **Given** pengunjung mencapai footer, **When** identitas BILIK ditampilkan, **Then** logo, nama “BILIK BAZMA”, dan slogan sekolah tampil jelas tanpa membuat footer terlalu padat.
5. **Given** BILIK berjalan sebagai PWA, **When** footer ditampilkan, **Then** footer tidak menampilkan blok “Aplikasi Seluler Kami” atau badge App Store/Google Play.

### Edge Cases

- Katalog berisi kurang dari 10 buku populer atau kurang dari 24 buku lain.
- Ada pinjaman dengan tanggal batas periode; penentuan periode harus konsisten dengan zona waktu operasional `Asia/Jakarta`.
- Semua buku dalam hasil populer sedang tidak tersedia; kartu tetap boleh muncul dengan status ketersediaan yang benar.
- Ada beberapa buku dengan jumlah pinjaman sama; urutan pemecah seri harus deterministik.
- Tidak ada catatan pinjaman yang dapat digunakan untuk mengurutkan kategori.
- Kategori kosong atau kategori baru belum memiliki buku.
- Nilai DDC lama kosong, tidak valid, atau memuat format yang tidak dapat dipisahkan dari nomor panggil.
- URL sosial resmi belum tersedia.
- Filter DDC dan kategori menghasilkan nol hasil.
- Pengunjung menggunakan navigasi kembali/maju browser setelah mengubah filter OPAC.
- Cursor menunjuk record yang sudah dihapus atau request halaman berikutnya selesai setelah filter berubah.

## Requirements

### Functional Requirements

- **REQ-001**: Beranda MUST membatasi bagian Buku Terpopuler hingga 10 judul dan bagian Lainnya hingga 24 judul, lalu menyediakan tautan ke katalog penuh.
- **REQ-002**: Urutan Buku Terpopuler MUST memakai catatan peminjaman aktual 90 hari terakhir; reservasi tidak dihitung. Jika periode itu kosong, sistem memakai jumlah peminjaman sepanjang waktu. Jika belum ada pinjaman sama sekali, sistem tidak boleh menyebut buku terbaru sebagai populer.
- **REQ-003**: Navigasi utama koleksi di beranda MUST menampilkan 10 kelas utama DDC (000–900) dan menautkan setiap kelas ke filter `kelas_ddc` yang sesuai; daftar kelas MUST mengikuti label standar DDC dan tidak bergantung pada kategori tematik.
- **REQ-004**: OPAC MUST mendukung pencarian yang sudah ada, filter kelas/kode DDC utama, filter kategori tematik sekunder, ketersediaan, pengurutan, dan pagination berbasis cursor yang mempertahankan filter aktif. API MUST membatasi `limit` ke integer 1–48, memvalidasi UUID cursor dan enum sort, serta mengembalikan metadata `total`, `next_cursor`, dan `has_more`.
- **REQ-005**: Sistem MUST menyimpan kode DDC secara terpisah dari `nomor_panggil`; migrasi MUST mempertahankan nilai lama tanpa menebak atau memecah `nomor_panggil`. Nilai DDC lama yang tidak dapat diverifikasi tetap tersimpan dengan status belum ditinjau; field yang memang kosong tetap `NULL`.
- **REQ-006**: Formulir dan API admin buku MUST memvalidasi serta menyimpan kode DDC dan nomor panggil secara terpisah.
- **REQ-007**: Admin MUST memilih kategori tematik dari kategori katalog yang tersedia sebagai metadata sekunder; kategori tematik tetap berbeda makna dari kelas DDC dan hubungan buku-ke-kategori tetap satu kategori per buku.
- **REQ-008**: Beranda MUST menampilkan embed TikTok Creator Profile resmi @smktibazmaibs di kiri (rasio sekitar 8:5) dan embed profil Instagram resmi @smktibazma di kanan (rasio sekitar 6:7), dengan proporsi lebar sekitar 1,85:1. Kedua embed ditumpuk pada layar kecil, tanpa header, bingkai, atau tombol profil tambahan buatan BILIK. Embed MUST memakai URL profil resmi, bukan satu postingan terpilih. Beranda MUST NOT menampilkan TEFA, LinkedIn, atau konten contoh. Footer bersama MUST menampilkan logo BILIK, wordmark “BILIK BAZMA”, slogan sekolah yang disetujui, tautan profil sosial resmi, serta layout responsif; footer MUST NOT menampilkan promosi aplikasi native atau badge toko aplikasi.
- **REQ-009**: Perubahan MUST mempertahankan identitas visual BILIK, istilah Bahasa Indonesia, pola pagination katalog, dan kontrak API yang sudah berlaku kecuali kontraknya diperbarui secara terdokumentasi.
- **REQ-010**: Beranda MUST menampilkan bagian dalam urutan banner, kelas DDC, Buku Terpopuler, Kelas DDC Terlaris, Buku Terbaru, Lainnya, kanal sosial resmi, Ulasan Pembaca, dan footer. Kelas DDC Terlaris MUST dikelompokkan hanya dari kode DDC yang tersimpan dan diurutkan dari jumlah pinjaman aktual 90 hari terakhir (dengan fallback sepanjang waktu bila periode kosong); setiap kelas menampilkan buku dengan rata-rata rating tertinggi dari minimal 3 ulasan tayang bila tersedia. Jika tidak ada peminjaman atau tidak ada kode DDC yang terverifikasi, bagian ini MUST disembunyikan. Buku Terbaru MUST dibatasi hingga 8 judul.
- **REQ-011**: Impor Top 100 MUST hanya memasukkan judul dan sampul yang telah diverifikasi sebagai buku yang tepat. Setiap judul terpilih MUST memiliki sedikitnya dua eksemplar aktif. Proses MUST idempoten, tidak menjalankan seed akun/ulasan, dan tidak menimpa nomor panggil lokal.
- **REQ-012**: Carousel ulasan MUST hanya menampilkan ulasan publik yang tersimpan, bermakna, ber-rating minimal 4, dan terkait judul yang benar-benar dipinjam. Jika ada lebih dari satu ulasan, carousel MUST bergerak horizontal kontinu dengan loop tanpa tombol play/pause atau chevron, dan MUST berhenti setelah interaksi geser oleh pengguna, saat fokus keyboard masuk, atau ketika `prefers-reduced-motion` aktif. Fixture demo untuk database tester MUST terpisah dari impor buku, memerlukan opt-in eksplisit, menandai akun/komentar sebagai demo, menggunakan teks orisinal yang diringkas dari sumber yang didokumentasikan, dan MUST NOT menyamar sebagai kesaksian pengguna nyata. Bagian tidak ditampilkan bila tidak ada ulasan yang memenuhi syarat.
- **REQ-013**: Judul bagian utama beranda MUST tampil tanpa paragraf deskriptif generik di bawah judul; informasi operasional disampaikan melalui isi/kontrol yang relevan, bukan pengulangan penjelasan.
- **REQ-014**: Carousel horizontal buku dan kategori MUST tetap dapat digeser dengan sentuhan/trackpad. Chevron melingkar mengambang di tepi carousel MUST tampil hanya pada desktop dan hanya untuk arah yang masih memiliki item; tombol MUST disembunyikan, bukan dinonaktifkan, ketika arah tersebut mentok. Chevron MUST tidak ditampilkan pada mobile.
- **REQ-015**: DDC MUST memakai sepuluh kelas utama: 000 Ilmu komputer, informasi & karya umum; 100 Filsafat & psikologi; 200 Agama; 300 Ilmu sosial; 400 Bahasa; 500 Sains; 600 Teknologi; 700 Seni & rekreasi; 800 Kesusastraan; dan 900 Sejarah & geografi. Kelas/prefix DDC hanya boleh digunakan untuk mengelompokkan buku dengan kode berstatus terverifikasi; sistem MUST NOT mengisi atau menyimpulkan kode dari kategori tematik atau nomor panggil.
- **REQ-016**: Setiap kode DDC MUST memiliki status `belum_ditinjau` atau `terverifikasi`; verifikasi MUST menyimpan sumber dan waktu pemeriksaan. Kode lama MUST dipertahankan tetapi dianggap belum ditinjau. Perubahan kode setelah verifikasi MUST membatalkan status dan bukti lama; verifikasi ulang MUST memakai sumber baru, bukan mewarisi sumber sebelumnya secara otomatis.
- **REQ-017**: Lokasi eksemplar MUST merujuk ke master lokasi rak. Migrasi MUST mempertahankan seluruh nilai lokasi lama dan snapshot Stock Opname. Eksemplar baru MUST memakai `Belum ditentukan` sampai lokasi fisik dikonfirmasi; rentang DDC pada rak MUST NOT memindahkan atau mengklasifikasikan buku secara otomatis.
- **REQ-018**: Admin MUST dapat mengelola zona, label rentang DDC, dan status lokasi rak, serta memindahkan eksemplar tersedia/rusak ke rak aktif. Eksemplar yang dipinjam atau direservasi MUST NOT dapat dipindahkan; lokasi nonaktif tetap tersimpan tetapi tidak dapat dipilih untuk penempatan baru.
- **REQ-019**: Katalog publik MUST hanya mengirimkan kode DDC yang terverifikasi. Kartu buku MUST menampilkan kategori tematik, bukan kode DDC; beranda MUST menampilkan nama kelas tanpa angka kode. Detail buku MUST menampilkan semua lokasi rak yang memiliki eksemplar tersedia.

### Key Entities

- **Buku**: Judul katalog yang memiliki kategori tematik, kode DDC opsional, nomor panggil, dan satu atau lebih eksemplar.
- **Pinjaman**: Catatan peminjaman aktual yang menjadi sumber hitung popularitas; berbeda dari reservasi.
- **Kategori tematik**: Metadata topik sekunder yang dipilih untuk buku dan tersedia sebagai filter OPAC.
- **Kelas DDC**: Kelas klasifikasi utama yang diturunkan hanya dari digit pertama kode DDC berstatus terverifikasi.
- **Verifikasi DDC**: Status, sumber katalog, serta waktu pemeriksaan kode DDC yang mengendalikan pemakaian kode pada katalog publik.
- **Eksemplar**: Salinan fisik yang menentukan jumlah koleksi tersedia.
- **Lokasi rak**: Master zona fisik dengan kode stabil, area, label rentang DDC, dan status aktif; penempatan disimpan per eksemplar.
- **Ulasan**: Penilaian yang dapat digunakan hanya sebagai pemecah seri dengan jumlah ulasan tayang minimum.

## Success Criteria

- **SC-001**: Beranda tidak menampilkan lebih dari 10 buku populer atau 24 buku pada bagian Lainnya.
- **SC-002**: Pengunjung selalu memiliki tautan yang jelas ke katalog penuh setelah daftar beranda berakhir.
- **SC-003**: Hasil populer dapat ditelusuri kembali ke catatan Pinjaman aktual dan tidak menghitung reservasi.
- **SC-004**: Pengunjung dapat menggabungkan kata kunci, kategori, DDC, dan ketersediaan tanpa kehilangan filter saat berpindah cursor; request dengan parameter paginasi invalid ditolak sebagai 400.
- **SC-005**: Buku tanpa klasifikasi DDC tetap dapat dicari melalui judul, penulis, atau kategori.
- **SC-006**: Footer menampilkan identitas dan slogan BILIK secara jelas tanpa blok aplikasi seluler; footer/kontrol katalog dapat digunakan pada ponsel dan desktop tanpa overflow horizontal atau kontrol yang tertutup.
- **SC-007**: Desktop menampilkan TikTok Creator Profile @smktibazmaibs di panel kiri landscape dan Instagram @smktibazma di panel kanan portrait; layar kecil menumpuk keduanya. Tidak ada header/CTA/bingkai tambahan dari BILIK.
- **SC-008**: Bagian beranda tampil dalam urutan yang ditetapkan dan Kelas DDC Terlaris hanya menggunakan kode DDC terverifikasi serta data peminjaman aktual; buku unggulan tidak mengklaim peringkat tertinggi tanpa memenuhi ambang ulasan.
- **SC-009**: Hanya judul dengan sampul/metadata edisi yang telah ditinjau yang diimpor, sedikitnya dua eksemplar aktif tersedia per judul, dan impor buku tidak mengubah akun atau ulasan.
- **SC-010**: Carousel ulasan bergerak kontinu tanpa tombol play/pause/chevron, berhenti setelah swipe atau saat fokus keyboard masuk, dan menghormati reduced motion. Ulasan demo bersifat opt-in dan jelas ditandai.
- **SC-011**: Judul bagian besar pada beranda tidak diikuti paragraf penjelas generik.
- **SC-012**: Carousel buku/kategori dapat di-swipe; chevron desktop mengambang pada tepi, hilang saat arah tersebut mentok, dan tidak tampil pada mobile.
- **SC-013**: Beranda menampilkan sepuluh nama kelas utama DDC dan tautan filter yang sesuai; buku tanpa DDC tetap dapat ditemukan melalui pencarian tanpa diklasifikasikan otomatis.
- **SC-014**: Data lama tetap utuh tetapi berstatus belum ditinjau; kode hanya dapat dipakai di OPAC dan ranking setelah petugas menyimpan sumber verifikasi. Mengubah kode memerlukan verifikasi ulang.
- **SC-015**: Semua lokasi lama memiliki master lokasi yang sesuai setelah migrasi; semua eksemplar baru mulai dari lokasi belum ditentukan, dan snapshot Stock Opname historis tidak berubah.
- **SC-016**: Admin dapat membuat/memperbarui/nonaktifkan lokasi, melihat jumlah eksemplar per rak, dan memindahkan eksemplar yang tidak sedang dalam sirkulasi; penempatan mengikuti rak aktif yang dipilih eksplisit.
- **SC-017**: Beranda tidak menampilkan angka kelas atau badge kode DDC pada kartu; detail buku hanya menampilkan lokasi yang saat ini memiliki eksemplar tersedia.

### Keputusan embed profil Instagram

Pratinjau memakai embed creator profile TikTok resmi dan embed profil Instagram resmi agar identitas serta posting dipasok oleh masing-masing platform. TikTok mendukung creator profile embed tanpa API key melalui embed.js; Instagram memakai oEmbed profile URL. Jumlah posting dan tampilannya tetap dikendalikan platform, bukan BILIK.

### Fixture demo ulasan (database tester)

Fixture terpisah `frontend/prisma/seed-homepage-review-demos.ts` menambahkan tiga akun berlabel demo dan enam ulasan orisinal pada dua buku yang sudah memiliki catatan peminjaman. Teksnya merupakan parafrasa baru dari informasi resmi buku, bukan kutipan atau klaim dari pembaca nyata. Jalankan hanya pada database tester dengan `SEED_HOME_REVIEW_DEMO=1`; skrip tidak mengubah pengguna atau ulasan yang sudah ada.

Sumber ringkasan:
- [James Clear — Atomic Habits](https://jamesclear.com/atomic-habits)
- [Gramedia — Tentang Kamu](https://www.gramedia.com/products/tentang-kamu)

## Asumsi dan Batas Keputusan

- Angka awal yang direkomendasikan adalah 10 buku populer dan 24 buku Lainnya; keduanya adalah batas maksimum.
- Periode popularitas awal yang direkomendasikan adalah 90 hari bergulir, dengan jumlah pinjaman sepanjang waktu sebagai fallback dan ulasan tayang sebagai pemecah seri hanya bila tersedia minimal 3 ulasan.
- Beranda menambahkan maksimal 6 kategori terlaris; kategori diurutkan dari jumlah pinjaman aktual. Setiap kategori menampilkan buku dengan rating tertinggi dengan minimal 3 ulasan tayang. Jika tak ada buku yang memenuhi ambang, kategori tetap dapat ditautkan tanpa klaim rating tertinggi.
- Bagian Buku Terbaru menampilkan maksimal 8 judul terbaru.
- DDC dimasukkan atau dikoreksi oleh petugas katalog; sistem tidak mengklasifikasikan buku secara otomatis dan tidak menanam keseluruhan jadwal/subjek DDC tanpa sumber serta izin yang sesuai.
- Kategori tematik tetap disimpan sebagai metadata sekunder dan terpisah dari klasifikasi DDC; kategori tetap datar dan satu buku memiliki satu kategori pada lingkup ini. Navigasi utama dan pengelompokan terlaris memakai kelas DDC yang terverifikasi.
- Bagian sosial menampilkan embed profil dari dua URL Instagram yang diberikan pengguna: akun utama SMK TI BAZMA dan akun TEFA. LinkedIn dan sinkronisasi feed melalui API tersendiri tidak masuk scope.
- Footer bersama direncanakan digunakan di seluruh halaman publik. Referensi visual menjadi inspirasi struktur, bukan salinan identitas Gramedia.
- Baris slogan memakai identitas resmi sekolah: “Energi masa depan Indonesia, jago IT pinter ngaji.” Tata letak boleh memecahnya menjadi headline dan subline tanpa mengubah kata-katanya.
- Embed profil mengikuti ketersediaan, privasi, dan tampilan yang diatur Instagram; daftar DDC lama yang perlu tinjauan tetap menjadi masukan sebelum rilis penuh.
- Delapan judul terpilih dari `Top_100_Buku_Terlaris_Indonesia.xlsx`: *Ronggeng Dukuh Paruk*, *Saman*, *Tenggelamnya Kapal Van der Wijck*, *Pergi*, *Ikigai*, *Bicara Itu Ada Seninya*, *How to Win Friends and Influence People*, dan *Thinking, Fast and Slow*. Setiap sampul harus sesuai dengan buku, bukan poster/halaman lain; *Sang Pemimpi* dan *Edensor* tidak dipakai karena hasil sampul yang ditemukan berupa poster film.
- DDC disimpan terpisah dari nomor panggil lokal. Kode lama dipertahankan dengan status belum ditinjau; klasifikasi yang belum disertai sumber tidak dipakai untuk penelusuran publik. Rujukan struktur yang dipakai adalah OCLC DDC/MARC 21 Field 082.
- Rentang pada master rak adalah label papan yang diisi petugas setelah denah fisik diverifikasi; sistem tidak menghitung kecocokan rentang, mengubah nomor panggil, atau memindahkan eksemplar dari label tersebut.
