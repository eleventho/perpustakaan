# Spesifikasi Alur Pemindaian Kontekstual

**Status:** Spesifikasi perilaku. Belum semua alur pemindaian otomatis tersambung ke halaman dan API masing-masing.

Dokumen ini menjelaskan bagaimana hasil pemindaian kartu warga dan barcode eksemplar diproses sesuai kegiatan yang sedang aktif. Dokumen ini melengkapi kontrak di [README API](./README.md), aturan bisnis di [Aturan Bisnis](../01-arsitektur/aturan-bisnis.md), serta batas otorisasi dan transaksi di [Spesifikasi Backend](../01-arsitektur/spesifikasi-backend.md).

Isi dokumen membedakan:

- **Perilaku yang dituju:** alur yang harus dialami petugas saat menggunakan reader.
- **Perilaku yang sudah tersedia:** bagian yang ditemukan pada implementasi saat dokumen ini ditulis.
- **Validasi final:** pemeriksaan backend yang tetap dijalankan ketika mutasi dikonfirmasi.

Penyebutan endpoint yang sudah ada tidak berarti pemindaian otomatis sudah aktif di semua halaman. Endpoint dan payload tetap tunduk pada kontrak API serta aturan bisnis yang berlaku.

## 1. Tujuan dan Prinsip

Petugas dapat tetap mengetik nilai secara manual pada kolom yang disediakan. Jika nilai datang dari reader, aplikasi menangkap hasilnya dan mengirimkannya untuk diperiksa tanpa mengharuskan petugas mengeklik kolom, menekan tombol verifikasi, atau mengetik Enter secara manual.

Alur dasarnya:

```text
Reader -> Browser BILIK -> endpoint sesuai kegiatan aktif -> pemeriksaan database
      -> respons API -> tampilan hasil dan tindakan yang tersedia
```

Prinsip yang wajib dipertahankan:

1. **Konteks aktif menentukan arti scan.** Reader yang sama dapat dipakai untuk meminjam buku, mengembalikan buku, mencatat bacaan, buku tamu, atau stock opname. Nilai scan saja tidak cukup untuk memilih proses.
2. **Konteks ditentukan oleh halaman, tab, sesi, dan dialog aktif.** Contohnya, barcode pada tab peminjaman diperiksa sebagai calon pinjaman, sedangkan barcode pada dialog bacaan dicari sebagai buku yang dibaca.
3. **Tidak ada pemrosesan lintas halaman secara diam-diam.** Jika tidak ada kegiatan pemindaian yang sedang aktif, scan diabaikan atau UI menampilkan pemberitahuan singkat untuk membuka halaman yang sesuai. Scan di halaman lain tidak otomatis diperlakukan sebagai pengajuan pinjam.
4. **Kolom manual tetap menjadi pilihan cadangan.** Input manual dan input reader memakai pemeriksaan API yang sama. Keduanya tidak boleh menghasilkan aturan bisnis berbeda.
5. **Frontend menangkap input dan menampilkan hasil.** Browser tetap menjadi penghubung perangkat reader ke API. Pencocokan database, izin, kelayakan, status transaksi, dan mutasi dijalankan atau dipastikan ulang oleh backend.
6. **Pemeriksaan scan tidak otomatis mengesahkan semua transaksi.** Peminjaman dan pengembalian baru dicatat setelah tindakan konfirmasi yang memang diwajibkan. Pencatatan buku tamu dan hasil pemindaian opname memiliki perilaku simpan masing-masing sebagaimana dijelaskan di bagian terkait.
7. **Konteks UI bukan bukti otorisasi.** Backend tetap memeriksa sesi, peran, akses sesi aktif, dan kondisi data terkini. Nilai konteks dari browser tidak boleh dipakai untuk melewati izin endpoint.
8. **Setiap hasil harus jelas.** Tampilkan hasil ditemukan, alasan penolakan, langkah berikutnya, atau kondisi koneksi. Jangan menampilkan keberhasilan ketika server belum menjawab.

### 1.1 Jenis sumber pemindaian

Perilaku API tidak bergantung pada jenis reader, tetapi cara browser menerima nilainya bergantung pada perangkat:

- Reader USB yang bertindak seperti keyboard mengirim rangkaian karakter. Integrasi menangkap satu hasil lengkap, misalnya berdasarkan akhiran yang dikirim reader, lalu mengirimkannya otomatis ke API.
- Reader NFC melalui Web NFC mengirim UID kartu atau data NDEF yang dikenali. Akses browser dapat memerlukan izin pengguna, koneksi aman, dan dukungan perangkat.
- Kamera untuk Stock Opname mengirim barcode melalui pemindai kamera yang sudah tersedia pada halaman sesi.
- Kolom manual tetap dapat digunakan jika reader tidak tersedia atau tidak terbaca.

Jika perangkat tidak dapat mengirim nilai lengkap atau tidak mengirim penanda akhir scan, integrasi reader harus menentukan cara menangkap satu hasil dengan aman. Jangan menebak batas scan dengan mengirim setiap karakter ke backend.

## 2. Pemilihan Konteks Pemindaian

Urutan konteks yang digunakan:

1. Dialog atau formulir aktif yang menerima pemindaian memiliki prioritas.
2. Jika tidak ada dialog pemindaian, gunakan tab atau kegiatan aktif pada halaman.
3. Jika sesi yang dibutuhkan belum aktif, sudah selesai, atau aksesnya tidak sah, backend menolak pemrosesan.
4. Jika tidak ada konteks pemindaian yang sesuai, jangan meneruskan scan ke operasi lain.

| Konteks aktif | Kartu warga | Barcode eksemplar |
|---|---|---|
| Sirkulasi, tab Peminjaman | Cari warga, periksa kelayakan, lalu tampilkan identitas atau alasan penolakan | Periksa eksemplar untuk warga yang sudah dipilih |
| Sirkulasi, tab Pengembalian | Tidak digunakan untuk mengidentifikasi pengembalian | Cari pinjaman aktif, peminjam, jatuh tempo, dan denda berjalan |
| Sesi Pekan Literasi aktif, belum ada formulir bacaan | Cocokkan peserta sesi dan buka formulir bacaan yang sesuai | Tidak diproses sebagai pinjaman |
| Dialog Input bacaan warga | Bukan masukan yang diharapkan; jangan mengganti peserta secara diam-diam | Cari katalog dan isi data buku pada formulir |
| Buku Tamu | Cocokkan warga dan catat kunjungan sesuai tanggal serta sesi | Tidak diproses sebagai pinjaman atau bacaan |
| Sesi Stock Opname yang aksesnya dibuka | Tidak digunakan | Cocokkan snapshot sesi dan catat hasil pindai |
| Halaman atau dialog tanpa konteks scan | Tidak diproses | Tidak diproses |

Kartu dan barcode tidak boleh diarahkan hanya berdasarkan bentuk teksnya. Contohnya, barcode `BK-...` pada Sirkulasi dan pada dialog Pekan Literasi memiliki tujuan yang berbeda. Halaman, tab, dan dialog yang aktif menentukan endpoint yang dipanggil.

## 3. Sirkulasi: Peminjaman

Alur petugas yang dituju:

```text
Tap kartu warga -> identitas dan kelayakan muncul
Scan barcode eksemplar -> status dan kecocokan muncul
Konfirmasi Peminjaman -> backend memeriksa ulang dan mencatat transaksi
```

### 3.1 Scan kartu warga

Backend mencocokkan kartu ke satu warga yang terdaftar. Kartu harus sudah mempunyai nilai identitas yang dikenali, seperti UID RFID yang ditautkan ke warga, token NDEF yang masih didukung, atau identitas lain yang memang didukung kontrak sistem.

Kondisi pemeriksaan:

| Kondisi | Hasil yang ditampilkan | Dampak data |
|---|---|---|
| Kartu tidak dikenal atau tidak tertaut | Kartu tidak terdaftar. Petugas dapat memakai pencarian atau input manual. | Tidak memilih warga dan tidak membuat transaksi |
| Akun sudah dihapus atau bukan akun warga yang dapat dilayani | Warga tidak dapat diproses | Tidak membuat transaksi |
| Akun diblokir | Tampilkan bahwa warga sedang diblokir | Jangan lanjutkan scan sebagai peminjaman |
| Ada denda berstatus `belum_lunas` dengan nominal lebih dari Rp0 | Tampilkan bahwa denda harus diselesaikan terlebih dahulu | Jangan lanjutkan scan sebagai peminjaman |
| Masih memiliki pinjaman aktif atau terlambat | Tampilkan bahwa warga masih memiliki pinjaman aktif | Jangan lanjutkan scan sebagai peminjaman |
| Memiliki pengajuan atau antrean aktif yang bukan pengajuan siap diambil untuk buku ini | Tampilkan status pengajuan atau antrean | Jangan membuat pinjaman langsung yang melanggar satu buku aktif per warga |
| Syarat warga terpenuhi | Tampilkan nama, nomor induk, kelas atau jabatan, status pengajuan, dan durasi yang relevan | Belum membuat pinjaman |
| Data berubah setelah pemeriksaan awal | Minta petugas scan ulang atau muat ulang data | Backend menolak mutasi yang sudah tidak sesuai |

Pemeriksaan mengikuti aturan satu buku aktif per warga dan syarat bebas denda serta tidak diblokir pada [Aturan Bisnis](../01-arsitektur/aturan-bisnis.md). Pengajuan `menunggu` masih merupakan antrean, bukan pengajuan siap diambil.

### 3.2 Scan barcode eksemplar

Barcode diperiksa terhadap satu eksemplar fisik, bukan hanya judul buku.

| Kondisi eksemplar | Hasil |
|---|---|
| Barcode tidak terdaftar atau eksemplar sudah dihapus | Tampilkan bahwa barcode tidak ditemukan |
| Status `tersedia`, warga layak, dan tidak ada prioritas FIFO yang harus dilayani lebih dahulu | Tampilkan judul, penulis, lokasi, dan status siap diproses |
| Status `direservasi` untuk pengajuan `siap_diambil` warga yang sedang dilayani | Cocokkan ID pengajuan, pemilik reservasi, dan barcode. Hanya eksemplar yang dialokasikan itu yang dapat diklaim |
| Status `direservasi` untuk warga lain | Tolak peminjaman eksemplar tersebut. Jangan mengubah input warga atau alokasi milik pemilik reservasi |
| Warga memiliki pengajuan siap diambil, tetapi memindai barcode eksemplar lain | Tolak sebagai barcode yang tidak cocok dengan pengajuan |
| Status `dipinjam` | Tolak karena eksemplar sedang dipinjam |
| Status `rusak` atau `hilang` | Tolak karena eksemplar tidak dapat dipinjam |
| Ada sesi Stock Opname berstatus `berlangsung` atau `menunggu_konfirmasi` | Tahan transaksi peminjaman sampai sesi dituntaskan |
| Barcode belum menerima respons backend | Tampilkan status pemeriksaan berlangsung atau gagal koneksi. Jangan menganggap eksemplar tersedia |

Jika warga memiliki pengajuan `siap_diambil`, identitas eksemplar dan durasi permintaan dapat ditampilkan otomatis. Petugas tetap memindai barcode fisik untuk memastikan buku yang diserahkan sama dengan eksemplar yang dialokasikan.

Jika warga hanya memiliki antrean `menunggu`, belum ada eksemplar yang dapat diserahkan. UI menampilkan bahwa warga masih menunggu giliran. Eksemplar yang tersedia harus mengikuti promosi FIFO, bukan melewati antrean.

### 3.3 Durasi dan konfirmasi pinjaman

- Untuk pengajuan siap diambil, isi durasi awal dari `durasi_hari` yang diminta warga.
- Petugas dapat menyetujui durasi tersebut atau mengubahnya dalam batas kebijakan 1 sampai 30 hari.
- Untuk peminjaman langsung tanpa pengajuan, gunakan durasi standar dari kebijakan sistem. Nilai awal/fallback sistem adalah 7 hari.
- Jatuh tempo dihitung dari waktu serah terima dengan durasi yang disetujui, bukan dari waktu scan.
- Tombol konfirmasi hanya aktif jika identitas, kelayakan, barcode, dan aturan alokasi sudah cocok.

Saat konfirmasi, backend memeriksa ulang akun, denda, pinjaman aktif, pengajuan, antrean FIFO, status eksemplar, dan sesi Stock Opname dalam transaksi. Jika berhasil, backend:

1. Mengubah status eksemplar menjadi `dipinjam`.
2. Mengubah pengajuan yang cocok menjadi `selesai`.
3. Membuat pinjaman berstatus `aktif`, termasuk tanggal pinjam dan jatuh tempo.
4. Mencatat petugas, jalur peminjaman, audit, dan notifikasi warga.
5. Mengirim pembaruan realtime dan membatalkan cache katalog yang terkait.

Jika pemeriksaan final gagal, transaksi tidak boleh menyisakan pinjaman atau perubahan status parsial. UI menampilkan alasan dari respons backend dan meminta petugas menyesuaikan atau scan ulang.

## 4. Sirkulasi: Pengembalian

Alur yang dituju:

```text
Scan barcode -> backend menemukan pinjaman aktif dan menghitung ringkasan
Pilih kondisi fisik -> Konfirmasi Pengembalian
Backend memeriksa ulang pinjaman dan menyimpan pengembalian
```

Kartu warga tidak wajib dipindai untuk pengembalian. Barcode eksemplar mengidentifikasi pinjaman aktif dan backend menampilkan nama peminjam sebagai pemeriksaan petugas.

| Kondisi | Hasil |
|---|---|
| Barcode tidak terdaftar | Tampilkan bahwa eksemplar tidak ditemukan |
| Eksemplar tidak memiliki pinjaman `aktif` atau `terlambat` | Tampilkan bahwa eksemplar tidak sedang dipinjam. Jangan membuat catatan pengembalian |
| Pinjaman aktif ditemukan | Tampilkan buku, peminjam, nomor induk, tanggal jatuh tempo, dan ringkasan keterlambatan |
| Belum melewati jatuh tempo | Perkiraan denda Rp0 |
| Sudah melewati jatuh tempo | Hitung Rp500 per buku untuk setiap periode 24 jam sesuai aturan denda |
| Data pinjaman berubah sebelum konfirmasi | Tolak sebagai konflik. Petugas scan ulang untuk memuat status terbaru |
| API atau koneksi gagal | Jangan menampilkan keberhasilan dan jangan menghapus hasil scan yang masih perlu ditinjau |

Petugas memilih kondisi fisik `baik`, `rusak`, atau `hilang`. Kondisi tidak dapat ditentukan dari barcode saja.

Saat konfirmasi, backend mengunci alur sirkulasi dan memeriksa ulang pinjaman aktif. Jika berhasil, backend:

1. Mengubah pinjaman menjadi `selesai` dan menyimpan waktu kembali.
2. Menetapkan atau memperbarui satu catatan denda final jika keterlambatan menghasilkan denda.
3. Menolak ajuan perpanjangan yang masih `menunggu` karena buku sudah dikembalikan.
4. Jika kondisi `baik`, mengembalikan eksemplar ke proses ketersediaan dan mempromosikan antrean FIFO jika memenuhi syarat.
5. Jika kondisi `rusak` atau `hilang`, menyimpan kondisi tersebut dan tidak mempromosikan antrean memakai unit itu.
6. Mencatat audit dan notifikasi, lalu memperbarui data realtime yang terdampak.

Pemindaian pengembalian hanya melakukan pencarian dan pemeriksaan awal. Pencatatan pengembalian, perubahan stok, dan penetapan denda terjadi pada konfirmasi final.

## 5. Pekan Literasi

Konteks Pekan Literasi hanya aktif pada sesi yang sedang dibuka dan memiliki akses sesi yang sudah diverifikasi. Sesi harus berstatus `aktif`; akses PIN/cookie sesi harus tetap berlaku.

### 5.1 Scan kartu peserta

1. Kartu dibaca dan identitas peserta dicocokkan dengan roster sesi yang sedang aktif.
2. Jika cocok, UI membuka dialog **Input bacaan warga** dengan nama dan nomor induk peserta.
3. Jika catatan peserta sudah berstatus hadir, dialog dibuka sebagai perubahan catatan. Jika belum hadir, dialog dibuka untuk input baru.
4. Jika kartu tidak terdaftar, warga tidak termasuk roster sesi, sesi sudah selesai, atau akses sesi tidak berlaku, dialog tidak dibuka dan UI menampilkan penyebabnya.
5. Scan kartu saat dialog buku sedang aktif tidak boleh mengganti peserta secara diam-diam. Petugas menutup atau menyelesaikan dialog terlebih dahulu.

Identitas kartu yang dipakai untuk pencocokan harus memiliki pemetaan warga yang disetujui backend. Jangan menganggap semua UID RFID otomatis sama dengan nomor induk.

### 5.2 Scan barcode buku pada dialog bacaan

1. Ketika dialog bacaan aktif, barcode buku dikirim ke endpoint pencarian buku Pekan Literasi.
2. Jika barcode cocok dengan satu eksemplar katalog, isi `buku_id`, judul, dan penulis dari database.
3. Jika barcode tidak cocok, tampilkan bahwa label tidak ditemukan. Jangan mengisi data katalog yang ditebak.
4. Buku di luar katalog tetap boleh dicatat manual sesuai ketentuan layar, dengan `buku_id` kosong dan judul serta penulis yang diisi petugas.
5. Scan barcode hanya mengisi atau memilih data formulir. Catatan bacaan baru disimpan setelah petugas melengkapi halaman dan menekan simpan.
6. Rentang halaman harus berupa bilangan positif dan halaman sampai harus sama atau lebih besar dari halaman awal.
7. Jika scan mengganti pilihan buku yang sebelumnya dipilih, hapus `buku_id` lama sebelum mengisi hasil baru agar relasi buku tidak salah.

Setiap simpan atau ubah bacaan memeriksa ulang sesi, akses PIN, peserta yang benar-benar berada di sesi, validitas buku katalog, dan rentang halaman. Perubahan dicatat pada riwayat/audit sesi.

## 6. Buku Tamu

Konteks Buku Tamu hanya aktif pada halaman Buku Tamu. Tap kartu tidak boleh dicatat sebagai peminjaman atau peserta Pekan Literasi.

1. Baca UID RFID yang terdaftar, token NDEF yang masih didukung, atau nomor induk yang memang disediakan oleh metode input.
2. Backend mencari warga yang aktif dan berperan sebagai warga. Kartu yang tidak dikenal ditolak.
3. Waktu scan dikonversi menggunakan zona `Asia/Jakarta`.
4. Sesi kunjungan ditentukan oleh waktu operasional: pagi sebelum pukul 12.00, siang mulai pukul 12.00.
5. Pencatatan hanya berlaku pada tanggal dan sesi yang diizinkan kebijakan operasional.
6. Tap valid pertama untuk warga pada tanggal dan sesi yang sama dicatat. Scan duplikat tidak membuat kunjungan kedua.
7. Jika warga sudah tercatat, tampilkan status kunjungan yang ada.
8. Scan kartu mencatat kehadiran; scan yang tidak dikenal, salah konteks, atau gagal koneksi tidak boleh menghasilkan kehadiran.

Status tidak hadir merupakan data kehadiran operasional, bukan kegagalan identifikasi kartu. Penghapusan data Buku Tamu mengikuti endpoint dan ketentuan audit tersendiri.

## 7. Stock Opname

Konteks Stock Opname aktif hanya di detail sesi yang sedang berlangsung dan setelah akses sesi admin berhasil dibuka.

| Kondisi scan | Hasil |
|---|---|
| Akses sesi belum dibuka atau sudah dicabut | Tolak scan dan minta admin membuka akses sesi kembali |
| Sesi bukan `berlangsung` | Tolak penambahan hasil scan |
| Barcode tidak ada pada snapshot sesi | Tolak dan jelaskan bahwa barcode tidak termasuk inventaris sesi |
| Barcode sudah dipindai pada sesi yang sama | Tolak duplikat tanpa menggandakan jumlah hasil |
| Barcode valid dan belum dipindai | Simpan hasil pemeriksaan pada snapshot sesi dan tampilkan metadata eksemplar |
| Scan berhasil, tetapi sesi belum dikonfirmasi | Jangan ubah inventaris aktif |
| Eksemplar tidak dipindai saat sesi diselesaikan | Tampilkan sebagai temuan `hilang`; dampak inventaris menunggu konfirmasi admin |

Pemindaian opname menyimpan hasil pemeriksaan pada sesi, tetapi bukan commit perubahan stok. Admin harus menyelesaikan sesi dan mengonfirmasi hasil sebelum status inventaris berubah.

Selama sesi berstatus `berlangsung` atau `menunggu_konfirmasi`, backend menahan operasi peminjaman baru, pengajuan, dan antrean sesuai aturan bisnis. Pembatasan di UI atau mode PWA tidak menggantikan pemeriksaan backend.

## 8. Hasil Scan, Kesalahan, dan Keamanan

Semua kondisi gagal harus menghasilkan pesan singkat dan dapat ditindaklanjuti, misalnya:

- kartu tidak terdaftar;
- warga tidak termasuk peserta sesi;
- warga memiliki denda belum lunas atau sedang diblokir;
- barcode tidak ditemukan;
- eksemplar sedang dipinjam, rusak, hilang, atau direservasi untuk warga lain;
- barcode tidak cocok dengan pengajuan warga;
- sesi atau akses PIN sudah tidak aktif;
- hasil scan sudah tercatat;
- koneksi ke backend gagal.

Ketentuan implementasi:

1. Gunakan respons error standar `application/problem+json` dan istilah status Bahasa Indonesia sesuai [kontrak API](./README.md).
2. Jangan menyimpan nilai scan mentah pada log umum jika nilai tersebut dapat mengidentifikasi kartu. Catat identitas entitas dan hasil operasi secukupnya.
3. Lookup dan pemeriksaan awal tidak boleh melakukan mutasi, kecuali Buku Tamu yang memang mencatat kehadiran pada tap valid dan Stock Opname yang memang menyimpan hasil scan sebagai bagian dari sesi.
4. Gunakan status proses untuk mencegah permintaan ganda ketika satu scan masih diproses. Jangan membuat pinjaman atau pengembalian dua kali akibat reader mengirim hasil yang sama berulang.
5. Jika data berubah setelah pemeriksaan awal, backend menolak konfirmasi dengan konflik dan meminta pemindaian ulang.
6. Operasi multi-tabel seperti peminjaman, pengembalian dengan denda, dan konfirmasi Stock Opname harus tetap atomik, dikunci sesuai aturan sirkulasi, dan dicatat dalam audit.
7. Nilai scan yang gagal atau belum mendapat respons tidak boleh membuat UI menampilkan status berhasil.

## 9. Kondisi Implementasi Saat Ini

Tabel berikut membedakan kemampuan yang sudah ditemukan dari integrasi otomatis yang masih menjadi target.

| Kegiatan | Yang sudah tersedia | Yang masih perlu disambungkan |
|---|---|---|
| Sirkulasi peminjaman | Pencarian warga manual, pemeriksaan barcode, durasi, konfirmasi transaksi, pemeriksaan backend, dan pencatatan audit/notifikasi | Reader kartu otomatis di Sirkulasi, pengiriman scan tanpa klik kolom atau tombol verifikasi, respons kelayakan segera setelah scan, dan pengisian eksemplar pengajuan pada alur biasa |
| Sirkulasi pengembalian | Pencarian pinjaman aktif dari barcode, pilihan kondisi, konfirmasi pengembalian, denda, promosi antrean, notifikasi, dan audit | Pengiriman hasil reader langsung ke API tanpa submit manual dan penyajian ringkasan hasil scan sebelum konfirmasi |
| Pekan Literasi | API pemeriksaan peserta berdasarkan nomor induk, validasi sesi/PIN, pencarian buku, dan pengisian otomatis judul/penulis bila barcode cocok | Pemindaian kartu otomatis tanpa bergantung pada kolom aktif serta pengiriman barcode buku dari reader tanpa mengharuskan kolom judul difokuskan |
| Buku Tamu | Pembacaan NFC/UID, pencocokan kartu, pencatatan kunjungan, dan deduplikasi | Pastikan format UID dan cara reader di lokasi sesuai perangkat fisik yang digunakan |
| Stock Opname | Pemindaian kamera per sesi, verifikasi terhadap snapshot, penolakan duplikat, dan konfirmasi perubahan inventaris | Integrasi reader barcode eksternal mengikuti konteks sesi yang sama jika perangkat tersebut akan digunakan |

Endpoint yang sudah digunakan oleh fitur terkait:

| Kegiatan | Endpoint saat ini | Catatan |
|---|---|---|
| Data dan lookup Sirkulasi | `GET /api/v1/admin/sirkulasi` | Mendukung daftar/pencarian warga, lookup barcode, dan pemuatan data pengajuan |
| Konfirmasi peminjaman | `POST /api/v1/admin/sirkulasi/konfirmasi-pinjam` | Mutasi final. Backend memeriksa ulang aturan sebelum mencatat pinjaman |
| Konfirmasi pengembalian | `POST /api/v1/admin/sirkulasi/pengembalian` | Mutasi final, menghitung denda dan memperbarui eksemplar/pinjaman |
| Pemeriksaan peserta Literasi | `GET /api/v1/admin/literasi/{slug}/peserta?nomor_induk={nomor_induk}` | Memerlukan sesi aktif dan akses PIN yang valid |
| Pencarian buku Literasi | `GET /api/v1/admin/literasi/buku?q={kata_kunci}` | Mendukung pencarian judul, penulis, dan barcode katalog |
| Simpan bacaan Literasi | `PATCH /api/v1/admin/literasi/{slug}/peserta` | Memerlukan sesi aktif, akses, peserta, buku atau input manual, dan rentang halaman valid |
| Pencatatan Buku Tamu | `POST /api/v1/admin/buku-tamu` | Mendukung metode kartu dan input manual |
| Pencatatan scan Stock Opname | `POST /api/v1/admin/opname/{id}/pindai` | Memerlukan akses sesi dan barcode yang ada pada snapshot |

Pemetaan otomatis dari reader ke konteks di atas adalah perilaku yang dituju, bukan klaim bahwa semua halaman sudah tersambung. Perubahan endpoint atau payload baru harus diperbarui juga di `openapi.yaml` dan diuji dengan kondisi berhasil, tidak ditemukan, tidak berwenang, konflik, scan duplikat, dan kegagalan koneksi.
