# Standar & Kontrak API BILIK

Dokumentasi ini menjadi acuan kontrak REST API antara Frontend dan Backend BILIK.

## 1. Sumber Kontrak & Standar Format

- **Spesifikasi OpenAPI:** Lihat [`openapi.yaml`](openapi.yaml).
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
3. Seluruh mutasi sensitif oleh staf (pembatalan petugas, koreksi denda, perpanjangan, pencabutan role, commit opname) wajib menerima field `pesan_commit` dan mencatatnya ke `log_audit`.

## 3. Pekan Literasi

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/v1/admin/literasi` | Admin | Daftar sesi dengan pencarian dan rentang tanggal |
| `POST` | `/api/v1/admin/literasi` | Admin | Membuat sesi, menginisialisasi peserta, dan mengirim notifikasi |
| `DELETE` | `/api/v1/admin/literasi` | Admin | Mengarsipkan sesi yang sudah selesai (`ids`) |
| `GET` | `/api/v1/admin/literasi/{slug}` | Admin | Detail sesi, peserta, dan ringkasan kehadiran |
| `PATCH` | `/api/v1/admin/literasi/{slug}` | Admin | Menyelesaikan sesi dengan PIN |
| `POST` | `/api/v1/admin/literasi/{slug}/pin` | Admin | Memverifikasi PIN sesi aktif |
| `GET` | `/api/v1/admin/literasi/{slug}/peserta?nomor_induk={nomor_induk}` | Admin | Mencocokkan nomor induk ke peserta sesi aktif untuk input bacaan lewat pemindai kartu |
| `PATCH` | `/api/v1/admin/literasi/{slug}/peserta` | Admin | Input, ubah, atau hapus catatan bacaan kiosk |
| `GET` | `/api/v1/admin/literasi/{slug}/peserta/{pesertaId}` | Admin | Membaca jejak audit peserta |
| `GET` | `/api/v1/admin/literasi/buku?q={kata_kunci}` | Admin | Mencari judul, penulis, atau barcode katalog |
| `GET` | `/api/v1/profil/literasi` | Warga | Melihat sesi dan bacaan milik akun sendiri |
| `PATCH` | `/api/v1/profil/literasi/{pesertaId}` | Guru atau staf | Mengisi atau mengubah bacaan mandiri selama sesi aktif |

Semua mutasi bacaan memvalidasi rentang halaman di backend dan mencatat perubahan pada riwayat sesi. Input mandiri hanya tersedia untuk guru dan staf. Rincian parameter, payload, dan respons ada di [`openapi.yaml`](openapi.yaml).

## Preferensi Animasi ASCII

| Metode | Endpoint | Akses | Fungsi |
|---|---|---|---|
| `PATCH` | `/api/v1/profil/animasi-ascii` | Warga yang sudah masuk | Menyimpan pilihan animasi pada akun. Nilai awal akun dan kondisi sebelum masuk adalah mati. |
