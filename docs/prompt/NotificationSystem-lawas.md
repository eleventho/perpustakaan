# BILIK — Notification System, Circulation, Fine Management, Audit Log & Reporting Refinement

Lakukan audit dan penyempurnaan terhadap sistem notifikasi, sirkulasi, pengembalian, pengelolaan denda, pencatatan aktivitas, serta laporan pada aplikasi perpustakaan digital BILIK.

Fokus utama pekerjaan ini adalah memastikan seluruh aktivitas perpustakaan memiliki alur bisnis yang konsisten, notifikasi dikirim kepada penerima yang tepat, perubahan data tercatat dengan benar, dan laporan dihasilkan berdasarkan data aktual.

**PENTING: Jangan melakukan implementasi secara langsung tanpa memeriksa repository dan aturan bisnis yang sudah tersedia. Audit terlebih dahulu struktur database, migration, enum, service, komponen, routing, sistem autentikasi, permission, serta dokumentasi proyek. Pertahankan implementasi yang sudah benar. Jangan membuat asumsi mengenai struktur database atau mengubah konvensi yang sudah berlaku.**

---

# BAGIAN 1 — PEMBAGIAN KONTEX NOTIFIKASI

BILIK memiliki tiga role utama:

1. Warga.
2. Admin.
3. Super Admin.

Tidak ada role terpisah bernama Pustakawan. Seluruh kewenangan operasional perpustakaan dijalankan oleh Admin sesuai permission yang berlaku.

Satu pengguna dapat memiliki lebih dari satu role. Oleh karena itu, pemisahan notifikasi harus berdasarkan konteks aplikasi dan kewenangan, bukan dengan membuat akun atau identitas pengguna yang berbeda.

## 1.1. Notification Center Warga

Notification Center Warga hanya menampilkan informasi pribadi yang berkaitan langsung dengan:
- Akun Warga.
- Verifikasi email.
- Pengajuan peminjaman.
- Antrean buku.
- Peminjaman.
- Pengembalian.
- Jatuh tempo.
- Denda.
- Pelanggaran.
- Pemblokiran dan pemulihan akun.

## 1.2. Notification Center Admin

Notification Center Admin hanya menampilkan informasi operasional yang berkaitan dengan tanggung jawab administratif dan membutuhkan perhatian atau tindakan Admin.

Contohnya:
- Pengajuan peminjaman baru.
- Permintaan perpanjangan yang membutuhkan keputusan.
- Keberatan pemblokiran yang membutuhkan pemeriksaan.
- Pembayaran denda yang membutuhkan verifikasi manual.
- Pengecualian operasional yang membutuhkan tindakan.

Tidak semua aktivitas Admin harus menjadi notifikasi. Perubahan data, status buku, pencetakan barcode, stock opname, dan aktivitas administratif rutin harus dicatat dalam Activity Log atau Audit Log.

## 1.3. Notification Center Super Admin

Super Admin mendapatkan notifikasi khusus mengenai:
- Gangguan database.
- Gangguan API.
- Kegagalan proses penting.
- Kegagalan backup ketika fitur backup nantinya tersedia.
- Kegagalan migration.
- Anomali keamanan.
- Perubahan konfigurasi sistem yang sensitif.

Notifikasi ini tidak boleh bercampur dengan notifikasi operasional perpustakaan.

## 1.4. Pemisahan halaman notifikasi

Setiap konteks harus mempunyai Notification Center sendiri.

Ketentuan:
- Ikon lonceng pada halaman Warga menampilkan notifikasi Warga.
- Ikon lonceng pada halaman Admin menampilkan notifikasi Admin.
- Ikon lonceng pada halaman Super Admin menampilkan notifikasi sistem sesuai kewenangan.
- Jumlah unread hanya menghitung notifikasi pada konteks tersebut.
- Tombol "Lebih Banyak" harus mengarah ke halaman seluruh notifikasi dalam konteks yang sedang digunakan.
- Jangan mengarahkan notifikasi Admin ke halaman notifikasi Warga.
- Jangan mencampur data notifikasi dari konteks berbeda hanya karena pengguna memiliki beberapa role.

# BAGIAN 2 — TEMPORARY FEEDBACK (TOAST / SNACKBAR)

Buat mekanisme pemberitahuan sementara untuk memberikan respons langsung terhadap tindakan pengguna.

Mekanisme ini berbeda dari Notification Center.

Gunakan untuk:
- Pengajuan peminjaman tidak dapat dilanjutkan karena persyaratan tidak terpenuhi.
- Pendaftaran antrean ditolak karena tidak memenuhi persyaratan.
- Akun sedang diblokir.
- Warga masih memiliki pengajuan peminjaman aktif.
- Warga masih mempunyai antrean buku lain.
- Warga masih memiliki peminjaman aktif.
- Buku tidak tersedia.
- Kartu anggota tidak sesuai.
- Barcode eksemplar tidak sesuai.
- Transaksi gagal.
- Pembatalan berhasil.
- Proses berhasil atau gagal lainnya yang membutuhkan umpan balik langsung.

## Ketentuan

1. Toast tidak disimpan ke database sebagai notifikasi permanen.
2. Toast tidak masuk ke Notification Center.
3. Toast tidak menambah jumlah notifikasi belum dibaca.
4. Toast hilang otomatis setelah durasi yang sesuai.
5. Tampilkan alasan yang spesifik, bukan pesan generik.
6. Jangan menampilkan modal konfirmasi untuk penolakan validasi sederhana.
7. Jika ada beberapa syarat yang gagal, tampilkan alasan utama secara jelas atau beberapa alasan dalam format yang mudah dipahami.

Contoh:

- "Akun Anda sedang diblokir. Anda belum dapat mengajukan peminjaman."
- "Anda masih memiliki peminjaman aktif. Selesaikan pengembalian terlebih dahulu."
- "Anda masih memiliki antrean buku lain."
- "Seluruh eksemplar sedang tidak tersedia. Silakan bergabung ke antrean."

**Percobaan pengajuan yang ditolak tidak perlu menghasilkan notifikasi tersimpan.** Pencatatan teknis hanya dilakukan jika memang diperlukan untuk keamanan atau diagnosis.

# BAGIAN 3 — ALUR PENGAJUAN PEMINJAMAN

BILIK memiliki konsep pengajuan peminjaman buku fisik dengan batas waktu pengambilan selama 24 jam.

Pengajuan bukan berarti buku sudah resmi dipinjam. Peminjaman baru dianggap sah setelah Admin melakukan konfirmasi penyerahan buku secara fisik.

## 3.1. Validasi persyaratan pengajuan

Ketika Warga mengajukan peminjaman, sistem harus melakukan pemeriksaan terhadap seluruh persyaratan berikut:

| Persyaratan | Ketentuan |
|---|---|
| Status akun | Tidak sedang diblokir |
| Antrean | Tidak memiliki antrean buku lain yang aktif |
| Pengajuan | Tidak memiliki pengajuan peminjaman lain yang aktif |
| Peminjaman | Tidak memiliki peminjaman aktif yang bertentangan dengan aturan |
| Ketersediaan | Terdapat eksemplar yang dapat dipinjam |

Semua syarat harus terpenuhi.

Jika salah satu persyaratan gagal, pengajuan tidak boleh dibuat dan sistem memberikan Temporary Feedback dengan alasan yang spesifik.

## 3.2. Pengajuan berhasil

Ketika seluruh validasi berhasil:

1. Sistem menentukan satu eksemplar fisik yang tersedia.
2. Sistem mengalokasikan eksemplar tersebut kepada Warga.
3. Sistem mencatat waktu pengajuan.
4. Sistem menetapkan batas waktu pengambilan selama 24 jam.
5. Status pengajuan diperbarui sesuai konvensi yang sudah digunakan dalam proyek.
6. Ketersediaan eksemplar diperbarui sehingga tidak dapat dialokasikan kepada Warga lain.
7. Warga menerima notifikasi bahwa pengajuan berhasil.

**Penting:** alokasi eksemplar harus atomic. Dua Warga tidak boleh memperoleh alokasi untuk eksemplar fisik yang sama akibat pengajuan bersamaan.

## 3.3. Sistem pengingat 24 jam

Sistem harus menyediakan tiga notifikasi pada siklus pengambilan:

| Waktu | Notifikasi |
|---|---|
| T+00 | Pengajuan berhasil dibuat, batas pengambilan 24 jam dimulai |
| T+12 | Pengingat bahwa tersisa 12 jam |
| T+23 | Pengingat terakhir bahwa tersisa 1 jam |
| T+24 | Pengajuan kedaluwarsa jika buku belum diambil |

Contoh konten:

**T+00**

"Pengajuan peminjaman Anda berhasil dibuat. Silakan mengambil buku di meja perpustakaan dalam waktu 24 jam."

**T+12**

"Pengingat: pengajuan peminjaman Anda belum diselesaikan. Sisa waktu pengambilan 12 jam."

**T+23**

"Pengingat terakhir: batas waktu pengambilan buku akan berakhir dalam 1 jam."

**T+24**

"Pengajuan peminjaman telah kedaluwarsa karena buku tidak diambil dalam batas waktu yang ditentukan."

Ketentuan:
- Penghitungan harus menggunakan waktu server.
- Proses tetap berjalan meskipun Warga tidak sedang login.
- Scheduler harus mencegah notifikasi atau perubahan status ganda.
- Jika pengajuan diselesaikan atau dibatalkan sebelum batas waktu, pengingat berikutnya harus dihentikan.

## 3.4. Pembatalan pengajuan

Warga diperbolehkan membatalkan pengajuan sebelum proses checkout selesai.

Ketika dibatalkan:
- Pengajuan dicatat sebagai batal.
- Eksemplar dilepaskan.
- Sistem memeriksa antrean berikutnya.
- Jika ada anggota antrean yang memenuhi syarat, sistem memproses alokasinya.
- Riwayat pembatalan dipertahankan.
- Warga mendapatkan feedback bahwa pembatalan berhasil.

Pengajuan yang sudah menjadi peminjaman aktif tidak dapat dibatalkan melalui mekanisme ini.

## 3.5. Konfirmasi peminjaman di meja sirkulasi

Ketika Warga datang:

1. Admin membuka Meja Sirkulasi.
2. Admin memindai kartu identitas atau barcode kartu anggota.
3. Sistem menemukan pengajuan aktif milik Warga.
4. Data pengajuan dan identitas Warga dimuat otomatis.
5. Admin memindai barcode eksemplar fisik.
6. Sistem mencocokkan barcode dengan eksemplar yang dialokasikan.
7. Sistem memvalidasi status pengajuan dan batas waktu.
8. Admin melakukan konfirmasi penyerahan buku.
9. Sistem mencatat transaksi peminjaman resmi.

Hasil:
- Pengajuan tercatat selesai.
- Transaksi peminjaman aktif dibuat.
- Eksemplar berstatus sedang dipinjam.
- Tanggal peminjaman dan jatuh tempo tercatat.
- Warga menerima notifikasi bahwa peminjaman berhasil.

Tidak perlu ada proses persetujuan administratif sebelum Warga datang. Validasi awal sudah dilakukan otomatis oleh sistem.

Pemindaian dan konfirmasi fisik menjadi tahap akhir yang membuktikan bahwa buku benar-benar telah diserahkan.

# BAGIAN 4 — SISTEM ANTREAN BUKU

Antrean digunakan ketika seluruh eksemplar dari suatu judul buku tidak tersedia.

**Jangan membuat Reservasi sebagai modul atau proses terpisah apabila fungsinya hanya menduplikasi mekanisme antrean.**

## 4.1. Bergabung ke antrean

- Warga memilih buku yang tidak tersedia.
- Sistem memvalidasi persyaratan antrean.
- Jika memenuhi syarat, Warga dapat mendaftar antrean.
- Sistem mencatat urutan antrean berdasarkan waktu pendaftaran.
- Warga menerima konfirmasi berhasil masuk antrean.

Gunakan prinsip FIFO (First In, First Out).

## 4.2. Validasi ulang antrean

Ketika eksemplar menjadi tersedia dan anggota antrean mendapatkan giliran, sistem melakukan validasi ulang terhadap persyaratan akun dan transaksi.

Jika semua syarat terpenuhi:
- Sistem mengalokasikan eksemplar.
- Anggota mendapat kesempatan pengambilan 24 jam.
- Notifikasi ketersediaan dikirim.
- Siklus pengingat T+12 dan T+23 dimulai.

Jika salah satu syarat tidak terpenuhi:
- Antrean anggota tersebut langsung dibatalkan.
- Alasan dicatat.
- Warga mendapatkan notifikasi pembatalan antrean.
- Sistem memproses anggota berikutnya.

Antrean yang dibatalkan tidak dipertahankan untuk kesempatan berikutnya.

## 4.3. Pembatalan antrean ketika akun diblokir

**Ini merupakan aturan bisnis penting dan wajib diimplementasikan secara event-driven.**

Ketika status akun berubah menjadi diblokir:

- Sistem langsung mendeteksi perubahan status.
- Sistem mencari seluruh antrean aktif milik Warga tersebut.
- Antrean yang terdampak langsung dibatalkan.
- Tidak perlu menunggu sampai anggota tersebut mendapatkan giliran.
- Alasan pembatalan dicatat.
- Warga menerima notifikasi tersimpan.
- Posisi anggota antrean lainnya diperbarui.

Gunakan mekanisme transaksi database yang menjamin konsistensi antara perubahan status akun dan pembatalan antrean.

## 4.4. Kedaluwarsa kesempatan pengambilan

Jika anggota antrean yang sudah mendapatkan alokasi tidak mengambil buku selama 24 jam:

- Kesempatan pengambilan kedaluwarsa.
- Eksemplar dilepaskan.
- Sistem langsung memproses anggota berikutnya.
- Anggota berikutnya divalidasi ulang.
- Jika memenuhi syarat, diberikan kesempatan pengambilan selama 24 jam.

Siklus ini terus berlangsung sampai antrean habis atau eksemplar berhasil dipinjam.

## 4.5. Pembatalan antrean secara mandiri

Warga diperbolehkan membatalkan antrean yang masih menunggu apabila fitur tersebut tersedia dalam rancangan operasional.

Ketika dibatalkan:
- Posisi antrean dilepaskan.
- Urutan anggota berikutnya diperbarui.
- Riwayat antrean tetap tersimpan.
- Sistem memberikan feedback langsung.

# BAGIAN 5 — NOTIFICATION CENTER WARGA

Notifikasi Warga harus bersifat personal dan berkaitan langsung dengan akun serta transaksi yang bersangkutan.

## 5.1. Verifikasi email

Notifikasi:
- Kode OTP verifikasi email.
- Email berhasil diverifikasi.
- Pemberitahuan keamanan ketika alamat email berubah, jika sesuai kebijakan.

OTP merupakan notifikasi transaksi verifikasi melalui email, bukan notifikasi aktivitas perpustakaan.

## 5.2. Pengajuan dan antrean

Notifikasi yang dipertahankan:
- Pengajuan berhasil dibuat.
- Pengingat T+12.
- Pengingat T+23.
- Pengajuan kedaluwarsa.
- Pengajuan berhasil dibatalkan jika perlu dicatat sebagai konfirmasi transaksi.
- Berhasil masuk antrean.
- Perubahan posisi antrean yang relevan.
- Buku mendapatkan giliran dan tersedia untuk diambil.
- Pengingat pengambilan T+12 dan T+23.
- Kesempatan pengambilan kedaluwarsa.
- Antrean dibatalkan oleh sistem karena Warga tidak memenuhi persyaratan.

Jangan membuat notifikasi tersimpan untuk percobaan pengajuan yang ditolak oleh validasi sistem.

## 5.3. Peminjaman dan pengembalian

Notifikasi:
- Peminjaman berhasil dikonfirmasi.
- Tanggal jatuh tempo.
- Pengingat pengembalian H-3.
- Pengingat pengembalian H-1.
- Pengingat pada hari jatuh tempo.
- Buku belum dikembalikan dan sudah terlambat.
- Pengembalian berhasil dicatat.
- Perpanjangan disetujui atau ditolak, apabila fitur persetujuan perpanjangan digunakan.

Jadwal pengingat harus dapat disesuaikan dengan konfigurasi perpustakaan.

## 5.4. Denda dan pelanggaran

Notifikasi:
- Denda diterbitkan.
- Penambahan denda harian.
- Denda bertambah dengan nominal tertentu dan total akumulasi terbaru.
- Pengingat kewajiban pengembalian buku.
- Denda berhasil diselesaikan setelah Admin mengonfirmasi pelunasan.
- Pemberitahuan pelanggaran.
- Akun diblokir.
- Masa pemblokiran hampir berakhir jika kebijakan mendukung pemberitahuan tersebut.
- Akun berhasil dibuka kembali.
- Hasil pengajuan keberatan, apabila fitur tersedia.

## 5.5. Aktivitas literasi

Apabila fitur literasi sudah tersedia dan memiliki proses yang membutuhkan pemberitahuan, pertahankan notifikasi:
- Ulasan berhasil dikirim.
- Ulasan diterbitkan.
- Ulasan ditolak.
- Pencapaian literasi diperoleh.

Jangan membuat notifikasi untuk aktivitas navigasi biasa atau sekadar membuka detail buku.

# BAGIAN 6 — EMAIL DAN PREFERENSI NOTIFIKASI WARGA

Akun Warga dibuat oleh Admin.

Alamat email tidak diisi oleh Admin dan dalam kondisi awal harus kosong.

## 6.1. Alur verifikasi email

1. Admin membuat akun Warga.
2. Warga masuk ke pengaturan profil.
3. Warga mengisi alamat email sendiri.
4. Sistem mengirim OTP ke alamat tersebut.
5. Warga memasukkan OTP.
6. Sistem memverifikasi alamat email.
7. Sistem mengirim email konfirmasi keberhasilan verifikasi.
8. Warga dapat mengaktifkan atau menonaktifkan notifikasi email.

## 6.2. Aturan pengiriman

- Email harus terverifikasi sebelum digunakan untuk notifikasi umum.
- OTP tetap dikirim meskipun preferensi notifikasi email dalam keadaan nonaktif.
- Setelah verifikasi, Warga bebas menentukan apakah ingin menerima notifikasi melalui email.
- Jika email dinonaktifkan, notifikasi in-app tetap berjalan.
- Penggantian alamat email mengharuskan verifikasi ulang.
- Preferensi email harus disimpan secara terpisah dari status verifikasi email.

Jangan mewajibkan setiap Warga memiliki email.

# BAGIAN 7 — SISTEM DENDA HARIAN

BILIK menggunakan sistem penambahan denda otomatis berdasarkan keterlambatan pengembalian.

## 7.1. Kebijakan denda

Ketentuan yang telah disepakati:

- Tarif denda harian mengikuti konfigurasi aturan perpustakaan.
- Rp500 per hari merupakan contoh tarif, bukan nilai yang boleh di-hardcode tanpa memeriksa konfigurasi.
- Tidak ada batas maksimum akumulasi denda.
- Hari libur dan akhir pekan tetap dihitung.
- Penghitungan dilakukan setiap pukul 00.00 WIB.
- Pembayaran harus dilakukan sekaligus lunas.
- Pelunasan harus dikonfirmasi Admin.
- Penambahan dan penyelesaian denda dicatat dalam riwayat transaksi dan Audit Log.

## 7.2. Penambahan denda

Pada setiap pukul 00.00 WIB:

1. Sistem memeriksa peminjaman aktif yang telah melewati jatuh tempo.
2. Sistem menentukan transaksi yang masih memenuhi syarat pengenaan denda.
3. Sistem menambahkan tarif harian.
4. Sistem membuat catatan penambahan denda.
5. Sistem memperbarui total denda.
6. Warga menerima notifikasi.

Contoh:
- Denda harian: Rp500.
- Denda sebelumnya: Rp1.000.
- Penambahan hari ini: Rp500.
- Total denda: Rp1.500.

Contoh tersebut hanya ilustrasi.

Gunakan waktu server dengan zona waktu `Asia/Jakarta`.

Pastikan satu transaksi tidak mendapatkan penambahan denda ganda pada tanggal yang sama, termasuk ketika scheduler mengalami retry.

Penambahan denda berhenti ketika pengembalian buku berhasil dikonfirmasi.

## 7.3. Notifikasi denda harian

Contoh:

"Denda keterlambatan buku Tentang Kamu bertambah Rp500. Total denda saat ini Rp1.500. Segera kembalikan buku ke perpustakaan."

Notifikasi harus menunjukkan:
- Judul buku.
- Barcode atau referensi eksemplar jika relevan.
- Penambahan denda.
- Total akumulasi.
- Waktu penambahan.

Jangan mengirim notifikasi pengingat generik secara terpisah jika informasi yang sama sudah tercakup dalam pemberitahuan penambahan denda.

## 7.4. Pelunasan denda

Warga harus menyelesaikan seluruh saldo denda sekaligus.

Alur:
1. Warga membayar sesuai total tagihan.
2. Admin melakukan pemeriksaan dan konfirmasi.
3. Sistem mencatat jumlah pembayaran.
4. Sistem memastikan saldo menjadi nol.
5. Status denda diperbarui.
6. Warga menerima notifikasi pelunasan.
7. Transaksi dicatat dalam Transaction History.
8. Aktivitas konfirmasi dicatat dalam Audit Log.

Pembayaran sebagian tidak diperbolehkan.

Jangan menganggap tagihan lunas sebelum Admin menyelesaikan verifikasi.

Jika terdapat penyesuaian atau pembebasan denda yang diizinkan oleh kebijakan, tindakan tersebut harus tercatat beserta alasan dan identitas Admin.

# BAGIAN 8 — PENGEMBALIAN DAN KONDISI EKSEMPLAR

Sistem kondisi buku dibuat sesederhana mungkin.

BILIK hanya menggunakan tiga kategori kondisi fisik:

1. Normal/Baik.
2. Rusak.
3. Hilang.

Jangan membuat tingkatan Rusak Ringan, Rusak Sedang, Rusak Berat, atau klasifikasi kerusakan tambahan.

Admin memiliki kewenangan penuh untuk menentukan kondisi fisik berdasarkan pemeriksaan.

## 8.1. Perilaku kondisi buku

| Kondisi | Perilaku |
|---|---|
| Normal/Baik | Dapat dipinjam apabila tersedia |
| Rusak | Tidak dapat dipinjam |
| Hilang | Tidak dapat dipinjam |

Sistem tidak perlu menganalisis tingkat kerusakan. Sistem hanya perlu mengetahui kondisi yang dicatat Admin dan menentukan apakah eksemplar dapat dipinjam.

## 8.2. Alur pengembalian

1. Admin membuka Meja Sirkulasi.
2. Admin memindai kartu anggota.
3. Sistem menampilkan transaksi peminjaman aktif.
4. Admin memindai barcode eksemplar.
5. Sistem mencocokkan data transaksi.
6. Admin memeriksa fisik buku.
7. Admin menentukan kondisi Normal/Baik atau Rusak untuk buku yang benar-benar dikembalikan.
8. Admin mengonfirmasi pengembalian.
9. Sistem mencatat waktu pengembalian aktual.
10. Sistem menghentikan penambahan denda.
11. Sistem memperbarui kondisi dan status ketersediaan.
12. Warga menerima notifikasi pengembalian berhasil.

Buku yang dilaporkan hilang tidak boleh diperlakukan sebagai pengembalian fisik biasa.

## 8.3. Buku hilang dan ditemukan kembali

Penanganannya sederhana:

- Admin mengubah kondisi eksemplar menjadi Hilang ketika kehilangan telah dikonfirmasi.
- Eksemplar tidak ditawarkan sebagai tersedia.
- Perubahan tercatat di Audit Log.
- Ketika buku ditemukan kembali, Admin mengubah kondisinya menjadi Normal/Baik jika sudah layak digunakan.
- Perubahan kondisi kembali dicatat di Audit Log.

Tidak perlu membuat workflow kehilangan yang rumit apabila kebutuhan perpustakaan cukup dengan pencatatan kondisi dan perubahan status oleh Admin.

Ketentuan administratif mengenai batas waktu pelaporan kehilangan dan konsekuensinya mengikuti kebijakan perpustakaan yang diumumkan melalui FAQ.

## 8.4. Kondisi dan ketersediaan

Jangan mencampurkan kondisi fisik dan status sirkulasi.

Contohnya:
- Buku Normal/Baik dapat sedang dipinjam.
- Buku Normal/Baik dapat sudah dialokasikan kepada Warga.
- Buku Rusak tidak boleh ditawarkan sebagai tersedia.
- Buku Hilang tidak boleh ditawarkan sebagai tersedia.

Hanya eksemplar dalam kondisi dan status sirkulasi yang memungkinkan peminjaman yang boleh ditampilkan sebagai tersedia di katalog.

Jangan membuat struktur kondisi yang lebih kompleks daripada kebutuhan yang ditentukan. Audit model data yang sudah ada sebelum memutuskan apakah kondisi dan status sirkulasi memerlukan pemisahan kolom atau cukup menggunakan struktur yang sudah tersedia.

## 8.5. Perubahan kondisi buku

Perubahan kondisi buku dilakukan oleh Admin melalui pengelolaan eksemplar.

Tidak perlu notifikasi Admin setiap kali status berubah.

Perubahan harus masuk ke Audit Log dengan informasi:
- Identitas Admin.
- Waktu perubahan.
- Barcode eksemplar.
- Kondisi sebelumnya.
- Kondisi baru.
- Alasan perubahan jika relevan.
- Hasil tindakan.

# BAGIAN 9 — DEEP LINKING NOTIFIKASI ADMIN

Notifikasi Admin harus mengarahkan pengguna langsung ke halaman operasional yang relevan.

Contoh:

Notifikasi:
"Muhammad Udin mengajukan peminjaman buku Tentang Kamu."

Ketika diklik:
1. Buka halaman Meja Sirkulasi.
2. Identitas Muhammad Udin dimuat otomatis.
3. Pengajuan peminjaman terkait dimuat sebagai konteks transaksi.
4. Admin dapat melanjutkan proses checkout.
5. Pemindaian kartu anggota dan barcode eksemplar tetap wajib.
6. Klik notifikasi tidak otomatis menyelesaikan peminjaman.

Ketentuan:
- Gunakan referensi record yang valid.
- Periksa permission pengguna sebelum membuka data.
- Jangan mengandalkan ID yang dikirim dari frontend tanpa validasi server.
- Notifikasi yang sudah kedaluwarsa tetap dapat dibuka sebagai riwayat, tetapi jangan memunculkan transaksi yang tidak lagi valid sebagai tindakan aktif.

# BAGIAN 10 — ACTIVITY LOG, AUDIT LOG, DAN SYSTEM LOG

Jangan mencampurkan seluruh rekaman aktivitas ke Notification Center.

Gunakan tiga kategori konseptual.

## 10.1. Transaction History

Merekam transaksi bisnis perpustakaan:
- Pengajuan peminjaman.
- Checkout.
- Pengembalian.
- Antrean.
- Pembatalan.
- Penambahan denda.
- Penyelesaian denda.

## 10.2. Audit Log

Merekam tindakan pengguna terhadap data dan konfigurasi:
- Perubahan kondisi eksemplar.
- Penambahan dan penghapusan koleksi.
- Perubahan informasi anggota.
- Perubahan role dan permission.
- Pemblokiran dan pemulihan akun.
- Perubahan kebijakan perpustakaan.
- Penyesuaian denda.
- Perubahan konfigurasi.
- Tindakan administratif lainnya.

## 10.3. System & Security Logs

Merekam aktivitas teknis:
- Login berhasil dan gagal.
- Perubahan permission sensitif.
- Kegagalan autentikasi.
- Database errors.
- API errors.
- Background jobs.
- Scheduler failures.
- Aktivitas teknis Super Admin.

Ketiga kategori tersebut boleh memiliki infrastruktur penyimpanan yang saling terhubung jika sesuai arsitektur proyek, tetapi jangan membuat pencatatan ganda tanpa alasan.

## 10.4. Struktur informasi log

Setiap rekaman harus memiliki informasi yang cukup untuk menjawab:

- When: Kapan kejadian berlangsung?
- Where: Di bagian atau layanan mana?
- Who: Siapa pelakunya?
- What: Apa yang dilakukan?

Data yang disarankan:
- Waktu kejadian.
- Identitas aktor.
- Role aktor saat kejadian.
- Jenis tindakan.
- Jenis dan identitas entitas.
- Nilai sebelum dan sesudah, jika ada.
- Alasan tindakan jika relevan.
- Hasil tindakan.
- Referensi transaksi atau correlation ID jika tersedia.

Ketentuan keamanan:
- Log normal tidak boleh dihapus atau dimodifikasi secara bebas oleh Admin.
- Terapkan pembatasan akses berdasarkan role.
- Lindungi integritas rekaman.
- Jangan mencatat password, OTP, token autentikasi, API secret, atau informasi sensitif yang tidak diperlukan.
- Jangan menyimpan data pribadi berlebihan.
- Catat aktivitas penting meskipun tindakan gagal apabila diperlukan untuk keamanan dan audit.

## 10.5. Acuan standar

Gunakan standar dan panduan yang relevan sebagai referensi desain:

- Peraturan Perpusnas Nomor 4 Tahun 2024 untuk penyelenggaraan dan pelayanan perpustakaan sekolah/madrasah.
- ISO 15489-1 untuk Records Management.
- ISO/IEC 27002 untuk kontrol keamanan informasi dan logging.
- NIST SP 800-92 untuk Log Management.
- OWASP Logging Cheat Sheet untuk praktik pencatatan aplikasi.

Untuk laporan statistik perpustakaan, pertimbangkan:
- ISO 2789.
- ISO 11620.

Standar tersebut merupakan acuan perancangan yang relevan, bukan instruksi untuk mengklaim sertifikasi atau kepatuhan formal.

## 10.6. Retensi log

Jangan menentukan masa penyimpanan secara sembarangan.

Periksa kebutuhan institusi dan kebijakan pengelolaan arsip yang relevan, termasuk Jadwal Retensi Arsip apabila berlaku.

Jangan menetapkan semua log harus disimpan dalam jangka waktu yang sama.

**Pekerjaan backup dan restore tidak termasuk ruang lingkup implementasi tahap ini.** Pembahasannya akan dilakukan secara terpisah.

# BAGIAN 11 — MODUL LAPORAN BILIK

Halaman Laporan harus memiliki pengelompokan yang jelas.

Berdasarkan kebutuhan perpustakaan, susun kategori berikut.

## 11.1. Laporan Sirkulasi

Mencakup:
- Total transaksi peminjaman berdasarkan periode.
- Total transaksi pengembalian berdasarkan periode.
- Buku paling sering dipinjam (Top Books).
- Kategori atau genre terfavorit.
- Daftar peminjaman terlambat.
- Identitas Warga yang terlambat.
- Durasi keterlambatan.
- Riwayat pengajuan yang kedaluwarsa.
- Statistik antrean dan pengajuan peminjaman.

## 11.2. Laporan Inventaris & Kondisi Koleksi

Mencakup:

**Status Ketersediaan Eksemplar**
- Total eksemplar fisik.
- Jumlah tersedia.
- Jumlah sedang dipinjam.
- Jumlah dialokasikan untuk pengambilan.
- Jumlah rusak.
- Jumlah hilang.

**Kondisi Koleksi**
- Daftar eksemplar rusak.
- Daftar eksemplar hilang.
- Riwayat perubahan kondisi.
- Waktu perubahan kondisi.
- Admin yang melakukan perubahan.
- Peminjam terakhir jika relevan.

Data peminjam terakhir merupakan referensi riwayat transaksi, bukan bukti otomatis bahwa peminjam tersebut bertanggung jawab atas kerusakan atau kehilangan.

**Pengadaan Buku Baru**
- Daftar buku yang ditambahkan dalam periode tertentu.
- Tanggal penambahan.
- Jumlah eksemplar.
- Sumber pengadaan, misalnya pembelian atau sumbangan/hibah jika data tersebut tersedia.

**Dead Stock**
- Buku yang tidak pernah dipinjam dalam periode evaluasi.
- Filter enam bulan.
- Filter dua belas bulan.
- Periode khusus yang dapat diatur.

Gunakan sebagai bahan evaluasi koleksi, bukan penetapan otomatis bahwa buku harus dihapus.

**Stock Opname**
- Hasil pemeriksaan fisik.
- Selisih antara catatan dan kondisi aktual.
- Eksemplar yang ditemukan.
- Eksemplar yang tidak ditemukan.
- Hasil penyesuaian data.

## 11.3. Laporan Keanggotaan

Mencakup:
- Total anggota.
- Jumlah anggota berdasarkan kategori.
- Anggota aktif.
- Statistik peminjaman per anggota.
- Riwayat keterlambatan.
- Aktivitas penggunaan layanan.

## 11.4. Laporan Denda & Pembayaran

Mencakup:
- Total denda yang diterbitkan.
- Total penambahan denda dalam periode tertentu.
- Total pembayaran yang telah dikonfirmasi.
- Total saldo denda yang belum lunas.
- Riwayat pelunasan.
- Riwayat penyesuaian denda.
- Daftar Warga dengan denda yang belum diselesaikan.

Pastikan data penambahan dan pembayaran berasal dari rekaman transaksi, bukan sekadar menjumlahkan nilai saldo terkini.

## 11.5. Laporan Layanan & Literasi

Jika fitur dan sumber datanya tersedia:
- Data kunjungan perpustakaan.
- Statistik kunjungan onsite dan online.
- Aktivitas membaca.
- Ulasan dan penilaian buku.
- Pencapaian program literasi.
- Survei kepuasan pemustaka.

Jangan mengarang statistik untuk fitur yang belum memiliki sumber data.

## 11.6. Filter dan keluaran laporan

Laporan sebaiknya mendukung:
- Filter tanggal atau periode.
- Filter kategori.
- Filter status.
- Filter berdasarkan anggota.
- Filter berdasarkan buku atau eksemplar jika relevan.
- Ringkasan statistik.
- Detail tabel.
- Ekspor PDF.
- Ekspor Excel.

Sediakan kemampuan menyusun laporan tahunan perpustakaan untuk kebutuhan evaluasi dan pelaporan kepada pimpinan sekolah.

Gunakan definisi indikator yang konsisten dengan sumber data dan acuan statistik perpustakaan yang relevan.

# BAGIAN 12 — STANDAR PENAMAAN DAN CODING CONVENTION

Ini merupakan instruksi wajib.

Seluruh penamaan status, enum, kode, identifier, kategori, dan struktur teknis harus mengikuti konvensi yang sudah digunakan dalam repository BILIK.

Sebelum mengubah atau menambahkan:
- Periksa enum yang tersedia.
- Periksa konstanta.
- Periksa migration.
- Periksa dokumentasi aturan bisnis.
- Periksa service dan repository.
- Periksa tipe data dan validasi.
- Periksa format kode transaksi.

Jangan membuat nama kode baru hanya berdasarkan contoh di dalam prompt ini.

Istilah seperti:
- Pengajuan kedaluwarsa.
- Pengajuan dibatalkan.
- Antrean menunggu.
- Antrean dibatalkan.
- Peminjaman aktif.
- Pengembalian selesai.

Merupakan deskripsi perilaku bisnis. Bukan instruksi untuk menggunakan enum atau nama database tertentu.

Jika contoh kode teknis pernah disebut dalam diskusi, anggap sebagai ilustrasi saja.

Jangan memaksakan bahasa Inggris apabila proyek menggunakan penamaan bahasa Indonesia atau konvensi lain yang telah ditetapkan.

Jangan melakukan migrasi atau penggantian nama status yang sudah berlaku tanpa memeriksa dampaknya terhadap data dan fitur yang ada.

# BAGIAN 13 — REPOSITORY AUDIT SEBELUM IMPLEMENTASI

Lakukan audit terhadap:

1. Struktur database dan relasi.
2. Model buku dan eksemplar.
3. Model pengajuan peminjaman.
4. Model antrean.
5. Model transaksi peminjaman.
6. Model pengembalian.
7. Model denda dan pembayaran.
8. Sistem notifikasi yang sudah ada.
9. Sistem email dan OTP.
10. Role dan permission.
11. Activity Log dan Audit Log.
12. Halaman Meja Sirkulasi.
13. Halaman Laporan.
14. Scheduler atau background job yang sudah digunakan.
15. Dokumentasi aturan bisnis.

Identifikasi:
- Fitur yang sudah berjalan.
- Fitur yang masih mockup.
- Aturan yang sudah diterapkan.
- Aturan yang belum diterapkan.
- Duplikasi fungsi.
- Potensi konflik data.
- Perubahan yang diperlukan.

Jangan membuat ulang modul hanya karena terdapat istilah yang berbeda. Reuse implementasi yang sudah sesuai.

# BAGIAN 14 — ACCEPTANCE CRITERIA

## Notification System
- [ ] Notification Center Warga dan Admin terpisah berdasarkan konteks.
- [ ] Super Admin memiliki konteks notifikasi sistem.
- [ ] Tombol Lebih Banyak mengarah ke halaman yang tepat.
- [ ] Jumlah unread tidak tercampur.
- [ ] Klik notifikasi mengarah ke halaman spesifik.
- [ ] Deep linking memuat referensi data yang benar.

## Temporary Feedback
- [ ] Penolakan validasi menggunakan toast/snackbar.
- [ ] Toast tidak disimpan sebagai notifikasi permanen.
- [ ] Toast tidak menambah unread counter.
- [ ] Alasan penolakan ditampilkan dengan spesifik.

## Borrowing & Queue
- [ ] Validasi syarat pengajuan dijalankan.
- [ ] Eksemplar dialokasikan secara atomic.
- [ ] Countdown pengambilan 24 jam berjalan berdasarkan server time.
- [ ] Pengingat T+12 dan T+23 dikirim.
- [ ] Pengajuan yang kedaluwarsa diproses dengan benar.
- [ ] Pembatalan pengajuan diperbolehkan sebelum checkout.
- [ ] Antrean mengikuti FIFO.
- [ ] Perubahan akun menjadi diblokir langsung membatalkan antrean terkait.
- [ ] Validasi ulang dilakukan ketika anggota antrean mendapat giliran.
- [ ] Kesempatan pengambilan kedaluwarsa diteruskan kepada anggota berikutnya.

## Circulation & Return
- [ ] Checkout memerlukan pemindaian kartu anggota.
- [ ] Checkout memerlukan pemindaian barcode eksemplar.
- [ ] Peminjaman baru aktif setelah konfirmasi fisik.
- [ ] Pengembalian mencatat kondisi buku.
- [ ] Kondisi buku hanya terdiri dari Normal/Baik, Rusak, dan Hilang.
- [ ] Buku Rusak dan Hilang tidak dapat dipinjam.
- [ ] Buku yang ditemukan kembali dapat diperbarui kondisinya oleh Admin.
- [ ] Perubahan kondisi tercatat dalam Audit Log.

## Fine Management
- [ ] Denda bertambah setiap pukul 00.00 WIB.
- [ ] Akhir pekan dan hari libur tetap dihitung.
- [ ] Tidak ada batas maksimum akumulasi denda.
- [ ] Penambahan denda tidak terjadi ganda.
- [ ] Warga menerima informasi penambahan nominal denda.
- [ ] Penambahan denda berhenti ketika pengembalian dikonfirmasi.
- [ ] Pembayaran harus lunas sekaligus.
- [ ] Admin melakukan konfirmasi pelunasan.
- [ ] Warga menerima konfirmasi denda selesai.
- [ ] Semua perubahan tercatat dalam Transaction History dan Audit Log.

## Logs & Reporting
- [ ] Transaction History tersedia.
- [ ] Audit Log tersedia.
- [ ] System & Security Logs tersedia sesuai kebutuhan.
- [ ] Aktivitas administratif rutin tidak menjadi notifikasi.
- [ ] Log mempunyai metadata yang memadai.
- [ ] Akses log dibatasi berdasarkan permission.
- [ ] Laporan memiliki kategori yang jelas.
- [ ] Statistik berasal dari data aktual.
- [ ] Laporan mendukung filter periode.
- [ ] Ekspor laporan tersedia sesuai kebutuhan.

# INSTRUKSI AKHIR

Lakukan pekerjaan berdasarkan kondisi aktual repository BILIK.

Jangan langsung membangun ulang seluruh modul. Pertahankan komponen, struktur, serta fitur yang telah berjalan dengan benar.

Prioritaskan:
1. Pemisahan Notification Center Warga, Admin, dan Super Admin.
2. Pemisahan notifikasi permanen, Temporary Feedback, dan Log.
3. Konsistensi alur pengajuan peminjaman dan antrean.
4. Validasi antrean yang langsung bereaksi terhadap pemblokiran.
5. Sistem pengingat dan denda harian.
6. Pemeriksaan kondisi eksemplar ketika pengembalian.
7. Konsistensi Transaction History dan Audit Log.
8. Modul Laporan berdasarkan kategori yang ditetapkan.

Jangan mengimplementasikan fitur backup dan restore dalam pekerjaan ini karena akan dibahas secara terpisah.

Jangan membuat fitur tambahan yang tidak diminta.

Jangan mengasumsikan data, route, model, atau dependency sudah tersedia tanpa memeriksanya.

Setelah implementasi, sampaikan:
- Ringkasan hasil audit.
- Aturan bisnis yang sudah diterapkan.
- Daftar file yang dibuat dan diubah.
- Perubahan database dan migration, jika ada.
- Komponen yang digunakan kembali.
- Hasil pengujian setiap acceptance criteria.
- Fitur yang belum selesai dan alasannya.

Pastikan tidak ada regresi pada fitur perpustakaan yang sebelumnya sudah berjalan.