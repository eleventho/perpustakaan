# Laporan Audit Teknis BILIK

Tanggal audit: 5 Desember 2026  
Jenis audit: statis, read-only; tidak ada perubahan source, migrasi, atau penghapusan.  
Cakupan utama: frontend/src, frontend/prisma, docs, skrip, kontrak API, dan konfigurasi frontend.

## A. Ringkasan Eksekutif

BILIK memiliki fondasi yang cukup baik: TypeScript strict, Prisma schema dengan relasi, autentikasi cookie httpOnly, guard admin, transaksi serializable pada sejumlah mutasi sirkulasi, pagination untuk beberapa daftar, cache katalog, dan sinkronisasi realtime. Pemeriksaan lokal menunjukkan typecheck lulus, 9 unit test lulus, lint tanpa error, dan skrip kontras lulus.

Kesiapan belum merata. Temuan utama:

1. **High - pengembalian tidak mengirim event realtime ke pemilik pinjaman.** Status DB menjadi selesai, tetapi event tidak memuat pengguna_id; kanal warga hanya meneruskan event miliknya. Ini cocok dengan gejala antrean tetap menganggap ada pinjaman aktif sampai state diperbarui.
2. **High - halaman detail membuat keputusan dari snapshot sesi klien.** Guard memakai user.pinjaman_aktif; endpoint sesi menghitung status baru dari DB, tetapi event pengembalian tidak memicu refresh pemilik.
3. **High - ada backend reservasi legacy berbasis SQL mentah yang kontraknya bertentangan dengan Prisma schema.** Unit test yang tersedia menguji modul legacy, bukan endpoint Prisma yang aktif.
4. **High - data profil beberapa tab digabung dalam satu endpoint dan seluruh riwayat tidak dipaginasi.** Perhitungan posisi antrean menambah query per antrean.
5. **High - katalog memuat seluruh katalog serta relasi untuk menghitung agregat di Node.** Pagination di hasil tidak mencegah full-catalog fetch pada cache miss.
6. **High - indeks schema tidak mencakup sejumlah pola query transaksi utama.** Reservasi dan denda tidak memiliki indeks eksplisit; indeks pinjaman tidak mencakup pencarian pemilik-status.
7. **Medium - checker kontras memakai palet lain, bukan token CSS aktual.** Hasil lulus tidak memverifikasi warna yang dipakai UI.

Audit statis ini tidak membuktikan data produksi rusak dan tidak mengevaluasi query plan produksi. Database runtime, environment secrets, beban concurrency, serta tampilan browser tidak diuji.

## B. Cakupan Audit

### Diperiksa

- Inventaris 174 file dalam frontend/src, frontend/prisma, dan docs; ditemukan 39 route API.
- Dokumentasi aturan bisnis, spesifikasi backend, penamaan, API/OpenAPI, design system, token desain, dan AGENTS.
- Seluruh Prisma schema dan file SQL setup di frontend/prisma.
- Jalur autentikasi/sesi, pinjam, antre, pengembalian, event realtime, profil, katalog, serta sejumlah operasi admin.
- Pencarian statis guard, transaksi, query, istilah/status lama, warna, elemen gambar, dan pola API/React.
- Perintah typecheck, lint, test, dan check:contrast.

### Belum dapat dipastikan

- Database Supabase aktual dan EXPLAIN/EXPLAIN ANALYZE tidak dijalankan. Tidak ada database staging read-only yang terkonfirmasi; evaluasi indeks/query di sini berdasarkan schema dan kode.
- Statistik row, indeks manual, constraint remote, RLS, migrasi remote, dan data produksi tidak diperiksa.
- File .env, kredensial, konfigurasi deployment, dan respons layanan tidak dibaca.
- Browser/device/axe e2e, load test, fuzzing, dan penetration test tidak dijalankan.
- Working tree sudah berisi modifikasi UI/dokumen serta aset yang berubah sebelum audit. Keadaan itu dipertahankan; laporan ini file baru untuk tugas audit.

## C. Daftar Temuan Audit

### A-01 - Event pengembalian tidak menarget pemilik pinjaman

- **Kategori / prioritas:** Business logic, realtime / High
- **Lokasi:** frontend/src/app/api/v1/admin/sirkulasi/pengembalian/route.ts:82-83,151-155; frontend/src/server/realtime.ts:48-56,68-90; frontend/src/app/api/v1/realtime/stream/route.ts:54-61; frontend/src/lib/use-realtime-sync.ts:67-70,102-108; frontend/src/app/(warga)/profil/page.tsx:218-226
- **Bukti:** pinjaman diperbarui beserta tanggal kembali. Event pinjaman, reservasi, dan denda setelah transaksi dikirim tanpa pengguna_id. SSE warga hanya meneruskan topik pribadi bila ev.pengguna_id sama dengan userId. Broadcast per warga juga hanya dibuat jika payload.pengguna_id tersedia.
- **Akar penyebab:** event pengembalian tidak membawa pemilik, tidak seperti event konfirmasi pinjam.
- **Dampak:** pemilik tidak mendapat invalidasi lintas instance maupun SSE lokal. State profil/sesi dapat tertinggal; polling 45 detik bukan jaminan sinkron segera.
- **Rekomendasi:** bawa ID pemilik dari hasil transaksi dan sertakan pada event pribadi setelah commit. Pertahankan refresh/reconnect/polling sebagai fallback. Uji lintas pengguna dan instance.
- **Kompleksitas:** S-M.

### A-02 - Guard detail buku memakai snapshot sesi yang dapat basi

- **Kategori / prioritas:** Business logic, client state / High
- **Lokasi:** frontend/src/app/(public)/buku/[id]/page.tsx:212-238; frontend/src/app/api/v1/auth/sesi/route.ts:14-18,77; pengembalian route.ts:151-155
- **Bukti:** handleActionClick menolak aksi dari user.pinjaman_aktif atau user.reservasi_aktif. Endpoint sesi menghitung ulang pinjaman aktif dari DB. Event pengembalian tidak menarget pemilik (A-01).
- **Akar penyebab:** keputusan UX bergantung pada snapshot auth context yang tidak selalu direfresh ketika DB berubah.
- **Dampak:** pengguna bisa tertahan di UI walau pinjaman sudah selesai. API antre aktif memfilter status aktif/terlambat, jadi kode menunjukkan indikasi kuat stale client state, bukan bukti query server salah setelah commit.
- **Rekomendasi:** perbaiki event invalidasi dan refresh session. Jika API merespons konflik, refresh session sebelum menampilkan pesan final. Validasi server tetap otoritatif.
- **Kompleksitas:** S-M.

### A-03 - Modul domain reservasi legacy memakai kontrak DB yang bertentangan

- **Kategori / prioritas:** Arsitektur, business logic / High
- **Lokasi:** frontend/src/server/domain/kelayakan.ts:14-25,90-104; frontend/src/server/domain/reservasi.ts:24-31,80-93; frontend/src/server/domain/sirkulasi.ts; frontend/src/server/db.ts:1-25; bandingkan frontend/prisma/schema.prisma:82-130,161-217
- **Bukti:** domain legacy memakai pengguna.nama, is_blocked, blocked_until, status dibooking, kode_booking, tabel pengaturan, serta client postgres. Schema aktif memakai nama_lengkap, status_blokir, blokir_hingga, direservasi, kode_reservasi, KebijakanSistem, dan Prisma. Import search menunjukkan domain legacy hanya dipakai sesama modul legacy dan unit test legacy; API aktif memakai Prisma.
- **Akar penyebab:** implementasi lama belum dipensiunkan setelah jalur API berpindah.
- **Dampak:** pengembang dapat memilih jalur yang tidak kompatibel; aturan/status dan query berbeda. Bila disambungkan kembali, query berpotensi gagal atau transisi status tidak cocok.
- **Rekomendasi:** beri batas deprecated yang tegas dan jangan sambungkan ke route aktif. Selaraskan test ke API Prisma. Penghapusan/refactor dilakukan dalam perubahan terpisah.
- **Kompleksitas:** M.

### A-04 - Test transaksi aktif tidak menguji endpoint Prisma

- **Kategori / prioritas:** Reliability, testing / High
- **Lokasi:** frontend/src/server/domain/__tests__/kelayakan.test.ts; frontend/src/server/domain/__tests__/reservasi.test.ts; API aktif reservasi/antre/route.ts:47-110, reservasi/pengajuan/route.ts:48-142, admin/sirkulasi/pengembalian/route.ts:26-139
- **Bukti:** hanya dua file test yang mengimpor domain SQL legacy; mock memakai any. Vitest melaporkan 2 file/9 test. Tidak ada integration test untuk API Prisma, return lalu antre, rollback, maupun konflik serializable.
- **Akar penyebab:** suite test tidak mengikuti jalur implementasi produksi.
- **Dampak:** hasil test hijau tidak membuktikan kelayakan, promosi FIFO, status selesai, atau race pada endpoint aktif.
- **Rekomendasi:** buat test integration pada database disposable mencakup pengajuan/antre/pengembalian/promosi/cancel/expiry, konflik bersamaan, status akhir, dan publikasi event pemilik.
- **Kompleksitas:** M-L.

### A-05 - Profil mengambil seluruh riwayat lewat satu paket data

- **Kategori / prioritas:** Frontend performance, API / High
- **Lokasi:** frontend/src/app/(warga)/profil/page.tsx:53-55,73-185,203-226; frontend/src/app/api/v1/pinjaman/saya/route.ts:16-99
- **Bukti:** Dashboard, Peminjaman, dan Antrean memanggil fetchPinjamanData yang sama. Endpoint menjalankan empat findMany tanpa take/cursor untuk seluruh pinjaman, reservasi, denda, dan perpanjangan. Favorit saja yang dipisahkan dan lazy.
- **Akar penyebab:** satu read model gabungan menyuplai tab berbeda dan mengambil histori lengkap.
- **Dampak:** waktu, ukuran response, mapping, dan memori bertambah bersama histori. Dashboard menunggu data yang mungkin tidak diperlukan.
- **Rekomendasi:** pisahkan summary dashboard dan endpoint per kebutuhan tab; pagination cursor untuk riwayat. Terapkan cache/invalidation terukur dan batalkan request yang tidak lagi relevan.
- **Kompleksitas:** M-L.

### A-06 - Posisi antrean menjalankan query count per antrean

- **Kategori / prioritas:** Database performance, algoritma / Medium
- **Lokasi:** frontend/src/app/api/v1/pinjaman/saya/route.ts:100-113
- **Bukti:** setiap antrean menunggu menjalankan satu prisma.reservasi.count berdasarkan buku, jenis/status, dan created_at.
- **Akar penyebab:** posisi dihitung per baris melalui query terpisah.
- **Dampak:** hingga N query tambahan per request; paralelisme mengurangi waktu serial tetapi menambah tekanan pool dan DB. Indeks untuk filter tersebut juga tidak tampak pada schema.
- **Rekomendasi:** hitung hanya untuk tab Antrean dan gunakan window function/batch aggregation yang ekuivalen FIFO. Jika posisi disimpan, mutakhirkan atomik dan sediakan rekonsiliasi.
- **Kompleksitas:** M.

### A-07 - Cache katalog memuat semua buku dan seluruh relasi agregat

- **Kategori / prioritas:** Backend/database performance / High
- **Lokasi:** frontend/src/server/catalog.ts:5-42,44-78,160-218
- **Bukti:** cache memanggil buku.findMany tanpa pagination dengan semua eksemplar, rating, dan antrean; agregat dihitung di Node. getPaginatedCatalog membatasi hasil halaman, tetapi juga memanggil cache katalog penuh dan meng-query relasi untuk halaman.
- **Akar penyebab:** agregat kartu dihitung dari semua row relasi, bukan query ringkasan terbatas.
- **Dampak:** biaya cache miss, memori, serialisasi, dan transfer membesar seiring koleksi. Pagination tidak menghindari fetch penuh melalui cache.
- **Rekomendasi:** query agregat terukur per halaman; pisahkan kebutuhan home dan search; jangan panggil cache full-catalog pada jalur paginated bila tidak diperlukan. Verifikasi dengan benchmark/plan staging.
- **Kompleksitas:** M-L.

### A-08 - Indeks schema tidak mencakup beberapa filter transaksi utama

- **Kategori / prioritas:** Database scalability / High
- **Lokasi:** frontend/prisma/schema.prisma:117-128,178-217,241-255,285-298; pola query pada A-05/A-06 dan API antre/pengajuan
- **Bukti:** Sesi tidak mendefinisikan indeks kedaluwarsa_pada; Reservasi dan Denda tidak memiliki @@index; Pinjaman hanya mengindeks tanggal dan status+tanggal, bukan pengguna_id+status atau eksemplar_id+status. Query aktif rutin mencari berdasarkan kombinasi tersebut.
- **Akar penyebab:** indeks yang ada belum tampak disesuaikan dengan filter dan sort route aktif.
- **Dampak:** risiko scan lebih luas dan FK update/delete mahal saat data meningkat. Ini bukan kesimpulan plan produksi.
- **Rekomendasi:** pada staging dengan data representatif, jalankan EXPLAIN ANALYZE BUFFERS untuk query utama. Evaluasi kandidat indeks berdasarkan plan, kardinalitas, dan biaya write; jangan menambah indeks sebelum bukti.
- **Kompleksitas:** M.

### A-09 - Konflik transaksi serializable tidak memiliki retry terukur

- **Kategori / prioritas:** Reliability, concurrency / Medium
- **Lokasi:** reservasi/antre/route.ts:47-110,130; reservasi/pengajuan/route.ts:48-142,162; admin/sirkulasi/konfirmasi-pinjam/route.ts:49-142,162; admin/sirkulasi/pengembalian/route.ts:50-139,163
- **Bukti:** transaksi memakai Serializable dan konflik dikembalikan sebagai 409. Tidak tampak retry terbatasi. Pengajuan memilih eksemplar dengan findFirst lalu update.
- **Akar penyebab:** isolasi menjaga correctness, tetapi retry/idempotensi serta strategi klaim eksemplar belum eksplisit.
- **Dampak:** saat burst, konflik transient dapat terlihat sebagai kegagalan; tidak ada bukti kode ini saat ini mengizinkan double commit.
- **Rekomendasi:** ukur P2034, terapkan retry terbatas berjitter untuk operasi idempoten, dan pertimbangkan conditional update/locking untuk klaim copy.
- **Kompleksitas:** M-L.

### A-10 - Checker kontras menguji palet yang bukan token aktual

- **Kategori / prioritas:** UI/UX, accessibility / Medium
- **Lokasi:** scripts/check-contrast.ts:45-70; frontend/src/app/globals.css:10-35; docs/03-desain/design-tokens.md:26-36,75-80
- **Bukti:** checker memakai foreground #1A1F27, background #F7F8FA, primary #0072C6, dan palet lain. CSS memakai foreground #0A0A0A, background #FFFFFF, primary #132B6D, muted #737373. Checker lulus untuk pasangan hardcoded, bukan token tersebut.
- **Akar penyebab:** nilai test terpisah dari sumber design token.
- **Dampak:** regresi token aktual dapat lolos; status “lulus WCAG” tidak mencakup seluruh UI, dark mode, atau state.
- **Rekomendasi:** gunakan sumber token tunggal dan tes pasangan foreground/background nyata, termasuk focus/disabled/dark. Tambahkan axe/browser untuk komponen nyata.
- **Kompleksitas:** S-M.

### A-11 - Vocabulary booking masih menembus tipe, UI, dan kontrak

- **Kategori / prioritas:** Konsistensi arsitektur/API / Medium
- **Lokasi:** frontend/src/app/(warga)/profil/page.tsx:160-161; frontend/src/types/profile.ts:31-32; frontend/src/app/(public)/buku/[id]/page.tsx:76,212,255-277; frontend/src/lib/api/schema.d.ts:136-221,546-580; frontend/src/components/ui/badge.tsx:24
- **Bukti:** model aktif memakai Reservasi, kode_reservasi, direservasi, tetapi mapper/type/detail UI masih membuat jenis booking/kode_booking dan OpenAPI hasil generate memuat istilah lama. Standar proyek melarang istilah ini pada implementasi baru.
- **Akar penyebab:** adapter lama dan kontrak belum dimigrasikan bersama.
- **Dampak:** vocabulary ganda memperumit pemeliharaan dan membuka peluang salah mapping status.
- **Rekomendasi:** migrasi nama secara kompatibel sampai DTO/OpenAPI/preferensi; jangan mengganti kontrak eksternal tanpa deprecation/versioning.
- **Kompleksitas:** M-L.

### A-12 - Session lookup mengambil seluruh row pengguna termasuk password_hash

- **Kategori / prioritas:** Security, data minimization / Medium
- **Lokasi:** frontend/src/server/auth.ts:33-45; frontend/prisma/schema.prisma:82-115
- **Bukti:** sesi memuat pengguna dengan include penuh, sehingga object membawa password_hash.
- **Akar penyebab:** include penuh dipakai alih-alih select allowlist.
- **Dampak:** hash tersebar lebih jauh di memori/object graph; tidak ditemukan bukti hash dikirim melalui response jalur ini.
- **Rekomendasi:** select kolom minimum dan bentuk DTO session aman. Cookie httpOnly/sameSite sudah terlihat dikonfigurasi.
- **Kompleksitas:** S.

### A-13 - Route login tidak memperlihatkan pembatasan percobaan

- **Kategori / prioritas:** Security / Medium
- **Lokasi:** frontend/src/app/api/v1/auth/masuk/route.ts:14-62
- **Bukti:** route memvalidasi, query pengguna, compare bcrypt, dan memberi pesan kredensial generik; tidak ada rate limiter/backoff di dalam route. Pencarian source tidak menemukan limiter aktif.
- **Akar penyebab:** pembatasan percobaan tidak tampak pada lapisan aplikasi yang diaudit.
- **Dampak:** brute force dan beban CPU bcrypt mungkin terjadi. Rate limit reverse proxy/provider eksternal tidak dapat diperiksa.
- **Rekomendasi:** rate limit terdistribusi per IP dan identitas akun ternormalisasi, backoff, monitoring; hindari Map in-memory untuk serverless.
- **Kompleksitas:** M.

### A-14 - Gagal fetch profil dapat terlihat seperti data kosong

- **Kategori / prioritas:** UX/reliability / Medium
- **Lokasi:** frontend/src/app/(warga)/profil/page.tsx:73-185,187-201
- **Bukti:** jika response non-ok, mapping dilewati dan finally mematikan loading tanpa error state. Pola favorit juga hanya menangani ok/finally.
- **Akar penyebab:** loading/data dimodelkan tanpa state error eksplisit.
- **Dampak:** “gagal memuat” sulit dibedakan dari “belum ada transaksi”.
- **Rekomendasi:** state success/empty/error berbeda, retry eksplisit, dan pertahankan data lama saat refresh gagal.
- **Kompleksitas:** S.

### A-15 - Nilai total antrean di UI konstan

- **Kategori / prioritas:** Data correctness/UI / Low
- **Lokasi:** frontend/src/app/(warga)/profil/page.tsx:156-161
- **Bukti:** posisi antrean dipetakan dari API tetapi total_antrean selalu 3; endpoint tidak mengirim total.
- **Akar penyebab:** nilai statis tertinggal di mapper produksi.
- **Dampak:** tampilan “n dari 3” bisa salah.
- **Rekomendasi:** hitung/kirim total dari query batch atau hilangkan total yang tidak diketahui.
- **Kompleksitas:** S.

### A-16 - Profiler menjumlah elapsed query paralel sebagai durasi DB

- **Kategori / prioritas:** Observability / Low
- **Lokasi:** frontend/src/server/perf.ts:15-40
- **Bukti:** json menjumlah durasi tiap query. Untuk Promise.all, jumlah itu dapat lebih besar dari wall time. markAuthDone menerima argumen sinceStart tetapi selalu menghitung dari start request.
- **Akar penyebab:** total kerja query dan durasi kritis request tidak dibedakan.
- **Dampak:** log db dapat disalahartikan sebagai waktu tunggu pengguna.
- **Rekomendasi:** pisahkan metrik db_work_ms dan db_wall_ms, serta hitung auth dari timestamp yang tepat atau hilangkan argumen.
- **Kompleksitas:** S.

## D. Analisis Performa

### Frontend
- Favorit sudah lazy; Dashboard/Peminjaman/Antrean masih menggunakan request gabungan (A-05).
- Profil tidak membatalkan request lama saat navigasi tab. Ini risiko bandwidth, bukan bug data yang terbukti.
- Katalog menggunakan cursor tetapi masih membawa relasi agregat dan cache full-catalog (A-07).
- Tidak ada e2e/axe yang dijalankan untuk responsive layout, fokus keyboard, dialog, dan tab.
- Bundle size dan Web Vitals tidak diukur; tidak ada bukti faktual untuk klaim bottleneck bundle/LCP.

### Backend
- Mutasi sensitif umumnya menggunakan Serializable dan validasi server; konflik tidak dicoba ulang (A-09).
- Realtime HTTP broadcast best effort. server/realtime.ts memanggil fetch tanpa memeriksa response.ok dan emitter memanggilnya fire-and-forget; kegagalan non-2xx dapat tidak terlihat.
- Cache katalog 60 detik mengurangi frekuensi load, bukan biaya full-fetch saat cache miss.

### Database
- Profil meminta histori penuh dan membuat N+1 posisi antrean.
- Katalog menghitung agregat dari relasi yang diambil ke Node.
- Query plan, statistik tabel, dan remote indexes tidak diperiksa.
- Prisma schema tidak membuktikan keadaan DB remote sama persis.

### Strategi fetching
1. Dashboard memakai summary ringkas; tab lain mengambil data masing-masing saat aktif.
2. Riwayat memakai cursor pagination.
3. Cache per pengguna dengan invalidasi setelah mutasi dan event realtime owner.
4. Bedakan error dari empty, simpan data valid sebelumnya saat refresh, dan cancel request yang tak relevan.
5. Prefetch hanya jika telemetry menunjukkan manfaat.

## E. Analisis Business Logic

- Endpoint antre dan pengajuan memeriksa denda belum lunas, pinjaman status aktif/terlambat, reservasi status menunggu/siap_diambil, dan status pengguna dalam transaksi serializable.
- Rute pengembalian menulis status selesai; indikasi kuat gejala user berasal dari invalidasi event dan snapshot frontend (A-01/A-02). Belum ada integration test end-to-end yang memastikan kesimpulan ini.
- Pengembalian melakukan perhitungan denda dan promosi antrean; test tidak mencakup rangkaian tersebut.
- Serializable mencegah sebagian race, tetapi kegagalan transient diterjemahkan 409 tanpa retry. Tidak ada constraint eksplisit satu transaksi aktif per pengguna pada schema.
- Status aktif pinjaman berbeda dari status reservasi, tetapi adapter dan istilah legacy masih bercampur.
- Posisi FIFO dihitung ulang per query di endpoint profil. Cancel/promosi/expiry perlu diuji bersama.

## F. Audit UI/UX dan Design System

- Primary/neutral CSS sesuai design-tokens untuk nilai utama.
- Skrip kontras tidak membaca CSS aktual (A-10); lulus skrip bukan bukti kontras seluruh UI.
- Profil dapat menampilkan state kosong pada error fetch (A-14); total antrean statis (A-15).
- Belum dilakukan pemeriksaan axe/browser semua halaman, keyboard navigation, tap target, dan focus restoration.
- Audit ini tidak menyimpulkan semua halaman konsisten hanya dari token global; pemeriksaan visual lintas breakpoint perlu dilengkapi pada browser.

## G. Audit Arsitektur dan Kualitas Kode

- Arsitektur aktif dominan Next App Router, TypeScript, Prisma. Raw postgres client masih ada untuk domain legacy, menambah dua pola akses DB.
- Suite test mengikuti domain lama, bukan API aktif (A-03/A-04).
- Profil dan katalog menggabungkan transformasi data dengan kebutuhan beberapa tampilan; read model terpisah akan lebih mudah dites.
- Error server dicatat via console pada banyak route; tidak ditemukan bukti kredensial sengaja dikirim ke log. Konfigurasi log provider belum diperiksa.
- Audit kerentanan dependensi tidak dilakukan; versi manifest dibaca tanpa klaim aman/terbaru.
- Inventory Prisma berisi schema, seed, katalog data, dan SQL setup; migrasi remote tidak diketahui.

## H. Rekomendasi Perbaikan Bertahap

### 1. Bug dan integritas
1. Sertakan pengguna_id dalam event pengembalian setelah commit dan refresh session/data pemilik. (A-01)
2. Tambahkan integration test return lalu antre/pengajuan ulang, denda, reservasi aktif, dan status selesai. (A-02/A-04)
3. Perbaiki total antrean statis. (A-15)
4. Uji concurrency pengajuan vs antre, pengembalian vs cancel/expiry, dan FIFO promotion.

### 2. Keamanan dan reliability
1. Pilih field minimum pada lookup sesi. (A-12)
2. Terapkan rate limiting login terdistribusi. (A-13)
3. Pantau response broadcast non-2xx dan tetap pertahankan fallback.
4. Tambahkan error state/retry profil. (A-14)

### 3. Backend dan algoritma
1. Pisahkan summary profil dari tab riwayat dan paginasi. (A-05)
2. Ganti N count antrean dengan batch/window query. (A-06)
3. Ukur konflik Serializable dan buat retry terbatasi untuk transaksi idempoten. (A-09)

### 4. Database
1. Gunakan staging representatif untuk EXPLAIN ANALYZE BUFFERS pada query user-status, FIFO, expiry sesi, pencarian katalog, dan laporan.
2. Evaluasi indeks berdasarkan plan, kardinalitas, dan write overhead; baru ajukan migration. (A-08)
3. Pindahkan agregat katalog ke query terukur dan tetap batasi hasil halaman. (A-07)

### 5. Frontend fetching
1. Query per tab, cache per pengguna, invalidasi transaksi, cancellation, dan state error eksplisit.
2. Ukur Web Vitals, ukuran response katalog, waktu API, dan query per request sebelum optimasi bundle.

### 6. UI/UX
1. Jadikan checker kontras memakai token sumber aktual. (A-10)
2. Audit axe/browser untuk halaman publik, profil, admin, form, dialog, mobile, dan keyboard.
3. Validasi preview avatar dan CLS.

### 7. Maintainability
1. Tegaskan Prisma sebagai jalur domain aktif; isolasi modul raw SQL lama. (A-03)
2. Rencanakan migrasi istilah lama pada tipe, UI, OpenAPI, preference secara kompatibel. (A-11)
3. Alihkan tes ke endpoint aktif sebelum penghapusan kode legacy. (A-04)
4. Bersihkan tiga warning ESLint unused import.

## I. Kesimpulan

BILIK memiliki fondasi teknis yang menjanjikan, tetapi belum cukup bukti untuk menyebutnya optimal atau siap skala. Prioritas tertinggi adalah memperbaiki invalidasi realtime pemilik sesudah pengembalian, membuktikan ulang eligibility lewat integration test endpoint aktif, memisahkan data profil, mengurangi query antrean per row, dan mengukur biaya query katalog/indeks melalui staging. Sesudah itu, selaraskan kode legacy dan terminology, serta bangun accessibility checks terhadap UI nyata.

Audit ini tidak menemukan bukti bahwa data produksi sudah rusak atau bahwa seluruh transaksi bersamaan menghasilkan duplikasi. Keduanya memerlukan tes/runtime evidence.

## Lampiran: verifikasi lokal

| Perintah | Hasil |
|---|---|
| npm run typecheck | Lulus, tsc --noEmit tanpa error |
| npm run lint | 0 error, 3 warning unused imports: AlertTriangle pada halaman sirkulasi admin, cn pada admin topbar, Settings pada user nav |
| npm run test | 2 file, 9 test lulus; ada warning konfigurasi Vite configLoader native |
| npm run check:contrast | Lulus untuk pasangan warna hardcoded; bukan token CSS aktual (A-10) |
| EXPLAIN ANALYZE | Tidak dilakukan; tidak ada database staging read-only yang dikonfirmasi |

