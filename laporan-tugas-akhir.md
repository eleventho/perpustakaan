# Laporan Tugas Akhir

## Pengembangan BILIK, Sistem Informasi Perpustakaan Digital SMK TI BAZMA

**Nama penyusun:** [Isi nama penyusun]  
**NIS/NIM:** [Isi nomor induk]  
**Program keahlian:** [Isi program keahlian]  
**Pembimbing:** [Isi nama pembimbing]  
**Institusi:** SMK TI BAZMA, Yayasan BAZMA Pertamina  
**Tanggal penyusunan:** 6 Desember 2026  
**Status dokumen:** Draf teknis berdasarkan source code dan dokumentasi repository

> Lengkapi data penyusun dan sesuaikan format akademik dengan pedoman sekolah sebelum menyerahkan laporan.

## Ringkasan

BILIK (Basis Informasi & Literasi Islam Terpadu Kejuruan) adalah aplikasi web untuk mengelola katalog perpustakaan dan sirkulasi buku fisik SMK TI BAZMA. Aplikasi menggabungkan halaman katalog untuk warga dengan workspace operasional admin. Fitur yang tercatat pada aplikasi dan kontraknya mencakup pencarian buku, favorit, pengajuan peminjaman, antrean FIFO, pengelolaan pinjaman dan perpanjangan, denda, inventaris, notifikasi, serta audit log.

Repository menggunakan Next.js App Router sebagai aplikasi full-stack. Antarmuka dan API Route Handlers berada di folder `frontend/`; folder `backend/` saat ini hanya berisi `.gitkeep`. PostgreSQL menjadi basis data utama. Prisma mengelola model dan akses ORM, sedangkan driver `postgres` juga dipakai untuk query SQL langsung. Supabase dipakai untuk PostgreSQL terkelola dan sinyal Supabase Realtime. Aplikasi menyediakan Server-Sent Events (SSE) lokal serta polling cadangan untuk pembaruan data.

## 1. Identitas dan konteks proyek

| Elemen | Keterangan |
|---|---|
| Nama sistem | BILIK |
| Kepanjangan | Basis Informasi & Literasi Islam Terpadu Kejuruan |
| Mitra institusi | SMK TI BAZMA, Yayasan BAZMA Pertamina |
| Jenis aplikasi | Sistem informasi perpustakaan berbasis web |
| Ruang lingkup utama | Katalog dan sirkulasi koleksi buku fisik |
| Model pengguna | Warga, admin, dan admin master |
| Repository | `DI-One1/Perpustakaan` |
| URL deployment | Pengembang pernah menyebut `perpustakaan-bilik.vercel.app`; status deployment saat penyusunan laporan ini belum diperiksa langsung |

Repository menyediakan [`README.md`](./README.md), dokumentasi arsitektur di [`docs/`](./docs/README.md), kontrak API, spesifikasi desain, serta kode aplikasi di [`frontend/`](./frontend/).

## 2. Latar belakang dan tujuan

Perpustakaan sekolah mengelola koleksi fisik, data anggota, peminjaman, pengembalian, antrean, dan denda. BILIK menyediakan satu aplikasi untuk membantu warga menemukan koleksi dan mengajukan layanan, sekaligus membantu admin menangani operasional perpustakaan.

Tujuan pengembangan yang tercermin dalam spesifikasi proyek:

1. Menyajikan katalog dan pencarian buku melalui web.
2. Menyediakan informasi status koleksi serta fitur buku favorit.
3. Mencatat pengajuan peminjaman dan antrean buku.
4. Mendukung transaksi peminjaman, pengembalian, perpanjangan, dan denda.
5. Mengelola data buku, eksemplar, anggota, inventaris, dan audit operasional.
6. Menyediakan notifikasi dan sinkronisasi perubahan data.

Laporan ini menjelaskan implementasi yang terlihat pada repository. Laporan ini tidak mengklaim hasil pengukuran waktu layanan, peningkatan produktivitas, atau dampak kuantitatif karena hasil tersebut tidak tersedia dalam artefak proyek yang diperiksa.

## 3. Ruang lingkup

### Cakupan sistem

- Katalog, kategori, halaman detail buku, dan pencarian.
- Favorit, ulasan, dan rating buku.
- Akun pengguna, sesi, dan pembatasan akses berdasarkan peran.
- Pengajuan peminjaman daring dengan alokasi eksemplar fisik.
- Antrean buku dengan urutan FIFO.
- Peminjaman langsung dan klaim pengajuan melalui meja sirkulasi.
- Pengembalian, perpanjangan, denda, dan notifikasi.
- Pengelolaan buku, eksemplar, pengguna, pengaturan, dan laporan admin.
- Stock opname dan audit log sesuai modul dan skema proyek.

### Batasan yang dinyatakan dalam spesifikasi

Dokumen konsolidasi proyek menyebut fokus tahap awal pada satu institusi. Pembayaran denda melalui payment gateway, integrasi WhatsApp, notifikasi push, billing SaaS, dan operasi multi-tenant penuh belum ditetapkan sebagai bagian tahap awal. Karena itu, hal tersebut tidak dijelaskan sebagai fitur yang sudah tersedia.

## 4. Pengguna dan hak akses

Skema Prisma dan spesifikasi backend menetapkan tiga kode peran:

| Peran | Tanggung jawab |
|---|---|
| `warga` | Melihat katalog, mengelola favorit, mengajukan peminjaman, masuk antrean, mengelola profil, dan memantau pinjaman serta notifikasi |
| `admin` | Mengelola operasional, katalog, eksemplar, sirkulasi, denda, pengguna, pengaturan, stock opname, dan audit |
| `admin_master` | Memiliki hak admin dan kewenangan khusus untuk mengelola akun admin lain |

Backend memeriksa sesi dan peran. Penyembunyian menu di antarmuka bukan satu-satunya mekanisme otorisasi. Rincian kebijakan role tersedia di [`spesifikasi-backend.md`](./docs/01-arsitektur/spesifikasi-backend.md) dan [`workflow-peran-backend.md`](./docs/01-arsitektur/workflow-peran-backend.md).

## 5. Fitur dan alur bisnis

### Katalog dan favorit

Warga dapat menelusuri buku, membuka detail, dan menyimpan buku ke favorit. Halaman favorit tersedia pada route `/favorit` dan menggunakan API `/api/v1/favorit`.

### Pengajuan peminjaman

Spesifikasi bisnis menetapkan maksimal satu pinjaman aktif, satu pengajuan siap diambil, atau satu posisi antrean per warga. Pengajuan yang mendapatkan eksemplar berstatus `siap_diambil` dan memiliki batas pengambilan 24 jam.

### Antrean FIFO

Jika tidak ada eksemplar yang tersedia, warga dapat masuk antrean sesuai kelayakan. Saat eksemplar layak tersedia, sistem mempromosikan antrean terdepan menjadi pengajuan siap diambil. Kapasitas antrean mengikuti aturan pada [`aturan-bisnis.md`](./docs/01-arsitektur/aturan-bisnis.md): maksimal 3 antrean untuk koleksi 1 sampai 5 eksemplar, dan maksimal 5 antrean untuk koleksi yang lebih besar.

### Sirkulasi dan pinjaman

Admin menangani klaim pengajuan daring atau peminjaman langsung di meja sirkulasi. Transaksi menghubungkan anggota dengan eksemplar fisik yang memiliki barcode. Pengembalian memperbarui status pinjaman dan eksemplar.

### Perpanjangan dan denda

Warga dapat mengajukan perpanjangan dengan alasan. Admin memproses pengajuan tersebut. Aturan bisnis menetapkan denda keterlambatan Rp500 per hari kalender dan pelunasan manual di meja petugas untuk lingkup V1.

### Inventaris dan audit

Modul admin mencakup pengelolaan eksemplar dan stock opname. Skema menyediakan entitas `OpnameSesi`, `OpnameDetail`, dan `LogAudit` untuk mendukung pencatatan proses inventaris serta perubahan operasional.

## 6. Arsitektur aplikasi

```text
Browser
  -> Next.js App Router dan komponen React
  -> Next.js API Route Handlers pada /api/v1
  -> modul server, domain, autentikasi, dan validasi
  -> Prisma Client dan driver PostgreSQL
  -> PostgreSQL, dapat disediakan oleh Supabase atau Docker lokal

Sinkronisasi perubahan:
  Supabase Realtime Broadcast lintas instance
  + SSE lokal untuk koneksi pada instance yang sama
  + polling cadangan pada klien
```

Implementasi aplikasi aktif berada di [`frontend/src/app/`](./frontend/src/app/) dan logika server berada di [`frontend/src/server/`](./frontend/src/server/). Tidak ditemukan server backend terpisah di folder `backend/`.

## 7. Teknologi dan perangkat pengembangan

Versi berikut diambil dari manifest `frontend/package.json`. Rentang versi yang menggunakan `^` mengikuti deklarasi package, bukan klaim versi runtime yang pasti terpasang.

| Teknologi | Versi/deklarasi | Penggunaan |
|---|---:|---|
| Next.js | `16.4.6` | App Router, rendering halaman, API Route Handlers |
| React dan React DOM | `19.3.0` | Komponen antarmuka |
| TypeScript | `5.9.3` | Bahasa frontend dan backend Node.js |
| Tailwind CSS | `4.3.3` | Utilitas styling dan token antarmuka |
| Radix UI | Berbagai versi | Primitive untuk dialog, dropdown, popover, tabs, dan avatar |
| Lucide React | `1.76.0` | Ikon antarmuka |
| Prisma ORM dan Prisma Client | Prisma `^6.19.3` | Skema PostgreSQL dan akses data melalui ORM |
| `postgres` | `4.1.1` | Driver PostgreSQL untuk query SQL langsung |
| Supabase JS | `^2.120.0` | Kanal Realtime Broadcast |
| bcryptjs | `^3.0.3` | Hash kata sandi pada proses seed dan autentikasi |
| Zod | `4.6.7` | Validasi data bertipe |
| OpenAPI TypeScript | `7.13.0` | Generate tipe TypeScript dari kontrak OpenAPI |
| openapi-fetch | `0.17.0` | Klien fetch bertipe berdasarkan API |
| next-intl | `4.15.1` | Pengaturan locale dan pesan `id` serta `en` |
| Embla Carousel React | `8.6.0` | Komponen carousel |
| Vitest | `5.1.1` | Unit test |
| Playwright | `1.65.1` | End-to-end test berbasis browser |
| axe-core Playwright | `4.14.0` | Pemindaian aksesibilitas pada end-to-end test |
| ESLint | `9.21.0` | Pemeriksaan kualitas kode |
| Prettier | `3.10.1` | Format kode |
| dbmate | `2.38.1` | Tool migrasi yang tersedia pada package dan dokumentasi root |
| PostgreSQL Docker image | `postgres:17-alpine` | Basis data lokal untuk pengembangan terisolasi |

Perangkat dan layanan pendukung yang tercatat:

- npm menjalankan script root dan frontend.
- Docker Compose dapat menjalankan PostgreSQL lokal.
- Git dan GitHub menyimpan repository proyek.
- Supabase menyediakan database cloud dan layanan Realtime.
- Vercel disebut sebagai target deployment oleh pengembang. Pengaturan project Vercel tidak disimpan dalam source code yang diperiksa.
- VS Code menjadi workspace pengembangan pada lingkungan proyek ini.

## 8. Struktur repository

| Lokasi | Isi |
|---|---|
| `frontend/src/app/` | Halaman, layout, dan API Route Handlers Next.js |
| `frontend/src/components/` | Komponen katalog, profil, admin, layout, dan UI |
| `frontend/src/server/` | Autentikasi, akses data, realtime, dan logika domain |
| `frontend/prisma/schema.prisma` | Model relasional dan enum PostgreSQL |
| `frontend/prisma/seed.ts` | Seed awal untuk kebijakan, pengguna, buku, dan eksemplar |
| `frontend/e2e/` | End-to-end test Playwright |
| `docs/01-arsitektur/` | Konsolidasi, aturan bisnis, workflow, dan spesifikasi backend |
| `docs/02-api/` | Kontrak API OpenAPI dan panduan API |
| `docs/03-desain/` | Design system, token, dan panduan aset |
| `infra/` | Konfigurasi infrastruktur pengembangan lokal |
| `scripts/` | Script pemeriksaan pendukung proyek |
| `backend/` | Saat ini hanya berisi `.gitkeep`; bukan server backend aktif |

## 9. Basis data

Database menggunakan PostgreSQL. Prisma mendeklarasikan datasource PostgreSQL melalui `DATABASE_URL` dan `DIRECT_URL`. Model utama dalam [`schema.prisma`](./frontend/prisma/schema.prisma) meliputi:

`Pengguna`, `Sesi`, `Kategori`, `Buku`, `Eksemplar`, `Reservasi`, `Pinjaman`, `AjuanPerpanjangan`, `Denda`, `Favorit`, `Ulasan`, `Notifikasi`, `OpnameSesi`, `OpnameDetail`, `KebijakanSistem`, `LogAudit`, `CatatanAdmin`, dan `KunjunganTamu`.

Skema juga mendefinisikan enum untuk peran, status blokir, status eksemplar, jenis dan status reservasi, status pinjaman, perpanjangan, denda, serta stock opname. Nama status dan payload mengikuti Bahasa Indonesia sesuai [`penamaan-dan-bahasa.md`](./docs/01-arsitektur/penamaan-dan-bahasa.md).

### Pengelolaan skema

Repository saat ini menyediakan lebih dari satu jalur sinkronisasi:

- `npm --prefix frontend run db:up` menjalankan `prisma db push`.
- Script root `db:up` menjalankan dbmate terhadap `infra/db/migrations` dan `infra/db/schema.sql`.
- Dokumen basis data dan deployment menjelaskan alur dbmate, sedangkan README frontend menjelaskan Prisma.

Tim perlu menetapkan satu alur migrasi produksi dan memastikan file migrasi serta skema yang digunakan sesuai dengan database Vercel/Supabase. Jalankan perintah database hanya setelah memastikan `DATABASE_URL` mengarah ke database yang benar.

## 10. API

Kontrak API ada di [`docs/02-api/openapi.yaml`](./docs/02-api/openapi.yaml), berformat OpenAPI `3.1.0`, dengan base path `/api/v1`. Tipe API dapat dibuat menggunakan `npm --prefix frontend run api:types`.

Route Handlers yang ditemukan dikelompokkan ke dalam:

- Autentikasi dan sesi.
- Katalog, buku, dan favorit.
- Reservasi, antrean, serta pembatalan.
- Pinjaman dan perpanjangan.
- Notifikasi dan profil.
- Operasi admin untuk pengguna, buku, eksemplar, sirkulasi, denda, laporan, audit, pengaturan, dan opname.
- Stream realtime serta cron harian.

Dokumentasi kontrak menetapkan format error `application/problem+json` dan pemeriksaan sesi serta role pada endpoint yang memerlukan autentikasi.

## 11. Autentikasi, keamanan, dan akses

Implementasi sesi menggunakan cookie `bilik_session` dengan atribut `httpOnly`, `sameSite: "lax"`, dan `secure` pada production. Token sesi disimpan pada tabel `sesi`, memiliki kedaluwarsa tujuh hari, dan dihubungkan dengan pengguna serta konteks peran.

Backend menyediakan pemeriksaan admin dan admin master. Kata sandi diproses dengan bcryptjs. Aplikasi memisahkan konfigurasi Supabase browser yang publishable dari `SUPABASE_SERVICE_ROLE_KEY` yang hanya dibaca kode server untuk broadcast. Nilai rahasia tidak dicantumkan dalam laporan ini.

Langkah operasional keamanan:

1. Simpan database URL, service role key, cron secret, dan password seed pada environment secret manager, bukan repository.
2. Jangan menggunakan akun dan password seed untuk produksi.
3. Pastikan policy RLS sesuai dengan peran koneksi database jika RLS diaktifkan.
4. Batasi kredensial database berdasarkan kebutuhan aplikasi dan environment.
5. Tinjau akses route admin melalui pengujian autentikasi dan role.

## 12. Sinkronisasi realtime

Hook `useRealtimeSync` menggunakan tiga jalur:

1. Supabase Realtime Broadcast untuk sinyal lintas instance serverless.
2. SSE pada `/api/v1/realtime/stream` untuk komunikasi pada instance yang sama.
3. Polling cadangan ketika kanal tidak tersambung.

Payload broadcast hanya membawa sinyal perubahan, bukan baris database atau PII. Hook juga mendeduplikasi event, melakukan sinkronisasi ulang saat tab aktif, dan menyediakan interval polling cadangan.

## 13. Antarmuka dan responsivitas

Frontend memakai token warna dari `globals.css`, font Plus Jakarta Sans, Next Image, komponen Radix UI, serta ikon Lucide. Design system menetapkan cover buku berasio 2:3 dan avatar berasio 1:1.

Navigasi warga mencakup beranda, pencarian, favorit, profil, serta halaman transaksi yang dapat dibuka dari halaman terkait. Navigasi bawah khusus mobile menggunakan tautan berlabel dan target sentuh minimum 44 piksel. Footer desktop ditampilkan pada breakpoint yang ditetapkan oleh komponen layout.

Locale yang didukung oleh konfigurasi `next-intl` adalah `id` dan `en`, dengan Bahasa Indonesia sebagai default.

## 14. Pengujian dan pemeriksaan kualitas

Repository menyediakan:

- Unit test Vitest untuk domain kelayakan dan reservasi.
- End-to-end test Playwright untuk alur pengajuan/antrean serta pemeriksaan aksesibilitas dan gambar.
- axe-core untuk pemindaian WCAG pada beberapa halaman.
- ESLint dan TypeScript typecheck.
- Script pemeriksaan kontras warna.

Perintah utama:

```powershell
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run test
npm --prefix frontend run e2e
npm --prefix frontend run build
npm --prefix frontend run check:contrast
```

Hasil pemeriksaan source saat laporan ini disusun:

| Pemeriksaan | Hasil |
|---|---|
| TypeScript typecheck | Lulus tanpa error |
| ESLint | 0 error dan 3 warning unused import pada file admin/sirkulasi, admin-topbar, dan user-nav |
| Unit test Vitest | 2 file lulus, 9 dari 9 tes lulus |
| Next.js production build | Lulus dengan Next.js 16.4.6 dan Turbopack |
| Uji navigasi mobile | Pada viewport 390 × 844, navigasi menampilkan Beranda, Pencarian, Favorit, Profil. Tiap tautan memiliki tinggi 48 piksel. Klik Favorit membuka `/favorit` dan menandainya sebagai halaman aktif |

End-to-end test Playwright penuh dan pemeriksaan kontras tidak dijalankan dalam validasi ini. Warning ESLint tidak berasal dari file navigasi mobile yang diubah.

## 15. Menjalankan aplikasi lokal

1. Pasang versi Node.js yang kompatibel dengan Next.js dan install dependency dari folder frontend.
2. Siapkan PostgreSQL lokal dengan Docker Compose atau database Supabase development.
3. Atur environment variable di `frontend/.env` tanpa memasukkan file itu ke Git.
4. Generate Prisma Client dan sinkronkan skema sesuai jalur migrasi yang disepakati.
5. Jalankan aplikasi dan tes.

```powershell
npm --prefix frontend install
docker compose -f infra/docker-compose.dev.yml up -d
npm --prefix frontend run db:generate
npm --prefix frontend run db:up
npm --prefix frontend run dev
```

Root `package.json` juga menyediakan wrapper untuk `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `e2e`, dan operasi database.

## 16. Environment variable

Berikut nama konfigurasi yang ditemukan pada kode, Prisma schema, dan file contoh. Laporan ini hanya mencantumkan nama, bukan nilai:

| Nama | Kegunaan yang terlihat |
|---|---|
| `DATABASE_URL` | Koneksi PostgreSQL utama |
| `DIRECT_URL` | Koneksi langsung yang dideklarasikan pada Prisma datasource |
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase untuk realtime |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Kunci publishable untuk klien browser Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Kunci server untuk Supabase Realtime Broadcast |
| `CRON_SECRET` | Validasi endpoint cron harian |
| `INITIAL_ACCOUNT_PASSWORD` | Password yang digunakan oleh seed awal |
| `NEXT_PUBLIC_ASSET_BASE_URL` | Basis URL aset gambar |
| `NEXT_PUBLIC_APP_URL` | Tersedia pada template environment |
| `SESSION_SECRET` | Tersedia pada template environment; penggunaan langsung tidak ditemukan pada pemeriksaan kode |
| `PORT` | Tersedia pada template root |
| `TZ` | Tersedia pada template environment |

Ada perbedaan antara konfigurasi yang dibaca kode dan template `.env.example`: beberapa kunci Supabase, `CRON_SECRET`, `INITIAL_ACCOUNT_PASSWORD`, serta `DIRECT_URL` belum tercantum pada template yang diperiksa. Sebelum deployment atau seed, tim perlu menyelaraskan daftar variabel dan mengisi nilainya di environment yang benar.

## 17. Deployment dan operasi

Pengembang menyampaikan bahwa aplikasi pernah dipasang pada Vercel dengan domain `perpustakaan-bilik.vercel.app`. Saya belum memeriksa dashboard Vercel atau deployment aktif, sehingga laporan ini tidak menyatakan domain tersebut sedang beroperasi.

Sebelum rilis:

- Set root directory Vercel ke `frontend/` atau gunakan konfigurasi build yang setara.
- Atur seluruh environment variable production pada Vercel.
- Hubungkan PostgreSQL production dan verifikasi koneksi pooled serta direct.
- Pastikan schema deployment mengikuti mekanisme migrasi yang disepakati.
- Konfigurasikan schedule cron di platform bila endpoint `cron/harian` dipakai berkala.
- Uji login, katalog, favorit, pengajuan, antrean, sirkulasi, notifikasi, dan akses admin setelah deploy.
- Pastikan backup dan prosedur restore database tersedia.

File [`docs/04-operasional/deploy-dan-backup.md`](./docs/04-operasional/deploy-dan-backup.md) saat diperiksa hanya berisi judul, sehingga prosedur deployment dan backup perlu dilengkapi. Repository juga tidak menunjukkan konfigurasi `vercel.json` atau workflow GitHub Actions pada pemeriksaan ini; pengaturan di dashboard eksternal mungkin tetap ada.

## 18. Catatan teknis dan pekerjaan lanjutan

1. Satukan alur migrasi database antara Prisma `db push` dan dbmate agar deployment dapat diulang dan ditinjau dengan aman.
2. Lengkapi template environment dengan semua nama variabel yang memang diperlukan, tanpa mengisi kredensial rahasia.
3. Pastikan `DIRECT_URL` disediakan sesuai Prisma datasource pada semua environment yang memerlukannya.
4. Lengkapi prosedur Vercel, cron, backup, dan restore pada dokumentasi operasional.
5. Tambahkan pemeriksaan CI untuk typecheck, lint, unit test, dan build bila tim menginginkan validasi otomatis pada setiap perubahan.
6. Catat pengujian browser dan pengukuran performa dengan environment serta metode yang jelas. Jangan mencantumkan angka latensi atau Core Web Vitals tanpa pengukuran.
7. Validasi RLS dan hak database terhadap konfigurasi Supabase yang benar-benar digunakan.
8. Periksa kembali status seluruh fitur terhadap acceptance criteria sebelum laporan akademik final.

## 19. Kesimpulan

BILIK dibangun sebagai aplikasi full-stack Next.js untuk menghubungkan pengalaman warga dengan operasional perpustakaan. Source code mencakup katalog, fitur warga, layanan sirkulasi, modul admin, skema PostgreSQL, kontrak OpenAPI, serta mekanisme realtime dan pengujian. Sebelum laporan final diserahkan, penyusun perlu melengkapi identitas akademik, mencatat hasil tes terbaru, mengonfirmasi status deployment, dan menyelaraskan dokumentasi environment serta migrasi database.

## Referensi proyek

- [README proyek](./README.md)
- [Pusat dokumentasi](./docs/README.md)
- [Konsolidasi konsep BILIK](./docs/01-arsitektur/konsolidasi-bilik.md)
- [Aturan bisnis](./docs/01-arsitektur/aturan-bisnis.md)
- [Spesifikasi backend](./docs/01-arsitektur/spesifikasi-backend.md)
- [Standar penamaan dan bahasa](./docs/01-arsitektur/penamaan-dan-bahasa.md)
- [Panduan basis data](./docs/01-arsitektur/panduan-basis-data.md)
- [Kontrak API](./docs/02-api/README.md) dan [OpenAPI](./docs/02-api/openapi.yaml)
- [Design system](./docs/03-desain/DESIGN_SYSTEM.md)
- [Skema Prisma](./frontend/prisma/schema.prisma)
- [Manifest frontend](./frontend/package.json)
