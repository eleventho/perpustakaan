# Dokumentasi Resmi Sistem BILIK

Selamat datang di pusat acuan resmi proyek **BILIK (Basis Informasi & Literasi Islam Terpadu Kejuruan)** untuk **SMK TI BAZMA** di bawah naungan **Yayasan BAZMA Pertamina**.

Seluruh dokumen di folder `docs/` ini telah dikonsolidasikan berdasarkan keputusan arsitektur terbaru pada [`konsolidasi-bilik.md`](01-arsitektur/konsolidasi-bilik.md) dan menjadi **Sumber Kebenaran Tunggal (Single Source of Truth)** bagi Tim Frontend, Tim Backend, dan AI Coding Agent.

---

## Peta Navigasi Dokumentasi

### 00 — Konteks & Glosarium
* [Konteks Sekolah (`00-konteks/sekolah.md`)](00-konteks/sekolah.md): Profil SMK TI BAZMA, kondisi operasional asrama, dan ruang lingkup V1.
* [Profil Klien (`00-konteks/klien.md`)](00-konteks/klien.md): Kebutuhan Yayasan BAZMA Pertamina dan standar akreditasi perpustakaan.
* [Glosarium Resmi (`00-konteks/glosarium.md`)](00-konteks/glosarium.md): Kamus istilah resmi antarmuka (UI) dan istilah teknis kode/database.
* [Standar Katalogisasi (`00-konteks/00-standar-katalogisasi.md`)](00-konteks/00-standar-katalogisasi.md): Prinsip karya, edisi, manifestasi, eksemplar, DDC, ISBN, authority, dan interoperability.

### 01 — Arsitektur & Spesifikasi Backend (P1)
* [Aturan Bisnis Final (`01-arsitektur/aturan-bisnis.md`)](01-arsitektur/aturan-bisnis.md): Aturan sirkulasi, kuota, denda Rp500 saat terlambat lalu tiap 24 jam, no-show 24 jam, antrean FIFO, dan perpanjangan.
* [Spesifikasi Teknis Backend (`01-arsitektur/spesifikasi-backend.md`)](01-arsitektur/spesifikasi-backend.md): Acuan lengkap Tim Backend (Matriks Role & RBAC Admin Master/Admin/Warga, State Machine, Git-Style Commit & Audit Log, Stock Opname, Notifikasi & Cron, Hybrid Soft/Hard Delete).
* [Spesifikasi Buku Tamu dan Kalender Operasional (`01-arsitektur/buku-tamu-dan-kalender-operasional.md`)](01-arsitektur/buku-tamu-dan-kalender-operasional.md): Aturan, implementasi kode, endpoint, dan aktivasi migrasi kehadiran warga serta agenda bersama Admin.
* [Integrasi RFID dan QR Code (`01-arsitektur/integrasi-perangkat-rfid-dan-qr-code.md`)](01-arsitektur/integrasi-perangkat-rfid-dan-qr-code.md): Perangkat, batas pemindaian QR Code, dan alur sirkulasi/Stock Opname.
* [Workflow Peran Backend Super Detail (`01-arsitektur/workflow-peran-backend.md`)](01-arsitektur/workflow-peran-backend.md): Peta eksekusi backend end-to-end per peran (`warga`, `admin`, `admin_master`, dan `sistem_cron`), validasi RBAC, query atomik, dan error handling.
* [Diagram Workflow Lengkap (`01-arsitektur/workflow/workflow-diagram.md`)](01-arsitektur/workflow/workflow-diagram.md): Diagram Mermaid interaktif seluruh alur sistem (4 zona: Warga, Backend, Admin, dan Cron Jobs) dengan relasi lintas zona.
* [Standar Penamaan & Bahasa Kode (`01-arsitektur/penamaan-dan-bahasa.md`)](01-arsitektur/penamaan-dan-bahasa.md): Aturan mutlak konsistensi Bahasa Indonesia penuh (`direservasi`, bukan `dibooking`; `snake_case`, tanpa campur bahasa Inggris).
* [Panduan Basis Data (`01-arsitektur/panduan-basis-data.md`)](01-arsitektur/panduan-basis-data.md): Eksekusi PostgreSQL, `dbmate`, seeder, dan skema tabel lanjutan.
* [Arsitektur Katalog Buku (`01-arsitektur/04-arsitektur-katalog-buku.md`)](01-arsitektur/04-arsitektur-katalog-buku.md): Batas bibliografi, holdings, eksemplar, sirkulasi, dan discovery.
* [Paginasi dan Rendering (`01-arsitektur/01-paginasi-rendering.md`)](01-arsitektur/01-paginasi-rendering.md)
* [Routing dan Rendering (`01-arsitektur/02-routing-dan-rendering.md`)](01-arsitektur/02-routing-dan-rendering.md)
* [Spesifikasi Routing dan Performa (`01-arsitektur/03-spesifikasi-routing-dan-performa.md`)](01-arsitektur/03-spesifikasi-routing-dan-performa.md)

#### Alur Kerja per Aktor (`01-arsitektur/workflow/`)
* [Workflow Warga (`workflow/warga.md`)](01-arsitektur/workflow/warga.md)
* [Workflow Admin & Admin Master (`workflow/admin.md`)](01-arsitektur/workflow/admin.md)
* [Workflow Sistem Otomatis (`workflow/sistem.md`)](01-arsitektur/workflow/sistem.md)

### 02 — Kontrak API
* [Panduan & Standar API (`02-api/README.md`)](02-api/README.md): Standar REST API, otorisasi sesi, RFC 7807 Problem Details, dan konsistensi payload Bahasa Indonesia.
* [Spesifikasi OpenAPI (`02-api/openapi.yaml`)](02-api/openapi.yaml): Kontrak endpoint REST API V1.

### 03 — Sistem Desain & Antarmuka (P1)
* [Design System BILIK (`03-desain/00-design-system.md`)](03-desain/00-design-system.md): Spesifikasi visual resmi, tipografi, komponen, dan prinsip minimalisme konten.
* [Design Tokens (`03-desain/design-tokens.md`)](03-desain/design-tokens.md): Token warna semantik dan skala ukuran.
* [Panduan Aset Gambar (`03-desain/aset-gambar.md`)](03-desain/aset-gambar.md): Rasio wajib cover buku (2:3) dan avatar (1:1).
* [Referensi Visual (`03-desain/referensi.md`)](03-desain/referensi.md): Catatan referensi desain antarmuka.

### 04 — Operasional & Deployment
* [Panduan Admin (`04-operasional/panduan-admin.md`)](04-operasional/panduan-admin.md): SOP Meja Sirkulasi, Stock Opname Fast-Scan, manajemen role, Admin Master, koreksi denda, dan audit log.
* [Deploy & Backup (`04-operasional/deploy-dan-backup.md`)](04-operasional/deploy-dan-backup.md): Konfigurasi server, cron job otomatis, dan backup database.

### 05 — Laporan dan Hasil Audit
* [Roadmap Standardisasi Katalog (`05-laporan/2027-01-roadmap-standardisasi-katalog.md`)](05-laporan/2027-01-roadmap-standardisasi-katalog.md)
* [Audit Teknis (`05-laporan/2026-12-audit-teknis.md`)](05-laporan/2026-12-audit-teknis.md)
* [Ringkasan Audit Keamanan (`05-laporan/2026-12-ringkasan-audit-keamanan.md`)](05-laporan/2026-12-ringkasan-audit-keamanan.md)

### 06 — Artefak dan Prompt
* [Prompt Notifikasi dan Sirkulasi (`06-artifact/prompt-notifikasi-dan-sirkulasi.md`)](06-artifact/prompt-notifikasi-dan-sirkulasi.md)
* [Prompt Supabase Realtime (`06-artifact/prompt-supabase-realtime.md`)](06-artifact/prompt-supabase-realtime.md)

### 07 — Perencanaan Modernisasi Katalog
* [Indeks Paket Perencanaan (`07-perencanaan-modernisasi-katalog/00-indeks.md`)](07-perencanaan-modernisasi-katalog/00-indeks.md)
* [Research Standar (`07-perencanaan-modernisasi-katalog/01-research.md`)](07-perencanaan-modernisasi-katalog/01-research.md)
* [Topologi Saat Ini (`07-perencanaan-modernisasi-katalog/02-topologi-saat-ini.md`)](07-perencanaan-modernisasi-katalog/02-topologi-saat-ini.md)
* [Peta Dampak (`07-perencanaan-modernisasi-katalog/03-peta-dampak.md`)](07-perencanaan-modernisasi-katalog/03-peta-dampak.md)
* [Plan Implementasi (`07-perencanaan-modernisasi-katalog/04-plan.md`)](07-perencanaan-modernisasi-katalog/04-plan.md)
* [Model Target (`07-perencanaan-modernisasi-katalog/05-model-target.md`)](07-perencanaan-modernisasi-katalog/05-model-target.md)
* [Migrasi dan Cutover (`07-perencanaan-modernisasi-katalog/06-migrasi-dan-cutover.md`)](07-perencanaan-modernisasi-katalog/06-migrasi-dan-cutover.md)
* [Quality Gates (`07-perencanaan-modernisasi-katalog/07-quality-gates.md`)](07-perencanaan-modernisasi-katalog/07-quality-gates.md)
* [Inventory dan Verifikasi Cakupan (`07-perencanaan-modernisasi-katalog/08-inventory-verifikasi.md`)](07-perencanaan-modernisasi-katalog/08-inventory-verifikasi.md)

## Konvensi Penamaan Dokumentasi

- Gunakan dua digit prefiks untuk urutan dokumen utama: `00`, `01`, `02`, dan seterusnya.
- Gunakan nama file huruf kecil dan pemisah `-`.
- Dokumen implementasi berada pada folder domain: konteks, arsitektur, API, desain, operasional, atau laporan.
- Dokumen hasil temporal memakai prefiks tanggal ISO: `YYYY-MM-deskripsi.md`.
- Prompt atau artefak sementara tidak menjadi sumber kebenaran dan ditempatkan di `06-artifact/`.
- Jangan menyimpan dokumen resmi di akar repository atau membuat file `.md` duplikat dengan nama lama.
