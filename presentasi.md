# Naskah Presentasi BILIK

Durasi: sekitar 7 menit  
Cara pakai: baca sebagai naskah, tanpa menyebut detail teknis yang tidak ditanyakan.

## Pembuka

Selamat pagi/siang, Bapak/Ibu Pembimbing.

Saya Muhammad Choerul Akbar dari kelas XII SIJA. Pada presentasi ini, saya akan menjelaskan proyek yang berjudul **BILIK**, kepanjangan dari Basis Informasi dan Literasi Islam Terpadu Kejuruan.

## Latar belakang

BILIK merupakan sistem informasi perpustakaan berbasis web untuk SMK TI BAZMA.

Sistem ini dibuat untuk membantu pencarian buku, pengelolaan peminjaman, pengembalian, antrean, denda, koleksi, dan laporan perpustakaan. Sebelumnya, pencatatan dapat lebih lambat dan status buku sulit diketahui secara langsung. Melalui BILIK, warga dapat melihat katalog dan status buku dari website.

## Tujuan

Tujuan utama proyek ini adalah:

1. mempermudah warga mencari dan melihat detail buku;
2. mempermudah peminjaman dan pengembalian;
3. membuat antrean peminjaman lebih tertib;
4. membantu petugas mengelola koleksi dan transaksi;
5. menyediakan laporan perpustakaan secara digital.

## Pengguna aplikasi

Aplikasi ini memiliki tiga jenis pengguna.

- **Warga**, untuk mencari buku, menyimpan favorit, mengajukan peminjaman, melihat antrean, pinjaman, dan notifikasi.
- **Admin**, untuk mengelola sirkulasi, buku, eksemplar, denda, laporan, dan data warga.
- **Admin Master**, untuk mengelola hak admin serta kewenangan pengelolaan yang lebih tinggi.

Setiap pengguna hanya dapat membuka halaman sesuai perannya.

## Demonstrasi warga

Pertama, saya akan menunjukkan tampilan warga.

Di halaman utama tersedia banner, kategori buku, pencarian, dan daftar buku yang dapat dipilih. Warga dapat membuka detail buku untuk melihat sampul, sinopsis, kategori, stok, ulasan, dan status eksemplar.

Jika buku tersedia, warga dapat mengajukan peminjaman. Jika seluruh eksemplar sedang dipinjam atau dipesan, warga dapat memasuki antrean.

Di halaman profil, warga dapat melihat status peminjaman, antrean, dan riwayat. Warga juga dapat menyimpan buku sebagai favorit serta menerima notifikasi.

## Demonstrasi admin

Selanjutnya, saya akan menunjukkan halaman admin.

Admin dapat masuk melalui menu sirkulasi untuk memproses pengajuan peminjaman. Setelah pengajuan dikonfirmasi, status eksemplar dan peminjaman akan berubah.

Admin juga dapat mencatat pengembalian buku. Jika terjadi keterlambatan, sistem dapat mencatat denda. Selain itu, admin dapat mengelola katalog, eksemplar, stok opname, data warga, denda, laporan, dan log aktivitas.

## Sistem antrean

Pada sistem antrean, warga yang masuk lebih dahulu akan mendapat giliran lebih dahulu. Sistem ini disebut antrean FIFO, yaitu **First In, First Out**.

Misalnya ada tiga warga yang mengantre. Warga pertama yang masuk antrean akan dipromosikan lebih dahulu ketika eksemplar tersedia. Warga tetap harus memenuhi syarat, seperti tidak memiliki denda atau pinjaman aktif.

## Sistem akun

Pengguna masuk menggunakan nomor induk dan kata sandi.

Pada menu **Data Warga**, admin dapat mencari pengguna, menambah akun, mereset kata sandi, dan memblokir akun bila diperlukan. Pada menu **Manajemen Admin**, Admin Master dapat menjadikan pengguna sebagai admin atau mencabut peran admin.

Aturan ini tidak hanya berupa tombol yang disembunyikan. Sistem juga memeriksa hak akses pada proses backend agar pengguna yang tidak berwenang tidak dapat memanggil fitur admin.

## Cara kerja aplikasi

BILIK dibangun sebagai aplikasi web full-stack menggunakan Next.js dan TypeScript.

Tampilan dan fitur berada pada aplikasi Next.js. Data disimpan dalam PostgreSQL. Prisma digunakan untuk menghubungkan aplikasi dengan database agar model, relasi, dan query data lebih teratur.

Alur sederhananya adalah:

```text
Pengguna
   |
   v
Tampilan Next.js
   |
   v
API dan pemeriksaan hak akses
   |
   v
Database PostgreSQL
```

Untuk penyimpanan cloud, aplikasi menggunakan Supabase PostgreSQL. Untuk development, PostgreSQL juga dapat dijalankan secara lokal melalui Docker.

## Pembagian halaman dan route

Halaman disusun menggunakan Next.js App Router. Setiap halaman memiliki folder dan file `page.tsx`.

Contoh:

- halaman tentang berada pada folder `tentang`;
- detail buku menggunakan route dinamis `/buku/[id]`;
- halaman admin berada pada folder `admin`;
- halaman profil dan favorit berada pada folder warga.

Tanda kurung pada folder seperti `(public)`, `(warga)`, dan `(admin)` digunakan untuk mengelompokkan halaman. Tanda tersebut tidak ikut menjadi alamat website.

Bagian `[id]` digunakan untuk halaman yang dapat berubah, misalnya `/buku/1`, `/buku/2`, atau buku dengan ID berikutnya.

Halaman seperti Tentang dapat dijadikan halaman statis karena isinya jarang berubah. Sedangkan halaman katalog, profil, detail buku, dan admin bersifat dinamis karena datanya dapat berubah sesuai pengguna atau status database.

API berada pada folder `frontend/src/app/api/v1`. Misalnya API profil, peminjaman, reservasi, katalog, dan pengguna.

## Pengujian

Fitur utama sudah diuji dari sisi:

- typecheck;
- lint;
- unit test;
- build;
- alur utama browser;
- transaksi peminjaman dan pengembalian;
- pemisahan peran warga dan admin.

Beberapa pengujian lanjutan, seperti beban pengguna, query database, dan pengujian produksi, masih perlu dilanjutkan.

## Kekurangan dan pengembangan

Proyek ini sudah dapat mendemonstrasikan alur utama. Namun, masih terdapat pekerjaan lanjutan:

- menyatukan cara migrasi database;
- mengukur performa query;
- memperkuat pengujian transaksi;
- melengkapi backup dan pemulihan database;
- memeriksa keamanan dan pengaturan production;
- melakukan pengujian pada perangkat dan browser yang lebih luas.

## Penutup

Kesimpulannya, BILIK menghubungkan pencarian buku, peminjaman, pengembalian, antrean, denda, pengguna, laporan, dan pengelolaan data dalam satu aplikasi.

Aplikasi ini membantu warga memperoleh informasi buku secara mudah dan membantu petugas perpustakaan melakukan pencatatan secara lebih terstruktur.

Demikian presentasi dari saya. Terima kasih.

---

# Pertanyaan yang Mungkin Ditanyakan

Jawab singkat dan tunjukkan langsung pada aplikasi atau kode yang ditanyakan.

## 1. Apa latar belakang proyek ini?

Perpustakaan membutuhkan pencarian koleksi dan pencatatan sirkulasi yang lebih teratur. BILIK dibuat untuk mempermudah warga dan petugas dalam mengelola perpustakaan.

## 2. Berapa lama pengerjaan proyek ini?

Sebutkan periode pengerjaan sebenarnya. Jangan menebak angka. Jika belum diketahui, gunakan waktu pengembangan yang tercatat pada laporan atau commit project.

## 3. Apa masalah utama yang diselesaikan?

Status buku, peminjaman, pengembalian, antrean, denda, dan laporan dapat dipantau dalam satu sistem. Hal ini mengurangi pencatatan terpisah dan informasi yang sulit diperbarui.

## 4. Siapa pengguna aplikasi?

Warga, admin, dan admin master. Setiap peran memiliki menu dan kewenangan yang berbeda.

## 5. Apa perbedaan pengajuan dan antrean?

Pengajuan dipakai jika eksemplar tersedia. Antrean dipakai jika semua eksemplar tidak tersedia. Warga terdepan dipromosikan ketika buku tersedia kembali.

## 6. Bagaimana antrean berjalan?

Warga masuk antrean berdasarkan urutan masuk. Jika eksemplar tersedia, sistem memeriksa kelayakan warga. Warga yang memenuhi syarat dipromosikan menjadi siap diambil.

## 7. Bagaimana satu buku tidak dipinjam dua orang?

Backend memeriksa status eksemplar dan perubahan status dilakukan sebagai transaksi data. Jadi status tidak hanya diubah pada tampilan.

## 8. Mengapa memakai Next.js?

Next.js dapat menggabungkan tampilan dan API dalam satu project. Hal ini mempermudah pengelolaan route, halaman, autentikasi, dan server logic.

## 9. Bagaimana route statis dan dinamis dibagi?

Halaman dengan isi tetap dibuat statis, seperti Tentang. Halaman yang bergantung pada ID buku, pengguna, pencarian, atau status transaksi dibuat dinamis. Route dinamis menggunakan `[id]`.

## 10. Bagaimana pembagian folder di Next.js?

Folder tanpa tanda kurung menjadi URL. Folder `(public)`, `(warga)`, dan `(admin)` digunakan sebagai pengelompokan halaman. Folder `api/v1` berisi endpoint API.

## 11. Apa database yang digunakan?

PostgreSQL. Prisma mengelola model dan query database.

## 12. Apa perbedaan Supabase dan PostgreSQL?

PostgreSQL adalah basis datanya. Supabase menyediakan PostgreSQL terkelola dan juga fitur realtime. Dalam proyek ini, Supabase dipakai untuk database dan sinyal pembaruan.

## 13. Bagaimana cara login?

Warga atau admin memasukkan nomor induk dan kata sandi. Kata sandi diperiksa melalui hash. Jika benar, aplikasi membuat sesi dan menyimpan cookie yang aman.

## 14. Apa yang mengatur akun warga?

Menu **Data Warga** pada `/admin/pengguna`. Di sana tersedia pencarian, tambah pengguna, reset kata sandi, dan blokir akun.

## 15. Apa yang mengatur hak admin?

Menu **Manajemen Admin** pada `/admin/manajemen-admin`, khususnya Admin Master.

## 16. Jika ada admin yang menyalahgunakan akses?

Hak utama dibatasi oleh peran dan pemeriksaan API. Akun Admin Master dilindungi. Audit log mencatat aksi penting untuk meninjau transaksi yang dilakukan.

## 17. Bagaimana performa aplikasi?

Tampilan menggunakan data yang dibutuhkan dan loading saat proses berjalan. Beberapa bagian masih perlu pengukuran indeks, query, dan beban production untuk menentukan optimasi lanjutan.

## 18. Apa kekurangan yang paling jelas?

Penyatuan cara migrasi database, pengukuran query, pengujian beban, backup, dan verifikasi konfigurasi deployment masih perlu disempurnakan.

## 19. Apa rencana pengembangan selanjutnya?

Memperkuat pengujian, migrasi database, indeks performa, backup, monitoring, dan keamanan production.

## 20. Apakah bisa dipindahkan ke teknologi lain?

Bisa. Namun migrasi sebaiknya dilakukan bertahap. Backend dapat dipindahkan ke teknologi lain sambil tetap memakai PostgreSQL dan menguji satu modul lebih dahulu.

## 21. Mana bagian yang paling sulit?

Jelaskan bagian yang paling menantang dalam pengalaman Anda sendiri, misalnya sinkronisasi status reservasi, transaksi peminjaman, sistem antrean FIFO, atau pembatasan role.
