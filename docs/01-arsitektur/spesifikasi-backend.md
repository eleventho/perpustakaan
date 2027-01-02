# Spesifikasi Teknis Backend BILIK (Backend Technical Specification)

**Status:** P1 — Acuan Resmi Tim Backend (Framework-Agnostic)  
**Terakhir diperbarui:** 19 Desember 2026

Dokumen ini merupakan pedoman teknis lengkap untuk implementasi backend permanen BILIK (terlepas dari framework atau bahasa backend yang dipilih, serta menjadi acuan penyelarasan prototipe Next.js). Tim Backend tidak perlu menebak aturan bisnis, struktur role, transisi status, maupun standar audit log.

---

## 1. Arsitektur Identitas, Role, & Permission Matrix

### 1.1 Prinsip Identitas Tunggal (*One Identity, Multiple Workspaces*)
- Setiap pengguna hanya memiliki **1 akun tunggal** di tabel `pengguna`.
- Seorang pengguna dapat memiliki lebih dari satu peran (*multi-role* via tabel relasi `pengguna_peran`).
- Seluruh staf (`admin`, `admin_master`) otomatis memiliki akses **Mode Warga** dan tunduk pada aturan kelayakan peminjaman yang sama saat meminjam buku sebagai anggota.
- Backend wajib memvalidasi izin (*permission*) di setiap endpoint berdasarkan role pengguna yang sedang aktif pada sesi, bukan sekadar mengandalkan penyembunyian tombol di UI.

### 1.2 Peran Resmi Sistem (Disederhanakan: Warga & Admin)

> **Keputusan Arsitektur:** Peran `pustakawan` resmi dihapus/digabungkan ke dalam peran `admin` agar tata kelola sekolah lebih ringkas tanpa duplikasi. Seluruh tugas operasional meja sirkulasi, katalog, denda, dan stock opname dijalankan oleh `admin`.

| Peran (`kode_peran`) | Ruang Lingkup & Kewenangan | Batasan Kritis |
|---|---|---|
| **`warga`** | Katalog, favorit, rating/ulasan, pengajuan peminjaman, antrean FIFO, perpanjangan mandiri, profil & notifikasi pribadi. | Tidak dapat mengakses endpoint admin/manajemen. |
| **`admin`** | *Full Operational & Data CRUD*: CRUD master buku, kategori, eksemplar & QR Code, seluruh layanan meja sirkulasi (pinjam, kembali, pembatalan, perpanjangan), koreksi/pelunasan denda, Stock Opname, CRUD akun warga, buka blokir sanksi, pengaturan kebijakan sistem, lihat seluruh audit log & commit history. | **TIDAK DAPAT** mengelola, mengubah role, atau menghapus akun `admin` lain maupun `admin_master`. **TIDAK DAPAT** mengubah/menghapus `log_audit` dan `commit`. |
| **`admin_master`** | *Highest Authority*: 1 akun utama bawaan sistem. Memiliki seluruh wewenang `admin` + **halaman/endpoint eksklusif CRUD & pencabutan hak akun `admin` lainnya**. | Kebal terhadap penghapusan/penurunan role oleh akun mana pun. Tetap **TIDAK DAPAT** mengubah/menghapus `log_audit` dan `commit`. |

### 1.3 Matriks Permission Granular

| Area / Resource | `warga` | `admin` | `admin_master` |
|---|---|---|---|
| Katalog, Detail, Favorit, Rating, Ulasan | ✅ | ✅ (Mode Warga) | ✅ (Mode Warga) |
| Pengajuan Pinjam, Antrean, Perpanjangan Pribadi | ✅ | ✅ (Mode Warga) | ✅ (Mode Warga) |
| CRUD Buku, Kategori, Eksemplar, QR Code | ❌ | ✅ | ✅ |
| Sirkulasi Meja (Pinjam, Kembali, Pembatalan, Perpanjangan) | ❌ | ✅ | ✅ |
| CRUD / Koreksi / Pelunasan / Pembebasan Denda | ❌ | ✅ | ✅ |
| Stock Opname (Sesi, Fast-Scan, Commit) | ❌ | ✅ | ✅ |
| CRUD Akun Warga & Buka Blokir Sanksi | ❌ | ✅ | ✅ |
| Pengaturan Kebijakan Sistem (Tarif, Kuota, Jam) | ❌ | ✅ | ✅ |
| Audit Log & Commit History (Seluruh Sistem) | ❌ | ✅ | ✅ |
| CRUD Akun `admin` & Pemberian/Pencabutan Role Admin | ❌ | ❌ | ✅ (Eksklusif) |
| Ubah / Hapus Baris `log_audit` & `commit` | ❌ | ❌ | ❌ (Dilarang Mutlak) |

### 1.4 Klasifikasi Warga

- Tabel `pengguna` menyimpan `jabatan`, `kelas`, dan `jurusan` sebagai kolom terpisah.
- `jabatan` hanya menerima `siswa`, `guru`, atau `staf`.
- `kelas` dan `jurusan` wajib diisi untuk `siswa`; akun `guru` dan `staf` menyimpan `-` pada kedua kolom.
- Peran akses (`warga`, `admin`, `admin_master`) tetap terpisah dari jabatan warga.

### 1.5 Pengamanan Kata Sandi Awal

- Jika `wajib_ganti_password` bernilai `true`, backend menolak sesi tersebut pada seluruh endpoint terautentikasi. Pengecualian hanya untuk membaca identitas minimum pada endpoint sesi, mengganti kata sandi, dan keluar.
- Endpoint sesi untuk akun yang wajib mengganti kata sandi tidak mengembalikan data profil, pinjaman, denda, atau reservasi. Pengecekan ini harus dilakukan di lapisan server, bukan hanya melalui pengalihan halaman di klien.
- Reset kata sandi mencabut seluruh sesi akun sasaran dan mengaktifkan kembali `wajib_ganti_password`. Admin hanya dapat mengelola akun warga; pengelolaan akun Admin hanya untuk Admin Master.
- Sandi awal bersama tetap memiliki risiko: siapa pun yang mengetahui sandi tersebut dapat masuk dan menggantinya lebih dulu. Kewajiban ganti sandi di server membatasi akses API sebelum perubahan itu, tetapi tidak mencegah pengambilalihan akun melalui endpoint ganti sandi. Gunakan sandi sementara unik per akun atau alur pemulihan terverifikasi untuk menghilangkan risiko tersebut.

---

## 2. Kebijakan Penghapusan Akun (Hybrid Delete)

- **Soft Delete (`deleted_at` diisi timestamp):** Wajib digunakan untuk akun warga yang sudah lulus/keluar atau akun yang **sudah pernah memiliki histori transaksi** (pinjaman, reservasi, denda, atau audit log). Menjaga integritas `FOREIGN KEY` dan jejak historis.
- **Hard Delete (Hapus Permanen):** Diperbolehkan **hanya** untuk akun yang salah dibuat (typo/duplikat) dan **belum pernah** memiliki transaksi atau jejak operasional apa pun.
- Seluruh aksi penghapusan wajib dicatat dalam `log_audit` lengkap dengan alasan commit.

---

## 3. State Machine & Transisi Status Resmi (Bahasa Indonesia)

Seluruh status wajib menggunakan enum Bahasa Indonesia `snake_case` yang konsisten.

### 3.1 Eksemplar Fisik (`status_eksemplar`)
- `tersedia` $\rightarrow$ `direservasi` (saat dialokasikan ke pengajuan daring atau promosi antrean)
- `tersedia` $\rightarrow$ `dipinjam` (saat peminjaman langsung di meja)
- `direservasi` $\rightarrow$ `dipinjam` (saat warga mengklaim di meja sirkulasi)
- `direservasi` $\rightarrow$ `tersedia` (saat batal/kedaluwarsa & tidak ada antrean)
- `direservasi` $\rightarrow$ `rusak` (saat petugas membatalkan karena fisik rusak)
- `dipinjam` $\rightarrow$ `tersedia` / `rusak` / `hilang` (saat pengembalian atau opname)
- `tersedia` / `rusak` / `hilang` $\leftrightarrow$ diperbarui melalui **Stock Opname Commit** atau manajemen inventaris.

### 3.2 Pengajuan & Antrean (`status_reservasi`)
- Jenis `pengajuan`:
  - `siap_diambil` (otomatis mengunci 1 eksemplar `direservasi` + tenggat 24 jam)
  - `siap_diambil` $\rightarrow$ `selesai` (dikonfirmasi menjadi pinjaman di meja)
  - `siap_diambil` $\rightarrow$ `batal` (dibatalkan warga atau petugas dengan alasan `rusak`/`lainnya`)
  - `siap_diambil` $\rightarrow$ `ditolak` (ditolak petugas dengan alasan resmi)
  - `siap_diambil` $\rightarrow$ `kedaluwarsa` (saat tenggat lewat, diproses langsung dari hitung mundur atau oleh Cron Job sebagai cadangan $\rightarrow$ catat poin *no-show*)
- Jenis `antre`:
  - `menunggu` (urutan antrean FIFO)
  - `menunggu` $\rightarrow$ jenis `pengajuan`, status `siap_diambil` (dipromosikan otomatis secara atomik saat ada eksemplar layak bebas)
  - `menunggu` $\rightarrow$ `batal` (dibatalkan warga)
  - `kode_antrean` menjadi referensi tetap antrean; posisi antrean dihitung dari `created_at` dan `id`, sehingga tidak dipakai sebagai identitas transaksi.
- `POST /reservasi/pengajuan` dan `POST /reservasi/antre` menyimpan `durasi_hari` yang diminta warga (default 7, rentang 1–14). Promosi FIFO mengubah jenis dan status reservasi tanpa mengubah durasi tersebut.
- Saat serah terima, petugas dapat menyetujui durasi permintaan atau mengubahnya (rentang 1–30). Jika tidak ada durasi permintaan, gunakan `durasi_pinjam_hari` dari kebijakan. Hitung `tanggal_jatuh_tempo` dari waktu serah terima.

### 3.3 Pinjaman (`status_pinjaman`)
- `kode_pinjaman` diterbitkan ketika serah terima dikonfirmasi dan tetap mengikuti pinjaman hingga selesai.
- Untuk pinjaman dari pengajuan, `reservasi_id` menghubungkan nomor pinjaman dengan `kode_reservasi` dan `kode_antrean` asal.
- `aktif` $\rightarrow$ `terlambat` (ditentukan backend saat waktu server melewati `tanggal_jatuh_tempo`; Cron harian hanya merekonsiliasi status tersimpan)
- `aktif` / `terlambat` $\rightarrow$ `selesai` (saat dikembalikan fisik di meja petugas; jika `terlambat`, otomatis terbitkan baris di tabel `denda`).

### 3.4 Ajuan Perpanjangan (`status_ajuan_perpanjangan`)
- `menunggu` $\rightarrow$ `disetujui` (oleh petugas; `durasi_hari_disetujui` bisa sama atau diubah manual oleh petugas $\rightarrow$ otomatis menambah `tanggal_jatuh_tempo` pinjaman)
- `menunggu` $\rightarrow$ `ditolak` (oleh petugas dengan alasan catatan).

---

## 4. Standar Audit Log & Sistem Commit (Ala Git)

Seluruh perubahan data sensitif, koreksi transaksi, pembatalan petugas, persetujuan/penolakan perpanjangan, perubahan denda (termasuk batch multi-warga), perubahan role, dan pengesahan Stock Opname **wajib** menggunakan mekanisme **Commit**:

### 4.1 Struktur Tabel `log_audit` / `log_commit`
Setiap baris commit wajib menyimpan:
1. `id` (UUID) & `kode_commit` (misal hash pendek 8 karakter unik seperti `7a8f1c2d`).
2. `pengguna_id` (aktor yang melakukan eksekusi).
3. `konteks_peran` (`warga`, `admin`, `admin_master`, atau `sistem_cron`).
4. `aksi` (kode aksi standar, misal: `KONFIRMASI_PERPANJANGAN`, `KOREKSI_DENDA_MASSAL`, `COMMIT_OPNAME`, `CABUT_PERAN`).
5. `pesan_commit` (teks wajib dari petugas/sistem yang menjelaskan alasan perubahan).
6. `tabel` & `entitas_id` (objek target perubahan).
7. `data_lama` (JSONB) & `data_baru` (JSONB) sebagai *Diff Record*.
8. `created_at` (timestamp server).

### 4.2 Prinsip Konsistensi & Atomisitas Transaksi
- Setiap endpoint yang mengubah status lintas tabel (contoh: serah terima buku, pengembalian + denda + promosi antrean, atau commit opname) **WAJIB** dibungkus dalam satu `DATABASE TRANSACTION` (`BEGIN ... COMMIT / ROLLBACK`).
- Gunakan penguncian baris pesimis (`SELECT ... FOR UPDATE SKIP LOCKED` atau `FOR UPDATE`) saat mengalokasikan eksemplar atau mempromosikan antrean #1 agar bebas dari *race condition*.
- Serialisasikan operasi sirkulasi per judul dengan mengunci baris `buku` sebelum memeriksa ketersediaan, menerima antrean, atau mempromosikan kandidat.
- **Immutability:** Berikan proteksi trigger atau pencabutan hak akses SQL (`REVOKE UPDATE, DELETE ON log_audit`) agar tidak ada satu pun user atau aplikasi yang bisa menghapus atau mengubah catatan sejarah audit.

---

## 5. Standar Modul Stock Opname

1. `opname_sesi` menyimpan identitas sesi, petugas, kode akses, status, waktu mulai, waktu penyelesaian, waktu konfirmasi, dan alasan pembatalan.
2. `opname_detail` menyimpan snapshot QR Code, buku, penulis, sampul, lokasi rak, dan status eksemplar saat sesi dibuat. Snapshot menjaga hasil tetap merujuk pada data yang diperiksa meskipun katalog kemudian berubah.
3. Admin hanya dapat membuat sesi jika tidak ada pinjaman berstatus `aktif` atau `terlambat` dan tidak ada sesi opname yang belum dituntaskan. Jika masih ada pinjaman aktif, backend menolak sesi tanpa membatalkan reservasi. Jika tidak ada pinjaman aktif, backend membatalkan pengajuan berstatus `menunggu` atau `siap_diambil` dan antrean berstatus `menunggu`, lalu membuat notifikasi in-app bagi warga terdampak dalam transaksi pembuatan sesi.
4. Scanner mengirim QR Code dan kondisi `tersedia` atau `rusak` ke `POST /api/v1/admin/opname/{id}/pindai`. Backend mencocokkan QR Code ke snapshot, menolak duplikat, lalu mengembalikan metadata eksemplar dan jumlah hasil verifikasi yang tersimpan.
5. Status sesi baru mengikuti alur `berlangsung` ke `menunggu_konfirmasi`, lalu `dikonfirmasi` atau `dibatalkan`. Eksemplar yang belum dipindai menjadi temuan `hilang` ketika sesi diselesaikan, tetapi belum mengubah inventaris.
6. Konfirmasi memeriksa ulang snapshot, menerapkan kondisi akhir ke inventaris dalam satu transaksi, dan mencatat audit. Pembatalan sesi tidak mengubah inventaris.
7. Backend menahan konfirmasi pinjam, pengajuan peminjaman, dan pendaftaran antrean selama sesi berlangsung atau menunggu konfirmasi. Scanner membuka kamera hanya saat BILIK berjalan dalam mode standalone di ponsel Android atau iPhone. Manifest menyediakan ikon instalasi; saat tombol scan digunakan dari browser, UI menampilkan pesan singkat untuk memasang BILIK. Pemeriksaan mode standalone dan jenis perangkat di klien adalah pembatas UX, bukan bukti keamanan untuk API. Endpoint tetap wajib memeriksa sesi login, peran admin, dan akses sesi. Setiap hasil scan harus mendapat respons backend; pemindaian dan penyimpanan offline tidak tersedia.
8. Kode akses setiap sesi baru divalidasi backend saat sesi dibuat, saat admin membuka sesi aktif, dan saat sesi diselesaikan, dikonfirmasi, atau dibatalkan. Setelah kode pembuka cocok, server menyimpan cakupan sesi aktif pada baris sesi di basis data dan menerbitkan cookie `HttpOnly` yang ditandatangani terhadap token login, pengguna, dan ID sesi pada cakupan Admin dan Auth. Penanda basis data menjadi sumber kebenaran untuk akses aktif, sehingga menghapus cookie di browser tidak melewati verifikasi kode saat keluar. Cookie akses digunakan untuk detail aktif dan pemindaian; kode tidak disimpan di browser atau dikirim ulang pada setiap scan. Endpoint logout dan perubahan konteks ke Warga memvalidasi ulang kode sesi aktif sebelum menghapus sesi login atau mengubah konteks server; kode salah/tidak tersedia tidak mengubah keduanya. `requireAdmin()` dan `requireAdminMaster()` juga memeriksa `konteks_peran_aktif`. Cakupan akses basis data serta cookie dicabut setelah sesi berhasil ditinggalkan. Sesi historis tanpa hash kode akses tetap dapat digunakan admin yang sudah login untuk membaca/memindai sesuai aturan migrasi, tetapi sesi aktif tanpa hash tidak dapat dilewati saat logout/pergantian konteks. Detail sesi tidak aktif dapat dibaca tanpa kode.

Nilai status lama `draf`, `berjalan`, dan `selesai_commit` tetap dibaca untuk data historis. Sesi baru memakai status terbaru di atas.

---

## 6. Sistem Notifikasi & Pemrosesan Otomatis

### 6.1 Kebijakan Saluran
- **Warga:** Notifikasi *in-app* aktif. Email direncanakan setelah alur verifikasi alamat dan preferensi email disepakati.
- **Admin:** Notifikasi *In-App* saja (tanpa email).

### 6.2 Idempotensi & Ketahanan Email
- Jika email diterapkan, kegagalan pengiriman SMTP/API **tidak boleh membatalkan transaksi bisnis utama**.
- Saat email diaktifkan, catat status pengiriman di tabel `antrean_email` (`antre_kirim`, `terkirim`, `gagal`, `coba_ulang`) dengan `kunci_idempoten` agar tidak terjadi pengiriman ganda.

### 6.3 Pemicu Transaksi & Tugas Terjadwal
1. **Kedaluwarsa Pengajuan:** Sebelum aksi yang memakai warga atau buku terkait, backend memproses pengajuan yang sudah melewati tenggat di dalam transaksi yang sama. Pengajuan dilepas dan antrean FIFO dipromosikan tanpa menunggu scheduler. Supabase Cron menjalankan rekonsiliasi cadangan dan pemicu pengingat setiap menit, bukan penentu kelayakan aksi berikutnya.
2. **Keterlambatan & Denda:** Backend mengenakan denda pertama saat waktu jatuh tempo terlewati, lalu menambah satu tarif setiap 24 jam. Profil warga dan daftar Admin menghitung denda berjalan dari pinjaman yang belum dikembalikan, sehingga tampilan nominal tidak menunggu scheduler. Perhitungan berhenti saat buku dikembalikan dan nilai final disimpan pada transaksi pengembalian. Scheduler Supabase memanggil handler backend setiap menit untuk merekonsiliasi status dan catatan denda serta mengirim pemberitahuan. Tanpa pemicu terjadwal, serverless tidak dapat mengirim perubahan spontan saat sistem idle.
3. **Job Pengingat Pengembalian:** Kirim pengingat H-3, H-1, dan Hari-H sebelum tanggal jatuh tempo pengembalian.

Supabase Cron (`pg_cron`) mengirim HTTP POST melalui `pg_net` ke handler
backend yang sama di Vercel. Scheduler berada di Supabase, sedangkan logika
transaksi tetap berada di backend BILIK agar tidak diduplikasi ke SQL.
Panggilan membawa `CRON_SECRET` yang disimpan di Supabase Vault dengan nama
`bilik_cron_secret`; nilainya harus sama dengan Secret `CRON_SECRET` pada
environment Production Vercel. Jangan menaruh secret di repositori atau chat.

Siapkan secret di kedua platform sebelum menjalankan
[`frontend/prisma/supabase-scheduler.sql`](../../frontend/prisma/supabase-scheduler.sql)
melalui Supabase SQL Editor. Periksa `cron.job_run_details` untuk status
jadwal dan `net._http_response` untuk hasil HTTP. Jadwal berjalan setiap menit
agar status, denda, dan pengingat segera direkonsiliasi. Proses tetap dapat
tertunda jika deployment backend Vercel tidak tersedia; eksekusi berikutnya
akan mengulangi rekonsiliasi secara idempoten.

### 6.4 Status notifikasi pada implementasi

Notifikasi yang benar-benar dibuat saat ini dikirim melalui aplikasi. Warga
menerima notifikasi pengajuan dan antrean, pengingat pengambilan dan
pengembalian, perubahan peminjaman, keterlambatan dan denda, keputusan
perpanjangan, pemblokiran akun, peringatan moderasi ulasan, serta sesi Pekan
Literasi baru. Admin menerima notifikasi pengajuan baru, promosi antrean,
ajuan perpanjangan, dan laporan ulasan.

Notifikasi Admin menggunakan target `admin`; Admin Master dapat melihatnya
melalui konteks Admin. Belum ditemukan produsen notifikasi tersimpan dengan
target `admin_master`. Email belum dikirim. Push perangkat hanya dikirim jika
VAPID dikonfigurasi dan pengguna telah menyetujuinya. Preferensi email yang
disimpan di profil tidak mengaktifkan pengiriman email. Daftar terbaru
dibatasi 40 notifikasi dan disegarkan melalui event realtime.

---

## 7. Catatan Teknis Keamanan Database (RLS & Auth)

1. **Verifikasi Sesi Wajib:** Seluruh endpoint non-publik wajib memvalidasi token sesi `httpOnly` dari tabel `sesi` di backend. Dilarang memercayai header `x-user-id` dari klien di lingkungan produksi.
2. **Kebijakan Row Level Security (RLS):** Jika migrasi database mengaktifkan `ENABLE ROW LEVEL SECURITY`, pastikan setiap tabel memiliki `CREATE POLICY` yang eksplisit atau koneksi backend menggunakan peran database dengan hak `BYPASSRLS` yang terkontrol ketat di server.

---

## 8. Status Implementasi Modul Prioritas

Catatan ini membedakan spesifikasi target dari kondisi kode saat ini. Status
berikut ditinjau pada 22 Desember 2026.

| Modul | Kondisi implementasi | Pekerjaan logika yang tersisa |
|---|---|---|
| Buku Tamu | Pencatatan kartu dan manual, deduplikasi 10 detik, audit, pencarian, filter tanggal, ringkasan, pagination, ekspor, dan sinkronisasi realtime sudah tersedia. | Pemindaian kartu saat ini mencocokkan nilai yang dibaca dengan `nomor_induk`. Jika pembaca RFID mengirim UID kartu yang berbeda, diperlukan pemetaan UID ke warga dan pengujian dengan perangkat sebenarnya. |
| Stock Opname | Sesi dan snapshot menyimpan metadata eksemplar; pemindaian kamera memvalidasi QR Code ke backend; hasil duplikat ditolak; sesi menunggu konfirmasi sebelum inventaris berubah; perubahan inventaris dicatat dalam audit; transaksi peminjaman ditahan selama sesi belum tuntas. Dua migrasi Prisma sudah diterapkan ke basis data yang terhubung dan status migrasi serta kolom snapshot sudah diverifikasi. Manifest menyediakan ikon 192×192 dan 512×512, metadata aplikasi iOS, serta mode standalone. UI scanner membatasi kamera ke ponsel Android/iPhone yang membuka BILIK sebagai aplikasi terpasang. Kode sesi aktif ditegakkan backend dan akses disimpan dalam cookie `HttpOnly`, bukan `sessionStorage`. | Izin kamera dan pemindaian melalui perangkat nyata pada origin HTTPS belum diuji. Scan tetap memerlukan koneksi backend; service worker dan cache offline sengaja tidak digunakan agar data sesi tidak disajikan sebagai hasil valid saat koneksi terputus. Pemeriksaan standalone/perangkat di klien bukan kontrol keamanan API. |
| Laporan & Statistik | Halaman statistik memakai endpoint `/api/v1/admin/laporan/statistik`; antrean laporan ulasan tetap memakai `/api/v1/admin/laporan`. Manajemen Ulasan tersedia terpisah di `/admin/ulasan`, termasuk pencarian, filter, arsip, pemulihan, dan audit. | Implementasi lokal sudah memisahkan kontrak dan menambahkan agregat rating/distribusi ulasan. Typecheck, pengujian, serta uji runtime masih harus lulus sebelum dinyatakan terverifikasi. |

### Urutan penyelesaian

1. Jalankan typecheck, tes, lint, dan validasi runtime untuk endpoint statistik,
   filter periode, serta Manajemen Ulasan.
2. Pengguna menguji izin kamera dan pemindaian Stock Opname pada perangkat
   nyata melalui origin HTTPS. Jangan menganggap pembatasan UI PWA sebagai
   kontrol keamanan API.
3. Pastikan format keluaran pembaca kartu Buku Tamu. Tambahkan pemetaan UID
   hanya jika perangkat menggunakan UID yang berbeda dari nomor induk.
4. Dukungan pemindaian offline tidak termasuk karena setiap QR Code perlu
   divalidasi backend.

Stock Opname membuat notifikasi in-app untuk warga yang pengajuan atau
antreannya dibatalkan saat sesi dimulai. Sistem belum mengirim notifikasi
terpisah kepada Admin untuk perubahan status sesi. Aktivitas Buku Tamu juga
belum membuat notifikasi.
