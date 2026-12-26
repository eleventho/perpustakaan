# Spesifikasi Buku Tamu dan Kalender Operasional

**Status:** Aturan dan implementasi kode tersedia; migrasi basis data belum diterapkan
**Cakupan:** Buku Tamu, kehadiran warga, agenda bersama, dan panel samping Admin

Dokumen ini menetapkan hubungan antara pencatatan kunjungan fisik warga dan
kalender operasional. Catatan kunjungan tidak mengatur layanan sirkulasi
online.

## 1. Tujuan dan batas sistem

Buku Tamu mencatat kapan warga terdaftar masuk secara fisik ke perpustakaan.
Kalender menampilkan agenda bersama serta ringkasan kunjungan menurut tanggal.
Panel samping menyediakan ringkasan cepat, sedangkan halaman kalender penuh
menjadi tempat melihat tanggal dan riwayat dengan ruang lebih lega.

Status kunjungan hanya menjawab apakah ada warga terdaftar yang tercatat masuk.
Status ini tidak membuka atau menutup pengajuan peminjaman, perpanjangan,
antrean, atau layanan online lain.

Istilah **Tidak ada kunjungan tercatat** berarti tidak ada kunjungan fisik warga
terdaftar pada tanggal tersebut. Istilah ini tidak menyatakan bahwa sistem
perpustakaan atau seluruh layanannya ditutup.

## 2. Keputusan yang sudah disepakati

1. Semua warga yang terdaftar ikut dalam daftar kehadiran. Admin yang juga
   merupakan warga tetap dihitung sebagai warga.
2. Orang yang tidak memiliki akun warga terdaftar tidak masuk dalam daftar
   kehadiran.
3. Warga dapat dicatat melalui tap kartu atau pencatatan manual, misalnya saat
   kartu hilang.
4. Kunjungan menyimpan tanggal operasional WIB, sesi, waktu kejadian, metode,
   dan Admin pencatat.
5. Semua Admin berbagi data agenda dan kalender yang sama. Admin dapat melihat
   dan mengubah agenda. Perubahan mencatat Admin pelaku.
6. Tanggal lampau ditampilkan sebagai riwayat. Penghapusan catatan harus
   menyimpan jejak pelaku dan salinan data lama di Audit Log.
7. Tampilan Admin dibuat ringkas. Hindari petunjuk panjang yang tidak
   diperlukan untuk menjalankan tugas.
8. Kalender operasional tidak mengubah aturan atau ketersediaan layanan
   sirkulasi online.

## 3. Dua bagian kalender

### 3.1 Agenda

Agenda adalah catatan bersama untuk sebuah tanggal. Admin dapat membuat,
mengubah, atau membatalkan catatan, misalnya kegiatan literasi, Stock Opname,
libur sekolah, atau kegiatan lain.

Agenda menyimpan setidaknya tanggal, judul, isi catatan, pembuat, waktu
pembuatan, Admin pengubah terakhir, dan waktu perubahan terakhir. Riwayat
perubahan harus dapat ditelusuri melalui audit. Jika log audit umum tidak
menyimpan nilai sebelum dan sesudah, implementasi perlu mempertahankan revisi
agenda secara terpisah.

Agenda menjelaskan rencana atau informasi. Agenda bukan bukti kunjungan warga
dan tidak otomatis mengubah status layanan.

### 3.2 Kunjungan dan kehadiran

Bagian ini menunjukkan catatan kunjungan fisik per tanggal. Daftar hadir harian
dibentuk dari catatan kunjungan dan daftar warga yang berlaku pada tanggal
tersebut:

- Warga dengan setidaknya satu catatan kunjungan yang masih ada tampil sebagai
  **Hadir**.
- Warga tanpa catatan kunjungan tampil sebagai **Tidak hadir**.
- Catatan kunjungan yang dihapus tidak muncul pada riwayat maupun perhitungan
  kehadiran; penghapusan tetap dapat ditelusuri melalui Audit Log.
- Beberapa tap dari warga yang sama tetap menghasilkan satu status hadir untuk
  warga tersebut. Riwayat kunjungan tetap dapat menampilkan setiap catatan tap.
- Status hadir berlaku untuk satu hari jika warga berkunjung pada sesi pagi atau
  siang. Filter sesi hanya membatasi catatan kunjungan yang ditampilkan, bukan
  mengubah status hadir harian.
- Roster tetap menampilkan semua warga yang keanggotaannya berlaku pada tanggal
  tersebut. Penghapusan catatan tidak menghapus baris warga; kehadiran dihitung
  ulang dari catatan yang masih tersimpan.
- Jumlah warga hadir menghitung anggota unik. Jumlah kunjungan menghitung
  catatan kunjungan. Keduanya adalah angka yang berbeda.

Kehadiran literasi, agenda, dan kehadiran Buku Tamu adalah data yang berbeda.
Kehadiran pada kegiatan literasi tidak otomatis membuat warga hadir di Buku
Tamu, kecuali kunjungan fisiknya juga dicatat.

## 4. Alur Buku Tamu

### 4.1 Tap kartu

1. Pembaca mengirim nilai kartu ke halaman Buku Tamu.
2. Backend mencari warga terdaftar yang cocok.
3. Jika ditemukan, backend mencatat kunjungan menggunakan waktu server,
   identitas warga, metode kartu, dan Admin pencatat.
4. Daftar hadir hari itu berubah menjadi **Hadir** untuk warga tersebut.
5. Kalender dan halaman Buku Tamu memperbarui ringkasan bagi Admin lain.
6. Jika anggota tidak ditemukan, sistem menolak pencatatan dan tidak mengubah
   kehadiran.

Implementasi mencocokkan hasil pembaca dengan `nomor_induk`, `uid_rfid`, atau
token NDEF lama. Web NFC memakai serial number kartu jika browser
menyediakannya. UID yang tidak terdaftar ditolak tanpa meminta Admin
memasangkan kartu dari Buku Tamu. Warga hanya dapat dicatat satu kali pada
setiap sesi tanggal yang sama. Tap pertama yang sah dipertahankan.

### 4.2 Pencatatan manual

1. Admin mencari warga terdaftar berdasarkan nama atau nomor induk.
2. Admin memilih warga yang benar.
3. Backend mencatat kunjungan menggunakan waktu server, metode manual, dan
   Admin pencatat.
4. Daftar hadir hari itu berubah menjadi **Hadir**.

Pencatatan manual bukan masukan bebas untuk pengunjung yang tidak terdaftar.
Jika ada warga yang lupa mengetap atau kehilangan kartu, Admin tetap dapat
mencatat kunjungannya secara manual.

### 4.3 Pemindaian berulang

Backend menentukan sesi menurut waktu server di `Asia/Jakarta`: `pagi` sebelum
pukul 12.00 dan `siang` mulai pukul 12.00. Tap berulang oleh warga yang sama
pada tanggal dan sesi yang sama tidak membuat catatan tambahan. Tap pada sesi
lainnya tetap dicatat. Catatan yang dihapus tidak dihitung lagi sebagai
kehadiran. Warga dapat dicatat kembali pada sesi tersebut, dan penghapusan
sebelumnya tetap dapat ditelusuri melalui Audit Log.

Perilaku ini tidak mengubah aturan identifikasi warga maupun aturan layanan
sirkulasi.

## 5. Status tanggal dan penyimpanan

Sistem menyimpan catatan peristiwa kunjungan, bukan satu baris ketidakhadiran
untuk setiap warga setiap hari.

| Kondisi tanggal | Data yang disimpan | Tampilan |
|---|---|---|
| Hari ini, belum ada kunjungan | Belum ada log kunjungan dan belum ada penanda final | Belum ada kunjungan hari ini. Status daftar warga masih berjalan. |
| Hari ini, ada kunjungan | Maksimal satu catatan sah per warga per sesi | Warga dengan kunjungan sah tampil hadir; status lainnya masih berjalan. |
| Tanggal lampau, ada kunjungan | Log kunjungan yang masih tersimpan | Warga dengan kunjungan tampil hadir; warga lain pada roster historis tampil tidak hadir. |
| Tanggal lampau, tidak ada kunjungan dan sudah difinalisasi | Satu penanda untuk tanggal tersebut | **Tidak ada kunjungan tercatat** dan roster historis tampil tidak hadir. |
| Tanggal lampau, belum difinalisasi | Belum ada penanda | Belum ada data final. Sistem tidak menyimpulkan tanggal tutup sebelum penanda tersedia. |
| Tanggal sebelum awal pencatatan | Tidak disimpulkan dari ketiadaan data | Belum ada data historis. |
| Tanggal mendatang | Agenda saja, jika tersedia | Belum ada data kehadiran. |

Penanda tanggal tanpa kunjungan menghemat penyimpanan dibanding membuat baris
tidak hadir untuk setiap warga. Penanda hanya menyatakan bahwa tidak ada log
kunjungan yang sah untuk tanggal tersebut. Penanda tidak menyatakan layanan
online tutup.

Penanda dibuat setelah tanggal lokal perpustakaan berakhir oleh proses harian
yang sudah berjalan melalui Supabase Cron. Kursor membuat proses aman
dijalankan ulang dan membatasi tanggal yang diproses per eksekusi. Jika penghapusan menghilangkan kunjungan terakhir pada tanggal lampau, sistem
membuat penanda pada transaksi penghapusan yang sama.

Sistem harus menentukan tanggal operasional menurut zona waktu
`Asia/Jakarta`. Waktu kunjungan tetap disimpan sebagai waktu kejadian dari
server. Perhitungan tanggal tidak boleh bergantung pada zona waktu perangkat
Admin.

## 6. Mempertahankan daftar warga historis

Daftar tidak hadir tanggal lampau harus memakai warga yang berstatus warga
pada tanggal itu, bukan seluruh warga yang ada saat halaman dibuka.

Sistem perlu menyimpan masa berlaku keanggotaan, termasuk tanggal mulai dan
tanggal berakhir. Admin yang juga memiliki peran warga ikut selama status
warganya berlaku. Perubahan peran, penghapusan akun, atau perubahan data
keanggotaan tidak boleh mengubah daftar historis secara diam-diam.

Model `KeanggotaanWarga` menyimpan rentang waktu keanggotaan terpisah dari
status akun saat ini. Migrasi menginisialisasi keanggotaan warga aktif yang
sudah ada mulai 25 Desember 2026 atau saat akun dibuat jika dibuat setelah
tanggal tersebut. Pembuatan akun warga, perubahan peran, dan penghapusan lunak
menyinkronkan rentang keanggotaan dalam transaksi yang sama. Roster tanggal
lampau memakai rentang ini, bukan `peran` atau `deleted_at` saat ini. Sistem
tidak membuat snapshot seluruh warga setiap hari.

Tanggal sebelum tanggal mulai fitur hanya boleh menampilkan kunjungan lama
yang memang tersimpan. Sistem tidak boleh mengarang daftar tidak hadir untuk
tanggal tersebut. Tanggal mulai pencatatan perlu ditetapkan saat fitur akan
dirilis.

## 7. Koreksi dan audit

Setiap baris kunjungan memiliki menu aksi titik tiga untuk melihat detail atau
menghapus catatan. Checkbox dapat memilih beberapa kunjungan, termasuk catatan
dari sesi pagi dan siang.

- Penghapusan menghapus catatan kunjungan dari tabel, bukan baris warga pada
  roster.
- Setiap catatan yang dihapus menyimpan data lama, Admin pelaku, dan waktu
  tindakan di Audit Log. Penghapusan massal dan audit berada dalam satu transaksi.
- Jika kunjungan terakhir pada tanggal lampau dihapus, penanda **Tidak ada
  kunjungan tercatat** dibuat atau diperbarui.
- Perubahan agenda juga mencatat pembuat, pengubah, waktu, dan riwayat
  sebelum dan sesudahnya di `log_audit`. Agenda dibatalkan secara lunak agar
  jejaknya tetap tersimpan.

## 8. Panel samping dan halaman kalender

### 8.1 Panel samping

Panel samping tetap menjadi alat ringkas yang dapat dibuka dari Workspace
Admin. Modul kalender memiliki dua tab:

1. **Agenda**, untuk melihat catatan pada tanggal terpilih.
2. **Kunjungan**, untuk melihat ringkasan hadir dan tidak hadir pada tanggal
   terpilih.

Panel menampilkan kalender bulanan ringkas, agenda dan ringkasan kunjungan
untuk tanggal terpilih, serta tautan ke halaman kalender penuh dan Buku Tamu.
Panel tidak menggandakan seluruh roster dan riwayat kunjungan.

### 8.2 Halaman kalender lengkap

Halaman penuh menggunakan tanggal terpilih yang sama untuk Agenda dan
Kunjungan. Halaman menyediakan kalender bulanan, ringkasan status, pencarian
roster, sesi pagi/siang, riwayat kunjungan, dan form agenda bersama. Admin dapat
membuat, mengubah, serta membatalkan agenda.

Tanggal lampau hanya baca untuk pencatatan kunjungan baru. Penghapusan catatan
kunjungan tetap tersedia dengan audit. Tanggal mendatang dapat
diisi agenda, tetapi tidak memiliki status hadir.

### 8.3 Akses dan pembaruan bersama

Semua Admin dan Admin Master melihat data kalender dan agenda yang sama.
Preferensi posisi, ukuran, atau status buka panel boleh tetap tersimpan per
akun, tetapi agenda, kunjungan, kehadiran, penanda tanggal, dan audit disimpan
di server.

Setelah Admin mencatat atau menghapus kunjungan maupun mengubah agenda,
tampilan Admin lain diperbarui melalui topik realtime `kalender_operasional`
dan `buku_tamu`. Backend memeriksa kewenangan pada setiap permintaan perubahan.

## 9. Batas terhadap sirkulasi

Kalender dan Buku Tamu hanya mengelola agenda serta kunjungan fisik. Ketiadaan
kunjungan tidak memblokir atau mengubah:

- pengajuan peminjaman online;
- perpanjangan pinjaman;
- pendaftaran atau posisi antrean;
- proses jatuh tempo dan denda.

Jadwal hari libur, agenda, atau penanda tanpa kunjungan tidak boleh
mempengaruhi aturan tersebut tanpa keputusan bisnis terpisah.

## 10. Implementasi dan aktivasi

Kode model, migration, endpoint, scheduler, realtime, panel, dan halaman penuh
tersedia di repository. Migrasi
`frontend/prisma/migrations/202612260001_kalender_operasional/migration.sql`
belum diterapkan ke Supabase. Setelah migrasi diterapkan, endpoint yang tersedia:

| Metode | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/api/v1/admin/kalender-operasional?bulan=YYYY-MM` | Ringkasan tanggal dan agenda sebulan |
| `GET` | `/api/v1/admin/kalender-operasional?tanggal=YYYY-MM-DD` | Roster historis, sesi kunjungan, agenda, dan status tanggal |
| `POST` | `/api/v1/admin/kalender-operasional/agenda` | Membuat agenda bersama |
| `PATCH` | `/api/v1/admin/kalender-operasional/agenda/{id}` | Mengubah agenda dan mencatat audit sebelum/sesudah |
| `DELETE` | `/api/v1/admin/kalender-operasional/agenda/{id}` | Membatalkan agenda secara lunak |
| `DELETE` | `/api/v1/admin/kalender-operasional/kunjungan` | Menghapus satu atau beberapa kunjungan secara permanen dengan audit |
| `GET` / `POST` | `/api/v1/admin/buku-tamu` | Membaca riwayat aktif dengan filter sesi atau mencatat tap kartu/pengunjung manual |

Cron Supabase yang sudah terpasang memfinalisasi maksimal 31 tanggal per
eksekusi dan menyimpan progres. Tidak ada perubahan pada pengajuan, antrean,
perpanjangan, jatuh tempo, atau denda sirkulasi.

Sebelum aktivasi, verifikasi salinan cadangan, terapkan migrasi secara terencana,
pastikan cron `/api/v1/cron/harian` tetap berjalan, lalu uji tap pagi/siang,
duplikasi, penghapusan kunjungan terakhir, roster historis, audit penghapusan,
dan agenda lintas Admin. Jangan menjalankan seed untuk mengaktifkan fitur.

## 11. Referensi

- [Koha Community](https://koha-community.org/) dan [repositori Koha](https://github.com/Koha-Community/Koha), sebagai referensi domain sistem perpustakaan open-source. BILIK tidak menyalin aturan Koha yang tidak sesuai keputusan bisnisnya sendiri.
- [FullCalendar Event Object](https://fullcalendar.io/docs/event-object) dan [Event Parsing](https://fullcalendar.io/docs/event-parsing), sebagai referensi pemodelan agenda dan tanggal acara.
- [Dokumentasi tanggal dan waktu PostgreSQL](https://www.postgresql.org/docs/current/datatype-datetime.html), sebagai referensi pembedaan tanggal kalender dan timestamp kunjungan.
- [Spesifikasi teknis backend](spesifikasi-backend.md), untuk kondisi implementasi Buku Tamu yang sudah ada.
- [Integrasi perangkat RFID dan Barcode](integrasi-perangkat-rfid-dan-barcode.md), untuk alur pembaca kartu saat ini dan kebutuhan pemetaan UID jika hasil reader berbeda dari nomor induk.
