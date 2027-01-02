# Rancangan Integrasi Perangkat Pendukung (RFID & QR Code Scanner)

Dokumen ini merangkum kebutuhan perangkat keras pendukung serta penyesuaian arsitektur sistem **BILIK** agar alur layanan di **Meja Sirkulasi** dan **Buku Tamu** berjalan otomatis tanpa input manual berulang.

---

## 1. Kebutuhan Perangkat Keras (Hardware)

| No | Perangkat | Spesifikasi yang Disarankan | Penempatan | Fungsi Utama |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **RFID Reader Desktop** (2 unit) | USB HID (*Keyboard Wedge*), frekuensi 13.56 MHz (MIFARE Classic / ISO 14443A), output UID + `Enter` | Meja Sirkulasi (1 unit) & Pintu Masuk Buku Tamu (1 unit) | Membaca kartu anggota/pelajar saat warga tap kartu tanpa perlu driver khusus di browser. |
| 2 | **QR Code Scanner 2D** (1 unit) | USB HID *Hands-free / Stand* (omni-directional), dikonfigurasi membaca QR Code | Meja Sirkulasi | Memindai ID eksemplar (`kode_barcode`, misalnya `BK-...`) yang dibawa QR Code. |
| 4 | **PC / Mini PC / Tablet Kiosk** (2 unit) | Browser modern (Chrome/Edge) dengan koneksi jaringan stabil dan kamera untuk Stock Opname | Meja Sirkulasi & Meja Pintu Masuk | Menjalankan portal Admin Meja Sirkulasi, halaman Buku Tamu (`/admin/buku-tamu`), dan pemindaian QR melalui kamera pada sesi Stock Opname. |

---

## 2. Alur Otomatis di Meja Sirkulasi (Target UX)

Alur yang ditargetkan saat warga meminjam buku di Meja Sirkulasi:

1. **Tap Kartu Warga (RFID)**
   - Petugas/warga menempelkan kartu ke RFID Reader.
   - Halaman Sirkulasi menangkap input secara otomatis -> mengenali akun warga -> menampilkan status kelayakan (bebas denda/blokir) beserta **pengajuan peminjaman aktif** milik warga (jika ada).
2. **Scan QR Code Eksemplar Buku**
   - Petugas memindai QR Code pada buku fisik menggunakan QR Code Scanner 2D.
   - Sistem memverifikasi status eksemplar dan mencocokkannya dengan pengajuan peminjaman aktif milik warga (atau langsung masuk mode pinjam langsung jika warga belum mengajukan online).
3. **Verifikasi / Penyesuaian Durasi Pinjam**
   - Durasi pinjam otomatis terisi berdasarkan durasi yang telah dipilih warga saat melakukan **Pengajuan Peminjaman** online (default `7` hari jika pinjam langsung).
   - Petugas cukup memverifikasi atau mengubah durasi bila diperlukan.
4. **Konfirmasi Peminjaman**
   - Petugas menekan tombol konfirmasi -> transaksi `Serializable` mencatat pinjaman, mengubah status eksemplar menjadi `dipinjam`, dan mengirim notifikasi ke warga.

---

## 3. Penyesuaian Sistem dan Status Implementasi

Secara inti transaksi (`Serializable`), validasi stok/reservasi, pengembalian + perhitungan denda WIB, dan pencatatan Buku Tamu, sistem saat ini sudah siap. Bagian A dan C menjelaskan mekanisme reader yang digunakan.

### A. Pemetaan UID RFID (sudah diterapkan)
- Model `Pengguna` menyimpan UID pada kolom opsional `uid_rfid` yang unik. Nilai disimpan sebagai heksadesimal huruf besar tanpa spasi atau pemisah.
- Data UID dimasukkan ke basis data untuk warga yang sesuai. Halaman Buku Tamu hanya menampilkan apakah kartu warga terdaftar dan tidak menulis UID ke kartu atau memasangkan kartu dari perangkat.
- RFID Reader eksternal mengirim UID melalui USB HID; aplikasi mencocokkannya dengan `uid_rfid`. BILIK tidak menggunakan Web NFC.

### B. Penambahan Kolom `durasi_hari` pada Model `Reservasi`
- **Kebutuhan:** Durasi yang dipilih warga harus tetap tercatat, termasuk saat warga masuk antrean dan reservasinya dipromosikan FIFO.
- **Solusi:**
  - Tambahkan kolom `durasi_hari Int @default(7)` pada model `Reservasi` di `frontend/prisma/schema.prisma`.
  - Simpan `durasi_hari` pada `POST /api/v1/reservasi/pengajuan` dan `POST /api/v1/reservasi/antre`. Promosi FIFO memperbarui reservasi yang sama, sehingga nilai durasi tetap tersimpan.
  - Kembalikan durasi permintaan pada payload reservasi aktif di API Meja Sirkulasi agar `durasiHari` terisi otomatis. Petugas dapat mengubahnya sebelum konfirmasi.
  - Untuk pinjaman langsung tanpa reservasi, gunakan `durasi_pinjam_hari` dari kebijakan sebagai nilai awal.

### C. Global *Keyboard Wedge Listener* (Tanpa Klik Kolom Input)
- Buku Tamu, Pekan Literasi, dan Meja Sirkulasi menangkap input HID di latar belakang saat halaman aktif, tanpa kolom reader khusus.
- Pemindaian RFID dicocokkan dengan UID warga; pemindaian QR Code eksemplar dicocokkan dengan konteks tab yang sedang dibuka. Input manual tetap tersedia.
- QR Code inventaris sudah tersedia secara fisik dan berisi nilai ID eksemplar. Aplikasi hanya menyimpan/mencocokkan nilai itu; pembuatan dan pencetakan QR Code berada di luar sistem.
- Listener mengabaikan input ketika Admin sedang mengetik pada kolom formulir atau membuka dialog/menu. Hasil pemrosesan ditampilkan melalui umpan balik singkat dan detail, sedangkan konfirmasi transaksi tetap dilakukan Admin.
