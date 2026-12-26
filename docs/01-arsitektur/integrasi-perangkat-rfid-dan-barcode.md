# Rancangan Integrasi Perangkat Pendukung (RFID & Barcode Scanner)

Dokumen ini merangkum kebutuhan perangkat keras pendukung serta penyesuaian arsitektur sistem **BILIK** agar alur layanan di **Meja Sirkulasi** dan **Buku Tamu** berjalan otomatis tanpa input manual berulang.

---

## 1. Kebutuhan Perangkat Keras (Hardware)

| No | Perangkat | Spesifikasi yang Disarankan | Penempatan | Fungsi Utama |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **RFID Reader Desktop** (2 unit) | USB HID (*Keyboard Wedge*), frekuensi 13.56 MHz (MIFARE Classic / ISO 14443A), output UID + `Enter` | Meja Sirkulasi (1 unit) & Pintu Masuk Buku Tamu (1 unit) | Membaca kartu anggota/pelajar saat warga tap kartu tanpa perlu driver khusus di browser. |
| 2 | **Barcode Scanner 2D** (1-2 unit) | USB HID *Hands-free / Stand* (omni-directional) + opsi *Wireless/Bluetooth* untuk rak | Meja Sirkulasi (1 unit) & Stock Opname (1 unit opsional) | Memindai `kode_barcode` eksemplar buku (`BK-...`) dan mendukung QR Code (termasuk dari layar HP). |
| 3 | **Printer Label Barcode Thermal** (1 unit) | Thermal 58mm / label stiker `33x15mm` atau `50x30mm` | Ruang Pengolahan Koleksi | Mencetak stiker label `kode_barcode` dan `nomor_panggil` pada fisik buku. |
| 4 | **PC / Mini PC / Tablet Kiosk** (2 unit) | Browser modern (Chrome/Edge) dengan koneksi jaringan stabil | Meja Sirkulasi & Meja Pintu Masuk | Menjalankan portal Admin Meja Sirkulasi dan halaman Buku Tamu (`/admin/buku-tamu`). |

---

## 2. Alur Otomatis di Meja Sirkulasi (Target UX)

Alur yang ditargetkan saat warga meminjam buku di Meja Sirkulasi:

1. **Tap Kartu Warga (RFID)**
   - Petugas/warga menempelkan kartu ke RFID Reader.
   - Halaman Sirkulasi menangkap input secara otomatis -> mengenali akun warga -> menampilkan status kelayakan (bebas denda/blokir) beserta **pengajuan peminjaman aktif** milik warga (jika ada).
2. **Scan Barcode Eksemplar Buku**
   - Petugas memindai barcode pada buku fisik menggunakan Barcode Scanner 2D.
   - Sistem memverifikasi status eksemplar dan mencocokkannya dengan pengajuan peminjaman aktif milik warga (atau langsung masuk mode pinjam langsung jika warga belum mengajukan online).
3. **Verifikasi / Penyesuaian Durasi Pinjam**
   - Durasi pinjam otomatis terisi berdasarkan durasi yang telah dipilih warga saat melakukan **Pengajuan Peminjaman** online (default `7` hari jika pinjam langsung).
   - Petugas cukup memverifikasi atau mengubah durasi bila diperlukan.
4. **Konfirmasi Peminjaman**
   - Petugas menekan tombol konfirmasi -> transaksi `Serializable` mencatat pinjaman, mengubah status eksemplar menjadi `dipinjam`, dan mengirim notifikasi ke warga.

---

## 3. Penyesuaian Sistem yang Diperlukan (Gap Analysis)

Secara inti transaksi (`Serializable`), validasi stok/reservasi, pengembalian + perhitungan denda WIB, dan pencatatan Buku Tamu, sistem saat ini sudah siap. Agar skenario otomatis penuh di atas berjalan mulus, masih ada beberapa tindak lanjut:

### A. Pemetaan UID RFID untuk Reader Eksternal
- **Masalah saat ini:** Reader USB HID standar dapat mengirim UID chip yang berbeda dari `nomor_induk` (NIS/NIP).
- **Solusi:**
  - Tambahkan kolom opsional `uid_rfid String? @unique` pada model `Pengguna` di `frontend/prisma/schema.prisma`.
  - Sediakan input penautan kartu (`uid_rfid`) pada manajemen Data Warga (`/admin/pengguna`) untuk pairing sekali saat kartu baru dibagikan.
  - Integrasi UID reader pada Buku Tamu dan Sirkulasi masih memerlukan pemetaan tersebut. Web NFC browser tidak dapat membaca UID chip mentah.

### B. Penambahan Kolom `durasi_hari` pada Model `Reservasi`
- **Kebutuhan:** Durasi yang dipilih warga harus tetap tercatat, termasuk saat warga masuk antrean dan reservasinya dipromosikan FIFO.
- **Solusi:**
  - Tambahkan kolom `durasi_hari Int @default(7)` pada model `Reservasi` di `frontend/prisma/schema.prisma`.
  - Simpan `durasi_hari` pada `POST /api/v1/reservasi/pengajuan` dan `POST /api/v1/reservasi/antre`. Promosi FIFO memperbarui reservasi yang sama, sehingga nilai durasi tetap tersimpan.
  - Kembalikan durasi permintaan pada payload reservasi aktif di API Meja Sirkulasi agar `durasiHari` terisi otomatis. Petugas dapat mengubahnya sebelum konfirmasi.
  - Untuk pinjaman langsung tanpa reservasi, gunakan `durasi_pinjam_hari` dari kebijakan sebagai nilai awal.

### C. Global *Keyboard Wedge Listener* (Tanpa Klik Kolom Input)
- **Status Buku Tamu:** Halaman `/admin/buku-tamu` menangkap input cepat dari pembaca USB HID secara global, sehingga Admin tidak perlu memilih kolom pemindaian. Sistem mengakhiri pembacaan saat menerima `Enter`, lalu mengirim nilai kartu ke endpoint Buku Tamu.
- Listener Buku Tamu aktif saat halaman terlihat dan browser fokus. Listener mengabaikan input ketika Admin sedang mengetik pada kolom formulir atau membuka dialog/menu.
- `POST /api/v1/admin/buku-tamu` mencocokkan `nomor_induk` dari reader eksternal atau token NDEF NFC yang telah dipasangkan. Reader yang hanya mengirim UID berbeda dari NIS/NIP tetap memerlukan pemetaan `uid_rfid`.
- **Tindak lanjut Meja Sirkulasi:** Halaman `/admin/sirkulasi` masih memerlukan listener global yang membedakan barcode buku (misalnya awalan `BK-`) dari UID RFID atau NIS/NIP, lalu mengarahkan nilainya ke tindakan yang sesuai.

### D. NFC Ponsel untuk Buku Tamu
- Admin memilih warga, menekan **Tautkan kartu NFC**, lalu menempelkan kartu yang dapat ditulis. Browser menyimpan record NDEF bertipe MIME khusus BILIK dengan token UUID acak; NIS/NIP dan UID chip tidak disimpan pada kartu.
- Setelah penautan, tombol **Aktifkan NFC** memulai pemindaian melalui Web NFC dan browser meminta izin sebagai respons atas tindakan pengguna. Kunjungan tetap divalidasi dan dicatat oleh backend; getaran singkat hanya dijalankan setelah kunjungan baru berhasil disimpan dan hanya pada browser yang mendukung Vibration API.
- Token NDEF adalah pengenal kartu yang dapat dibaca atau disalin, bukan bukti autentikasi. Kartu NFC tidak dapat dipakai untuk melewati otorisasi Admin.
- Web NFC memerlukan konteks aman HTTPS, browser/perangkat yang mendukung Web NFC, NFC yang aktif, dan tag NDEF yang kompatibel. Safari iOS tidak mendukung Web NFC. Reader eksternal tetap menjadi alternatif untuk kartu yang mengirim nomor induk; reader yang hanya mengirim UID memerlukan pemetaan terpisah.
