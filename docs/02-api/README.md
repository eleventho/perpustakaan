# Standar & Kontrak API BILIK

Dokumentasi ini menjadi acuan kontrak REST API antara Frontend dan Backend BILIK.

## 1. Sumber Kontrak & Standar Format

- **Spesifikasi OpenAPI:** Lihat [`openapi.yaml`](openapi.yaml).
- **Routing hasil pemindaian:** Lihat [Spesifikasi Alur Pemindaian Kontekstual](./alur-pemindaian-kontekstual.md) untuk alur kartu dan QR Code pada Sirkulasi, Pekan Literasi, Buku Tamu, dan Stock Opname. Dokumen tersebut membedakan perilaku target dari integrasi yang sudah tersedia.
- **Bahasa Payload & Enum:** Wajib menggunakan **100% Bahasa Indonesia (`snake_case`)** sesuai [Standar Penamaan & Bahasa](../01-arsitektur/penamaan-dan-bahasa.md) (contoh: `status: "direservasi"`, `kode_reservasi`, `pesan_commit`).
- **Klasifikasi Warga:** Payload pengguna memisahkan `jabatan`, `kelas`, dan `jurusan`. Jabatan `siswa` wajib mengisi kelas dan jurusan; jabatan `guru` atau `staf` menggunakan `-` untuk keduanya.
- **Format Error Standar (RFC 7807 / RFC 9457):**
  Seluruh respons error (`4xx` / `5xx`) wajib mengembalikan `application/problem+json`:
  ```json
  {
    "type": "https://bilik.smktibazma.sch.id/problems/eksemplar-direservasi",
    "title": "Eksemplar Tidak Dapat Dipinjam",
    "status": 409,
    "code": "EKSEMPLAR_DIRESERVASI_ORANG_LAIN",
    "detail": "Eksemplar buku tidak dapat dipinjam. Buku ini sedang dialokasikan untuk pengajuan peminjaman warga lain. Silakan pilih eksemplar buku lain yang tersedia.",
    "instance": "/api/v1/staf/sirkulasi/konfirmasi-pinjam"
  }
  ```

## 2. Aturan Keamanan & Otorisasi

1. Seluruh endpoint warga dan staf wajib memverifikasi **sesi terautentikasi** dari cookie `httpOnly` (bukan header `x-user-id` bebas di produksi).
2. Backend wajib memeriksa izin (*permission*) berdasarkan peran aktif (`warga`, `admin`, `admin_master`) sesuai matriks di [Spesifikasi Teknis Backend](../01-arsitektur/spesifikasi-backend.md) dan [Workflow Peran Backend](../01-arsitektur/workflow-peran-backend.md).
3. Mutasi sensitif oleh staf harus dicatat ke `log_audit`. Endpoint Stock Opname memakai field khusus sesuai aksi: `pesan_commit` saat konfirmasi (opsional, dengan pesan audit bawaan), `alasan_batal` saat pembatalan, dan tidak meminta catatan saat sesi diselesaikan.
4. Konteks workspace dan cakupan sesi aktif disimpan di basis data pada sesi server. Penanda sesi server adalah sumber kebenaran: cookie bertanda tangan yang tertinggal tidak cukup untuk meminta kode atau memberi akses jika penanda server sudah kosong. Endpoint Admin menolak konteks Warga. Kode diminta saat membuka sesi aktif dan saat menutup akses selama sesi masih aktif; akses sesi yang sudah selesai atau dibatalkan dapat ditutup tanpa kode. Setelah ditutup, navigasi ke halaman Admin lain, perpindahan ke Warga, dan logout tidak meminta kode hanya karena ada sesi aktif lain. Masuk kembali ke sesi aktif meminta kode lagi. Kode salah tidak mengubah konteks dan tidak menghapus login.

### Autentikasi & workspace

| Metode | Endpoint | Fungsi |
|---|---|---|
| `POST` | `/api/v1/auth/konteks` | Mengubah `konteks_peran_aktif`; memvalidasi kode untuk akses yang masih terbuka dan sesinya masih aktif, lalu mencabut aksesnya |
| `POST` | `/api/v1/auth/keluar` | Menutup sesi login; memvalidasi kode hanya untuk akses yang masih terbuka dan sesinya masih aktif |

## 3. Cache dan Pagination

- Respons `/api/v1/*` secara default memakai `Cache-Control: private, no-store`. Respons personal, sesi, admin, dan transaksi tidak boleh tersimpan di CDN.
- Pengecualian publik hanya endpoint kategori katalog (`GET /api/v1/katalog/kategori`), dengan `max-age=60`, `s-maxage=300`, dan `stale-while-revalidate=300`.
- Cache server internal katalog menggunakan TTL 60 detik untuk halaman pertama tanpa filter; kategori menggunakan TTL 300 detik. Cache dibatalkan setelah perubahan buku, eksemplar, antrean yang memengaruhi ketersediaan, atau rating ulasan.
- Sitemap memakai revalidasi 3600 detik. Ini bukan kebijakan cache untuk respons API.
- Daftar yang tumbuh menggunakan parameter `page` dan `limit` (limit dibatasi server) dengan objek `pagination`; riwayat pinjaman memakai `riwayat_page` dan `riwayat_limit`; katalog memakai `cursor` UUID dan `limit` bilangan bulat 1–48 (default 12). Katalog mengembalikan `total`, `next_cursor`, dan `has_more`; setiap halaman lanjutan harus mengirim ulang seluruh filter aktif. UI harus menggunakan metadata pagination dari API, bukan mengambil seluruh tabel lalu memotongnya di browser.
- Endpoint katalog membatasi `exclude` hingga 50 ID dan menolak `cursor`, `sort`, `limit`, atau filter DDC yang tidak valid dengan respons `application/problem+json` berstatus 400.
- Halaman publik detail buku memakai slug judul di `/buku/{slug}`. API detail tetap menerima UUID lama untuk kompatibilitas; ID internal dan payload transaksi tetap memakai UUID.

### Katalog OPAC dan klasifikasi DDC

- `GET /api/v1/katalog` menerima `kelas_ddc` (satu digit `0`–`9`) dan `kode_ddc` (awalan tiga digit dengan pecahan desimal opsional); keduanya tetap dipertahankan bersama filter lain pada setiap permintaan cursor.
- Daftar admin `GET /api/v1/admin/buku` menerima filter opsional `status_ddc=belum_ditinjau|terverifikasi`; filter diterapkan sebelum pagination sehingga jumlah dan halaman tetap sinkron.
- `buku.kode_ddc` menyimpan klasifikasi DDC terpisah dari `buku.nomor_panggil`, yaitu label panggil lokal. Kode lama tetap disimpan tetapi berstatus `belum_ditinjau`; hanya kode `terverifikasi` yang dapat dipakai filter/pengelompokan publik. Verifikasi mensyaratkan sumber katalog dan waktu pemeriksaan.
- Katalog publik hanya mengirimkan `kode_ddc` terverifikasi. Kartu buku menampilkan kategori tematik, bukan nomor DDC; beranda menampilkan nama kelas tanpa angka klasifikasi. Detail buku menampilkan lokasi semua eksemplar yang tersedia.
- Admin mengelola zona melalui `GET/POST/PATCH /api/v1/admin/lokasi-rak`. Lokasi eksemplar dapat dipilih di `/admin/eksemplar`; lokasi yang nonaktif tidak dapat dipakai untuk penempatan baru, dan eksemplar yang sedang dipinjam/direservasi tidak dapat dipindahkan.
- `lokasi_rak.rentang_ddc` adalah label manual untuk panduan papan rak, bukan aturan klasifikasi otomatis. Lokasi lama tetap dipertahankan; salinan baru dimulai pada `Belum ditentukan` sampai lokasi fisiknya dipastikan.
- Gunakan kelas DDC umum 000–900 dari Dewey Decimal Classification. Jangan menyamakan kategori tematik dengan kelas DDC. Rujukan struktur DDC dan rekaman klasifikasi MARC adalah OCLC DDC dan MARC 21 Field 082.

## 4. Buku Tamu dan Kalender Operasional

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/v1/admin/kalender-operasional?bulan=YYYY-MM` | Admin | Ringkasan kunjungan dan agenda per tanggal dalam satu bulan |
| `GET` | `/api/v1/admin/kalender-operasional?tanggal=YYYY-MM-DD` | Admin | Detail agenda, roster warga pada tanggal tersebut, sesi pagi/siang, kunjungan, dan status final |
| `POST` | `/api/v1/admin/kalender-operasional/agenda` | Admin | Membuat agenda bersama |
| `PATCH` | `/api/v1/admin/kalender-operasional/agenda/{id}` | Admin | Mengubah agenda dan menyimpan nilai sebelum/sesudah ke audit |
| `DELETE` | `/api/v1/admin/kalender-operasional/agenda/{id}` | Admin | Membatalkan agenda tanpa menghapus riwayat |
| `DELETE` | `/api/v1/admin/kalender-operasional/kunjungan` | Admin | Menghapus 1 sampai 100 catatan kunjungan dalam satu transaksi dan mencatat data lama ke Audit Log |
| `GET` | `/api/v1/admin/buku-tamu` | Admin | Membaca riwayat aktif berpaginasi dengan filter sesi atau mencari warga untuk input manual |
| `POST` | `/api/v1/admin/buku-tamu` | Admin | Mencatat tap kartu atau kunjungan manual |

Tanggal operasional dan batas sesi memakai `Asia/Jakarta`. Sesi pagi berakhir
tepat sebelum pukul 12.00; sesi siang dimulai pada pukul 12.00. Backend hanya
menyimpan tap pertama yang sah untuk warga pada tanggal dan sesi yang sama.
Pencatatan baru hanya diizinkan pada hari berjalan dan mulai 25 Desember 2026.
Pemindaian kartu melalui reader USB HID mencocokkan nomor induk atau UID kartu
(`uid_rfid`) yang sudah terdaftar di basis data. UID yang tidak dikenal ditolak
sebagai kartu tidak terdaftar.

Status tanggal lampau tanpa kunjungan hanya dianggap final setelah penanda
`hari_tanpa_kunjungan` dibuat oleh scheduler harian. Roster historis memakai
rentang `keanggotaan_warga`, sehingga perubahan peran atau penghapusan akun
setelah tanggal tersebut tidak mengubah roster lama. Status kalender tidak
mengubah pengajuan peminjaman, antrean, perpanjangan, jatuh tempo, atau denda.

## 5. Pekan Literasi

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/v1/admin/literasi` | Admin | Daftar sesi dengan pencarian dan rentang tanggal |
| `POST` | `/api/v1/admin/literasi` | Admin | Membuat sesi, menginisialisasi peserta, dan mengirim notifikasi |
| `DELETE` | `/api/v1/admin/literasi` | Admin | Mengarsipkan sesi yang sudah selesai (`ids`) |
| `GET` | `/api/v1/admin/literasi/{slug}` | Admin | Detail sesi, peserta, dan ringkasan kehadiran; sesi aktif memerlukan akses PIN yang terverifikasi |
| `PATCH` | `/api/v1/admin/literasi/{slug}` | Admin | Menyelesaikan sesi dengan PIN |
| `POST` | `/api/v1/admin/literasi/{slug}/pin` | Admin | Memverifikasi PIN dan menerbitkan atau mencabut cookie akses sesi |
| `GET` | `/api/v1/admin/literasi/{slug}/peserta?nomor_induk={nomor_induk}` | Admin | Memerlukan cookie akses sesi aktif untuk mencocokkan kartu peserta |
| `PATCH` | `/api/v1/admin/literasi/{slug}/peserta` | Admin | Memerlukan cookie akses sesi aktif untuk mengubah catatan bacaan kiosk |
| `GET` | `/api/v1/admin/literasi/{slug}/peserta/{pesertaId}` | Admin | Membaca jejak audit peserta; sesi aktif memerlukan cookie akses |
| `GET` | `/api/v1/admin/literasi/buku?q={kata_kunci}` | Admin | Mencari judul, penulis, atau QR Code katalog |
| `GET` | `/api/v1/profil/literasi?page={halaman}&limit={jumlah}` | Warga | Melihat sesi dan bacaan milik akun sendiri secara berpaginasi |
| `PATCH` | `/api/v1/profil/literasi/{pesertaId}` | Guru atau staf | Mengisi atau mengubah bacaan mandiri selama sesi aktif |

Semua mutasi bacaan memvalidasi rentang halaman di backend dan mencatat perubahan pada riwayat sesi. Input mandiri hanya tersedia untuk guru dan staf. Rincian parameter, payload, dan respons ada di [`openapi.yaml`](openapi.yaml).

PIN sesi aktif diverifikasi di backend. Setelah cocok, server menerbitkan cookie `HttpOnly` yang ditandatangani terhadap sesi login dan slug Pekan Literasi. Detail sesi aktif, pemindaian kartu, mutasi bacaan, serta audit peserta memeriksa cookie tersebut. Keluar dari sesi, beralih ke Warga, dan logout memvalidasi PIN aktif di backend lalu mencabut cookie. Detail sesi selesai dapat dibaca tanpa PIN.

## 6. Denda

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/v1/admin/denda` | Admin | Mengambil riwayat denda dengan filter `denda_status` (`semua`, `belum_lunas`, `lunas`, `dibebaskan`) dan nominal denda berjalan yang tidak terpengaruh filter |
| `GET` | `/api/v1/profil/pelanggaran` | Warga | Mengambil pelanggaran, riwayat denda, dan nominal denda berjalan milik akun |

Nominal denda berjalan dihitung langsung dari waktu jatuh tempo dan tarif aktif.
Scheduler tetap merekonsiliasi catatan denda serta mengirim notifikasi, sedangkan
nilai final tercatat saat pengembalian buku.

Ringkasan admin tidak terpengaruh filter riwayat. `total_belum_lunas` mencakup
denda berjalan, `total_denda_diterima` menjumlahkan denda berstatus `lunas`, dan
`total_denda` menjumlahkan denda belum lunas dan diterima, tanpa denda yang
berstatus `dibebaskan`.

## 7. Manajemen Ulasan dan Laporan

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/v1/admin/ulasan?page={halaman}&limit={jumlah}` | Admin | Mencari dan memfilter ulasan warga, termasuk status tayang/tersembunyi/arsip, rating, tanggal, dan urutan |
| `PATCH` | `/api/v1/admin/ulasan` | Admin | Mengubah satu ulasan atau mengubah status beberapa ulasan; semua perubahan dicatat pada Audit Log |
| `DELETE` | `/api/v1/admin/ulasan` | Admin | Menghapus ulasan secara permanen setelah konfirmasi; laporan tetap disimpan dengan snapshot |
| `GET` | `/api/v1/admin/laporan?page={halaman}&limit={jumlah}` | Admin | Mencari laporan berdasarkan kode/pelapor/buku/ulasan; memfilter status dan tanggal; respons menyertakan pagination serta jumlah laporan menunggu global |
| `GET` | `/api/v1/admin/laporan/statistik?dari={tanggal}&sampai={tanggal}` | Admin | Mengambil statistik operasional, ulasan, rating, dan laporan pada rentang tanggal `YYYY-MM-DD` |

Halaman Manajemen Ulasan berada di `/admin/ulasan` dan terpisah dari
Laporan & Statistik. Rating ulasan warga tetap bilangan bulat 1–5; rata-rata
dan distribusi statistik dihitung dari ulasan yang tayang dalam periode yang
dipilih. Semua waktu batas periode menggunakan `Asia/Jakarta`.
Endpoint daftar memakai `page` mulai 1 dan `limit` default 20, maksimum 100.
Filter daftar ulasan juga menerima `dari`, `sampai`, dan `urutan`
(`terbaru`, `terlama`, `rating_tertinggi`, `rating_terendah`,
`laporan_terbanyak`). Antrean laporan menerima `q`, `status` (`semua`,
`menunggu`, `selesai`, `ditolak`), `dari`, dan `sampai`; badge jumlah menunggu
tetap menghitung seluruh antrean dan tidak terpengaruh filter.

## 8. Preferensi Animasi ASCII

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `PATCH` | `/api/v1/profil/animasi-ascii` | Warga yang sudah masuk | Menyimpan pilihan animasi pada akun. Nilai awal akun dan kondisi sebelum masuk adalah mati. |

## 9. Stock Opname

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/v1/admin/opname/prasyarat` | Admin | Mengembalikan kelayakan sesi dan jumlah pinjaman aktif |
| `GET` | `/api/v1/admin/opname` | Admin | Daftar sesi dan prasyarat terbaru |
| `POST` | `/api/v1/admin/opname` | Admin | Membuat snapshot sesi; bila tidak ada pinjaman aktif, membatalkan pengajuan dan antrean aktif serta mengirim notifikasi |
| `GET` | `/api/v1/admin/opname/{id}` | Admin | Detail snapshot; sesi berlangsung memerlukan cookie akses terverifikasi |
| `POST` | `/api/v1/admin/opname/{id}/akses` | Admin | Memvalidasi kode, lalu menerbitkan cookie saat `aksi=buka` atau mencabutnya saat `aksi=keluar` |
| `POST` | `/api/v1/admin/opname/{id}/pindai` | Admin | Memerlukan cookie akses; memvalidasi QR Code dan menyimpan kondisi eksemplar |
| `POST` | `/api/v1/admin/opname/{id}/selesai` | Admin | Memvalidasi kode di backend, mengakhiri pemindaian, lalu mencabut cookie |
| `POST` | `/api/v1/admin/opname/{id}/konfirmasi` | Admin | Memvalidasi kode di backend, menerapkan hasil ke inventaris, dan mencatat audit |
| `POST` | `/api/v1/admin/opname/{id}/batal` | Admin | Memvalidasi kode di backend dan membatalkan sesi tanpa mengubah inventaris |

Respons pemindaian menyertakan sampul, judul, penulis, QR Code, kondisi, dan
jumlah verifikasi tersimpan di sesi. Pemindaian duplikat atau QR Code di luar
snapshot ditolak. Selama sesi berlangsung atau menunggu konfirmasi, backend
menahan konfirmasi pinjam, pengajuan peminjaman, dan pendaftaran antrean.
Manifest PWA menyediakan metadata aplikasi; scanner tetap membutuhkan
koneksi server karena backend memvalidasi setiap QR Code.

Kode akses tidak disimpan di `sessionStorage` dan tidak dikirim ulang pada tiap scan. Cakupan akses aktif dicatat di basis data pada sesi login; cookie akses sesi ditandatangani terhadap token sesi admin, pengguna, dan ID sesi, serta memakai `HttpOnly`, `SameSite=Lax`, dan masa berlaku terbatas. Sesi yang tidak lagi berlangsung dapat ditinggalkan tanpa kode. Sesi historis yang belum memiliki hash kode akses tetap dapat dibaca admin yang sudah login; bila sesi tanpa hash masih berstatus aktif, perpindahan konteks atau logout ditolak sampai sesi ditutup dari Workspace Admin. Semua sesi baru wajib memakai kode yang diverifikasi backend.

## 10. Notifikasi Perangkat

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/v1/notifikasi/perangkat` | Pengguna yang sudah masuk | Mengambil kunci publik VAPID dan status kesiapan kanal |
| `POST` | `/api/v1/notifikasi/perangkat` | Pengguna yang sudah masuk | Menautkan langganan push perangkat ke akun |
| `DELETE` | `/api/v1/notifikasi/perangkat` | Pengguna yang sudah masuk | Melepas langganan push pada perangkat saat ini |

Push hanya didaftarkan dari PWA yang terpasang setelah pengguna menekan tombol
persetujuan. Server memvalidasi domain endpoint push, menyimpan endpoint dan
kunci enkripsi dengan akun, lalu mengirim notifikasi OS untuk setiap notifikasi
in-app baru. Isi push dibuat umum untuk melindungi rincian transaksi di layar
kunci. Konfigurasi `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `VAPID_SUBJECT`
harus tersedia pada environment server. Buat satu pasangan kunci per
environment dengan `npx web-push generate-vapid-keys`, simpan kunci privat
sebagai secret, lalu terapkan migrasi `notifikasi_perangkat` sebelum deploy.
Tanpa konfigurasi VAPID, notifikasi in-app tetap aktif.
