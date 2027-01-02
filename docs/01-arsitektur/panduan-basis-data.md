# Panduan Eksekusi Basis Data & Migrasi BILIK

Panduan ini menjelaskan cara menjalankan basis data PostgreSQL lokal (atau Supabase cloud), menyelaraskan skema Prisma, menjalankan migrasi SQL, serta menanam data seed pengujian.

---

## 1. Menjalankan PostgreSQL

### Opsi A: Menggunakan Docker Lokal (Rekomendasi Utama)
Jika Docker Desktop telah terpasang dan aktif di komputer:
```powershell
docker compose -f infra/docker-compose.dev.yml up -d
```
Periksa status kontainer:
```powershell
docker compose -f infra/docker-compose.dev.yml ps
```

### Opsi B: Menggunakan Supabase Cloud Free Tier (Alternatif Tanpa Docker)
1. Buat project gratis di [supabase.com](https://supabase.com).
2. Salin string koneksi **Transaction Pooler** (port 6543) atau **Session** (port 5432).
3. Salin ke file `frontend/.env`:
   ```env
   DATABASE_URL="postgres://postgres.[ref]:[password]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require&prepare=false"
   ```

---

## 2. Menyelaraskan Skema Prisma

`frontend/prisma/schema.prisma` adalah sumber skema. Perintah `db:up` menjalankan `prisma db push`; perintah ini tidak menjalankan file SQL di folder migrasi.

* **Menyelaraskan skema database dengan Prisma:**
  ```powershell
  npm --prefix frontend run db:up
  ```

* **Membuat client Prisma setelah perubahan skema:**
  ```powershell
  npm --prefix frontend run db:generate
  ```

### Migrasi slug buku

Sebelum menyelaraskan skema database yang sudah berisi data buku, terapkan SQL ini satu kali pada database target untuk membuat dan mengisi slug unik dari judul:

```powershell
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f frontend/prisma/migrations/202612250001_slug_buku/migration.sql
npm --prefix frontend run db:up
```

Pastikan `DATABASE_URL` menunjuk ke database yang benar dan buat cadangan sebelum menjalankan perubahan pada database produksi. Migrasi mempertahankan UUID buku; URL publik memakai slug, sedangkan relasi dan transaksi tetap memakai UUID.

### Klasifikasi DDC buku

`buku.kode_ddc` menyimpan nomor Dewey Decimal Classification secara terpisah
dari `buku.nomor_panggil`, yang tetap merupakan label panggil lokal.
`buku.status_ddc` mencatat apakah kode sudah ditinjau, sedangkan
`buku.sumber_kode_ddc` dan `buku.ddc_diverifikasi_pada` menyimpan bukti serta
waktu verifikasi. Perubahan kode setelah verifikasi mengembalikan status ke
`belum_ditinjau`; pengelompokan dan filter DDC publik hanya memakai kode
berstatus `terverifikasi`.

`eksemplar.lokasi_rak` tetap menyimpan kode lokasi yang dipakai sistem lama,
tetapi kini direlasikan ke tabel `lokasi_rak`. Migrasi mengisi tabel tersebut
dari semua nilai lokasi eksemplar yang ada sehingga data dan snapshot Stock
Opname tidak perlu dipetakan ulang. Eksemplar baru memakai lokasi
`Belum ditentukan` sampai petugas memilih rak fisik. `lokasi_rak.rentang_ddc`
hanya label papan rak dan tidak mengklasifikasikan atau memindahkan buku.

Terapkan kedua migrasi aditif berikut pada database target sebelum menjalankan
aplikasi dengan client Prisma yang diperbarui:

```powershell
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f frontend/prisma/migrations/202612310001_buku_kode_ddc/migration.sql
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f frontend/prisma/migrations/202701010001_ddc_verification_and_shelf_locations/migration.sql
npm --prefix frontend run db:generate
```

Pastikan kedua URL database menunjuk ke target yang benar dan buat cadangan
sebelum migrasi produksi. Jangan mengisi kode dari kategori atau memisahkan
`nomor_panggil` otomatis. Pertahankan kode DDC lama untuk ditinjau, tetapi
jangan perlakukan sebagai klasifikasi terverifikasi. Kategori tetap merupakan
pengelompokan tematik, bukan pengganti kelas DDC.

### Pemetaan UID RFID

Kolom `pengguna.uid_rfid` menyimpan UID kartu dalam format heksadesimal huruf
besar tanpa spasi. Migrasi berikut menambahkan kolom tersebut:

```powershell
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f frontend/prisma/migrations/202612260003_uid_rfid_pengguna/migration.sql
npm --prefix frontend run db:generate
```

Isi UID warga di Supabase dengan nilai yang sudah dinormalisasi dan nomor induk
warga yang sesuai:

```sql
UPDATE "pengguna"
SET "uid_rfid" = upper(regexp_replace('<UID_KARTU>', '[^0-9A-Fa-f]', '', 'g'))
WHERE "nomor_induk" = '<NOMOR_INDUK>';
```

### Catatan Pembaruan Skema Lanjutan untuk Tim Backend
Sesuai [Spesifikasi Teknis Backend](spesifikasi-backend.md) dan [Standar Penamaan & Bahasa](penamaan-dan-bahasa.md), migrasi lanjutan sebelum produksi perlu menyelaraskan:
1. Penambahan tabel multi-role (`peran`, `pengguna_peran`) dan penanda eksklusif `is_admin_master`.
2. Penambahan kolom `deleted_at` (soft delete) dan `email_verified_at` pada tabel `pengguna`.
3. Penyesuaian enum `status_eksemplar` (`dibooking` $\rightarrow$ `direservasi`) dan `status_reservasi` (menambah `ditolak`).
4. Penambahan kolom `kode_commit`, `konteks_peran`, dan `pesan_commit` pada `audit_log` serta trigger proteksi *immutable*.
5. Pembuatan tabel modul **Stock Opname** (`opname_sesi`, `opname_detail`) dan **Antrean Email** (`antrean_email`).
6. Penambahan `CREATE POLICY` yang tepat untuk tabel yang mengaktifkan Row Level Security (RLS).
7. Struktur identitas warga memakai kolom `jabatan`, `kelas`, dan `jurusan`; migrasi roster lama mengisi `siswa`, `XII`, dan `SIJA`.

---

## 3. Menanam Data Seed Pengujian (`seed.js`)

Untuk mengisi database dengan master buku, eksemplar ber-QR Code, admin, dan persona pengujian aturan sirkulasi:
```powershell
npm --prefix frontend run db:seed
```

### Persona Pengujian yang Dihasilkan:
1. **Pak Ridwan Santoso** (`usr-admin` / `ADMIN-001`): Admin Master sistem.
2. **Ibu Nurul Hidayah** (`usr-admin-2` / `ADM-002`): Admin operasional perpustakaan.
3. **Muhammad Fadhil** (`usr-warga-1` / `0061234567`): Warga dengan status pengajuan peminjaman siap diambil.
4. **Ahmad Dahlan** (`usr-warga-2` / `0061234568`): Warga bersih tanpa pinjaman maupun denda.
5. **Salma Zahira** (`usr-warga-3` / `0061234569`): Warga dengan pinjaman aktif sisa 2 hari jatuh tempo.
6. **Rian Pratama** (`usr-warga-4` / `0061234570`): Warga terlambat 3 hari dengan denda aktif Rp1.500.
7. **Bayu Saputra** (`usr-warga-5` / `0061234571`): Warga terblokir sementara (3x *no-show* pengajuan).
8. **Farhan Alamsyah** (`usr-warga-6` / `0061234572`): Warga dalam antrean daring FIFO.

*Password default akun simulasi:* `Bilik2026!`
