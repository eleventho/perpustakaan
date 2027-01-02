# Strategi Migrasi dan Cutover

> **Status: conditional playbook, bukan instruksi migrasi yang disetujui.** Audit ini tidak membaca data produksi dan tidak menemukan alasan untuk membuat tabel `Karya`/`Manifestasi`/`DdcAssignment` secara otomatis. Jangan membuat migration/backfill sebelum use case, profil data, keputusan bisnis, dan rollback disetujui.

## Expand/Migrate/Contract

Langkah berikut hanya berlaku jika perubahan skema disetujui:

1. Expand: tambah tabel/kolom minimum tanpa menghapus yang lama.
2. Backfill: hanya setelah pemetaan record dan collision report tervalidasi.
3. Verify: reconcile data dan integritas transaksi.
4. Switch: ubah consumer setelah kontrak API/model target lulus.
5. Contract: hapus compatibility field hanya setelah seluruh consumer lulus dan rollback tidak lagi memerlukannya.

Dual-write tidak otomatis diperlukan; gunakan hanya bila ada dua representasi yang benar-benar harus tetap sinkron selama cutover.

## Step migration

### 1. Foundation (blocked until decision)

- jangan membuat migration hanya karena proposal model target memuat tabel baru;
- profilkan ISBN, DDC, nomor panggil, ID item, lokasi, reservasi, dan hubungan transaksi pada salinan data yang disetujui;
- identifikasi ID QR yang berbeda hanya karena kapitalisasi sebelum menambah constraint normalisasi;
- tetapkan kebijakan ID fisik dan ISBN terlebih dahulu;
- gunakan audit log yang sudah ada sebagai baseline; tabel histori baru memerlukan kebutuhan query/retensi yang terbukti.

### 2. Backfill

- hanya bila Manifestasi disetujui: definisikan pemetaan dari `Buku` yang sudah ada dan pertahankan relasi item/transaksi;
- jangan membuat satu Karya compatibility per Buku kecuali kebutuhan grouping mengharuskannya;
- jangan membuat ID QR baru atau mengubah ID fisik saat backfill;
- preserve `buku_id` sebagai compatibility field;
- preserve `nomor_panggil`;
- preserve `kode_ddc`;
- preserve status/source/waktu DDC yang sudah ada tanpa mengarang provenance yang hilang;
- category relation tetap sebagai UX category, bukan subject authority.

### 3. API adapter

DTO compatibility:

```text
id
slug
judul
penulis
penerbit
tahun
isbn
nomor_panggil
kode_ddc
status_ddc
cover_url
kategori_nama
total_eksemplar
eksemplar_tersedia
```

Jika model tambahan disetujui, adapter server mengambil:

- metadata live dari Manifestasi/Karya;
- availability from Eksemplar;
- fallback ke Buku lama selama migration.

Existing route URLs tidak diubah dalam migration awal.

### 4. Transaction cutover

1. transaction route tetap menerima kontrak ID kompatibilitas;
2. resolver resolves `buku_id` -> `manifestasi_id`;
3. QR Code resolves `eksemplar_id`;
4. loan/reservation writes compatibility ID;
5. audit log berisi both IDs;
6. switch read model after reconciliation.

### 5. Rollback

Setiap migration harus:

- reversible schema DDL;
- not delete existing columns;
- preserve existing UUID IDs;
- preserve existing audit logs;
- create backfill report;
- stop dual-write when verification fails.

## Verification queries

Jalankan hanya bila skema target yang memuat Manifestasi disetujui; untuk fase tanpa perubahan model, gunakan gate API/inventory pada `04-plan.md`.

- jumlah Eksemplar lama = jumlah Eksemplar mapped;
- semua `buku_id` punya manifestasi compatibility;
- semua Eksemplar punya satu Manifestasi;
- tidak ada ID eksemplar yang bertabrakan setelah aturan trim/case yang disepakati;
- tidak ada ISBN duplicate yang konflik;
- semua DDC assignment punya source/status;
- semua Pinjaman punya Eksemplar dan Manifestasi resolvable;
- setiap Reservation aktif tetap dapat ditelusuri ke Buku/record judul yang valid; copy diwajibkan hanya untuk state yang memang sudah dialokasikan;
- semua OpnameDetail snapshot tetap reconcileable.
- tidak ada reservasi aktif yang tertinggal ketika Buku/eksemplarnya diarsipkan;
- sesi opname menerapkan kebijakan reservasi dan lokasi fisik yang sudah disetujui.
