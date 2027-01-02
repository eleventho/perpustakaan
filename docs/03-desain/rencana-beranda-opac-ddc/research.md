# Research Notes: Beranda, OPAC, Kategori, dan DDC

**Tanggal**: 2026-12-31

**Status**: Keputusan awal untuk draf rencana; keputusan produk tetap menunggu tinjauan pengguna.

## Fakta Implementasi yang Ditemukan

- Beranda berada di `frontend/src/app/(public)/page.tsx`. Bagian “Pilihan untuk Anda” saat ini menampilkan buku tersedia terbaru; tidak ada bukti pemeringkatan rekomendasi personal.
- `frontend/src/server/catalog.ts` menyediakan katalog cursor-paginated dan filter kategori, penulis, ketersediaan, serta urutan. Agregasi popularitas berdasarkan pinjaman belum ada.
- `frontend/src/components/home/ddc-class-chips.tsx` menampilkan sepuluh kelas utama DDC; endpoint kategori katalog dan pilihan kategori admin tetap mengambil kategori tematik dari basis data.
- `frontend/src/components/catalog/catalog-explorer.tsx` memuat halaman katalog berikutnya memakai cursor. Batas beranda tidak perlu mengubah pagination OPAC.
- Model `Buku` memiliki `nomor_panggil` berupa string opsional dan relasi ke satu `Kategori`. Seed memuat nilai seperti `813.02 TER b` dan `297.4 TER j`, yang tampak mengandung awalan angka klasifikasi, tetapi skema tidak memvalidasi atau memisahkan kode DDC.
- Model `Pinjaman` terpisah dari `Reservasi`, sehingga pinjaman dapat menjadi sumber popularitas tanpa menganggap antrean/reservasi sebagai transaksi peminjaman.
- Footer yang ada merupakan komponen bersama dan saat ini hanya tampil pada layar `lg` ke atas.
- `docs/02-api/README.md`, `docs/02-api/openapi.yaml`, `frontend/prisma/schema.prisma`, dan `docs/03-desain/00-design-system.md` adalah sumber kontrak/desain/data yang relevan. Tidak ditemukan `constitution.md` atau `project-topology.md`; prinsip proyek tersedia di `AGENTS.md`.
- Aset `frontend/public/BILIK.webp` dan `frontend/public/logo.png` berisi simbol BILIK; footer saat ini sudah memasangkan logo BILIK dan wordmark “BILIK BAZMA”, tetapi belum memiliki tagline terpisah.

## Referensi Eksternal dan Temuan

### Referensi konsep Gramedia

- [Gramedia.com](https://www.gramedia.com/) saat ditinjau menampilkan navigasi kategori, bagian promosi, dan rail produk bertema termasuk “Buku Terlaris”. Bersama tangkapan layar footer yang diberikan pengguna, pola yang relevan adalah halaman panjang dengan modul tematik yang dipisah jelas, bukan satu grid buku tanpa akhir.
- Tangkapan layar footer Gramedia menunjukkan baris identitas/logo dan tagline, beberapa kelompok tautan, area aplikasi, lalu copyright dan ikon sosial. Untuk BILIK, adaptasi struktur ini tetapi gunakan warna, tipografi, logo, dan isi BILIK sendiri; jangan menyalin slogan komparatif atau badge aplikasi yang tidak dimiliki.
- Pengguna menegaskan BILIK hanya PWA dan tidak memerlukan bagian “Aplikasi Seluler Kami” atau badge App Store/Google Play.
- Tangkapan layar footer BILIK saat ini menunjukkan kepadatan dari baris kategori tambahan, uraian identitas panjang, jam layanan, aturan peminjaman, tautan layanan, dan tile “Segera hadir”. Tangkapan layar situs sekolah menunjukkan pola yang lebih ringkas: bidang navy, slogan besar di satu sisi, kelompok navigasi di sisi lain, lalu kontak dan copyright.

### Repo dan dokumentasi perpustakaan

- [Koha Community repository](https://github.com/Koha-Community/Koha) menyebut Koha sebagai integrated library system gratis berlisensi GPL-3.0-or-later. Ini contoh sistem perpustakaan menyeluruh, bukan komponen yang perlu disalin ke BILIK.
- [Koha Manual: OPAC](https://koha-community.org/manual/latest/en/html/opac.html) mendokumentasikan pencarian, pengurutan, facets/filter, ketersediaan, rating, dan detail bibliografis. Ini mendukung pemisahan UX OPAC untuk pencarian/filter dari modul editorial beranda.
- [VuFind repository](https://github.com/vufind-org/vufind) menggambarkan dirinya sebagai discovery environment untuk pencarian koleksi perpustakaan. Referensi berguna untuk konsep discovery dan filter katalog; implementasi BILIK tetap mengikuti arsitektur dan API yang sudah ada.

### Dokumentasi resmi desain, aksesibilitas, dan media

- [Next.js Image Optimization](https://nextjs.org/docs/app/getting-started/images) menjelaskan optimasi ukuran, lazy loading, penggunaan `width`/`height` untuk mencegah layout shift, serta pembatasan pola host untuk gambar remote. Untuk kartu sosial, utamakan thumbnail lokal/terverifikasi dan dimensi yang stabil.
- [W3C WAI: Page Regions](https://www.w3.org/WAI/tutorials/page-structure/regions/) menjelaskan landmark semantik untuk footer, navigasi, header, dan konten utama, serta konsistensi urutan halaman lintas ukuran layar.
- [Instagram oEmbed documentation](https://developers.facebook.com/documentation/instagram-platform/oembed) menunjukkan bahwa embed Instagram menghasilkan HTML/embed script dan memiliki batasan pada konten/akun. Karena pengguna memilih kartu pratinjau, rencana tidak memakai oEmbed atau feed pihak ketiga.
- Situs resmi [SMK TI BAZMA](https://smktibazma.sch.id/) menampilkan slogan sekolah “Energi masa depan Indonesia, jago IT pinter ngaji.” Slogan tersebut bukan slogan resmi BILIK; kandidat copy BILIK harus diperlakukan sebagai usulan dan disetujui terpisah.

## Keputusan Produk yang Direkomendasikan

### Popularitas

- Hitung catatan `Pinjaman` dengan `tanggal_pinjam` pada 90 hari berjalan; jangan hitung `Reservasi`.
- Jika periode berjalan tidak menghasilkan peminjaman, pakai hitungan pinjaman sepanjang waktu. Jika sepanjang waktu juga kosong, jangan tampilkan buku lain seolah-olah populer.
- Pemecah seri: total pinjaman sepanjang waktu, lalu rata-rata ulasan tayang hanya jika buku memiliki setidaknya 3 ulasan tayang, lalu urutan judul yang deterministik.
- Tampilkan maksimal 10 judul. Judul populer tetap dapat tampil saat stok habis, dengan status ketersediaan yang jujur.

### Batas Beranda

- Susunan yang disepakati: Banner → 10 kelas utama DDC → Buku Terpopuler → Kelas DDC Terlaris → Buku Terbaru → Lainnya → TikTok/Instagram → Ulasan Pembaca → footer.
- Batasi bagian “Lainnya” hingga 24 judul dan ganti pemuatan batch berulang dengan tombol menuju `/pencarian`.
- Batasi carousel/row populer hingga 10 judul.
- Tampilkan maksimal 6 kelas DDC terlaris berdasarkan pinjaman buku yang memiliki kode DDC tersimpan; bila periode 90 hari kosong, gunakan urutan sepanjang waktu. Tiap kelas menampilkan buku dengan rating tertinggi hanya jika memiliki minimal 3 ulasan tayang.
- Tampilkan maksimal 8 buku terbaru.
- Pertahankan pagination cursor OPAC yang sudah ada; pembatasan hanya berlaku pada halaman beranda.

### Kategori dan DDC

- Jadikan 10 kelas utama DDC sebagai navigasi koleksi utama di beranda dan urutkan Kelas DDC Terlaris dari pinjaman aktual.
- Pertahankan satu kategori tematik per buku sebagai metadata dan filter sekunder. Jangan memetakan tema atau nomor panggil menjadi DDC secara otomatis.
- Tambahkan kode DDC sebagai nilai terstruktur terpisah dan pertahankan `nomor_panggil` lengkap untuk label rak.
- Lakukan backfill hanya untuk nilai lama yang formatnya dapat dipisahkan dengan yakin. Nilai ambigu dibiarkan kosong untuk tinjauan petugas.
- Jangan menyematkan jadwal DDC lengkap atau melakukan klasifikasi otomatis. Filter OPAC dapat memakai kode/prefix numerik yang telah diverifikasi.

### Footer dan Sosial

- Pengguna memilih kartu pratinjau posting Instagram/LinkedIn, bukan feed embed langsung.
- Tampilkan maksimal 4 kartu kurasi dari kedua platform dengan tautan ke posting asli; daftar konten dipelihara di konfigurasi proyek, tanpa CMS atau sinkronisasi API pihak ketiga.
- Sembunyikan kartu/bagian sosial sampai URL posting dan aset resmi yang disetujui tersedia.
- Perbarui komponen Footer bersama agar tersedia di layar kecil dan besar, menjaga ruang dari navigasi bawah.
- Gunakan profil/posting dan aset resmi saja. Sampai bahan diberikan, jangan tampilkan kartu contoh atau tautan yang dikarang.
- Terapkan struktur visual yang diinspirasi referensi tanpa menyalin merek atau gaya identitas pihak lain.
- Konsep yang disepakati untuk draf: baris atas seperti Gramedia (logo/wordmark kiri, slogan kanan), dilanjutkan bidang navy seperti footer situs sekolah yang lebih sederhana. Pakai tiga kelompok tautan saja; taruh sosial bersama kontak atau di baris copyright.
- Slogan yang direkomendasikan dari identitas resmi sekolah: “Energi masa depan Indonesia, jago IT pinter ngaji.” Boleh ditata sebagai headline dan subline tanpa mengubah kata-katanya; ini slogan sekolah, bukan ciptaan baru untuk BILIK.
- Hapus informasi redundan/placeholder dari footer dan arahkan ke halaman khusus. PWA tidak memerlukan bagian promosi aplikasi seluler atau badge toko aplikasi.

## Alternatif yang Dipertimbangkan

- **Popularitas berdasarkan favorit**: ditolak karena favorit tidak membuktikan peminjaman aktual.
- **Menghitung reservasi sebagai popularitas**: ditolak karena reservasi bukan peminjaman yang terealisasi.
- **Menafsirkan semua `nomor_panggil` otomatis sebagai DDC**: ditolak karena string juga memuat elemen lain dan belum ada validasi format.
- **Mengganti kode DDC buku berdasarkan kategori tematik**: ditolak karena kategori tematik tidak membuktikan klasifikasi perpustakaan. Navigasi utama memakai kelas DDC; kategori tema tetap tersimpan sebagai metadata sekunder dan kode yang tidak diverifikasi dibiarkan kosong.
- **Embed feed langsung**: tidak dipilih pengguna; kartu pratinjau terkurasi dipilih agar tanpa pemuatan embed pihak ketiga.
- **Konten sosial contoh**: ditolak karena URL dan aset resmi belum disediakan.
