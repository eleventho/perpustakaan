# Laporan Audit Teknis BILIK

## Pembaruan 17 Desember 2026

- Pembersihan database dummy telah dijalankan dan diverifikasi: data pinjaman, reservasi, perpanjangan, denda, pelanggaran, kunjungan tamu, notifikasi, dan sesi yang dipilih sudah kosong.
- Eksemplar aktif disetel kembali menjadi `tersedia`.
- Akun `2425010` adalah satu-satunya akun dengan `is_admin_master = true` dan satu-satunya akun dengan peran `admin_master`.
- Akun lain sudah menjadi warga, berstatus normal, dan memakai `kelas_atau_jabatan = XII-SIJA`.
- Sampul Atomic Habits tersedia di bucket `sampul_buku/covers/atomic-habits.webp` dan record buku yang cocok sudah diarahkan ke URL publik Supabase tersebut.
- Relasi satu denda dan satu perpanjangan per pinjaman sudah memiliki constraint unik di database.
- Perhitungan denda keterlambatan diperbarui agar memakai kelipatan tepat 24 jam sejak tanggal jatuh tempo, bukan awal hari WIB.

Tanggal audit: 6 Desember 2026
Pembaruan status: 6 Desember 2026
Jenis audit: audit source statis dan verifikasi pascaperubahan. Setelah persetujuan pemilik, roster Supabase juga di-reset dalam transaksi database.
Cakupan utama: frontend/src, frontend/prisma, docs, skrip, kontrak API, konfigurasi frontend, serta pemeriksaan advisori dependensi dan praktik keamanan repository.

Pembaruan klasifikasi roster: migrasi 19 Desember 2026 memisahkan `jabatan`, `kelas`, dan `jurusan`; data lama ditetapkan sebagai `siswa`, `XII`, `SIJA`.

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
8. **High - npm audit --omit=dev tetap menemukan 4 advisori High pada lockfile.** Perlu tinjau jalur pemakaian toolchain dan upgrade terencana.
9. **High - sesi lain tetap aktif setelah kata sandi diganti.** Route mengubah hash tetapi tidak mencabut token sesi yang sudah diterbitkan.
10. **Medium - token sesi mentah disimpan di database.** Kebocoran database dapat langsung mengungkap bearer token yang masih berlaku.
11. **Medium - endpoint broadcast tidak memeriksa respons HTTP Supabase.** Kegagalan 4xx/5xx tidak masuk fallback/error log yang dapat diamati.
12. **Medium - header keamanan HTTP tidak dikonfigurasi dalam Next.js.** CSP dan kebijakan framing/transport tidak tampak pada konfigurasi yang diperiksa.
13. **Medium - panduan database dan environment tidak sama dengan implementasi.** Panduan masih menyebut dbmate, seeder JavaScript, akun simulasi, dan kredensial bawaan; implementasi memakai Prisma `db push` dan `seed.ts`.

Kesimpulan konsistensi: roster database sekarang cocok dengan daftar yang diminta, tetapi kode, kontrak, dan dokumentasi proyek belum sepenuhnya selaras. Audit statis ini tidak mengevaluasi query plan produksi, beban concurrency, konfigurasi Supabase/Cloudflare/GitHub, atau seluruh tampilan browser.

## B. Cakupan Audit

### Diperiksa

- Inventaris 185 file dalam frontend/src, frontend/prisma, dan docs; ditemukan 39 route API.
- Dokumentasi aturan bisnis, spesifikasi backend, penamaan, API/OpenAPI, design system, token desain, dan AGENTS.
- Seluruh Prisma schema dan file SQL setup di frontend/prisma.
- Jalur autentikasi/sesi, pinjam, antre, pengembalian, event realtime, profil, katalog, serta sejumlah operasi admin.
- Pencarian statis guard, transaksi, query, istilah/status lama, warna, elemen gambar, dan pola API/React.
- Seluruh 39 route API untuk guard/pola validasi; audit rinci pada alur auth, transaksi, relasi kepemilikan, dan realtime.
- Package lock melalui `npm audit --omit=dev` dan jejak dependensi yang dilaporkan.
- Konfigurasi header Next.js, contoh environment, ignore rules, dan keberadaan workflow/repository controls yang terlacak.
- Panduan Cloudflare security audit, Google Open Source security, WAF, Turnstile, dan ALTCHA sebagai acuan rekomendasi, bukan bukti konfigurasi production.
- Perintah typecheck, lint, test, dan check:contrast.
- Pembaruan ini meninjau ulang seed roster, verifikasi Supabase pasca-reset, ketidaksesuaian panduan environment/database, serta alur FIFO/pengembalian. Temuan audit statis sebelumnya dipertahankan; seluruh jalur tidak diuji ulang satu per satu.

### Belum dapat dipastikan

- Database Supabase yang dikonfigurasi di `frontend/.env` diperiksa sebelum reset, lalu diubah dalam transaksi yang disetujui pemilik. Verifikasi pascaperubahan menemukan 22 akun roster, tabel transaksi/catatan yang ditargetkan kosong, dan katalog tetap ada.
- Pemilik mengonfirmasi Vercel memakai Supabase yang sama. Dashboard Vercel tidak diperiksa langsung. EXPLAIN/EXPLAIN ANALYZE, indeks manual, constraint remote, RLS, dan konfigurasi migration remote tetap belum diverifikasi.
- Nilai kredensial tidak dicantumkan dalam laporan. Variabel koneksi dipakai untuk mengakses database; pengaturan deployment dan respons layanan lain tidak diperiksa.
- Browser/device/axe e2e, load test, fuzzing, dan penetration test tidak dijalankan.
- Konfigurasi Cloudflare zone/WAF/rate limit, kunci dan authorization Supabase, setting Realtime channel, GitHub branch protection, Dependabot, secret scanning, dan konfigurasi deployment memerlukan akses platform yang tidak tersedia. Tidak adanya file workflow di checkout tidak membuktikan kontrol remote tidak diaktifkan.
- Working tree saat pembaruan ini menunjukkan perubahan source pada `frontend/prisma/seed.ts` dan pembaruan dokumen audit ini. Perubahan seed belum di-commit atau dideploy.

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

### A-06 - Posisi antrean memakai query count per antrean dan tie-breaker berbeda

- **Kategori / prioritas:** Database performance, algoritma / Medium
- **Lokasi:** frontend/src/app/api/v1/pinjaman/saya/route.ts:100-113
- **Bukti:** setiap antrean menunggu menjalankan satu `prisma.reservasi.count` berdasarkan buku, jenis/status, dan `created_at <= waktu pemohon`. Promosi FIFO mengurutkan berdasarkan `created_at`, lalu `id`, tetapi hitungan posisi tidak memakai pembanding `id`.
- **Akar penyebab:** posisi dihitung per baris melalui query terpisah.
- **Dampak:** hingga N query tambahan per request. Jika dua antrean memiliki timestamp sama, keduanya bisa memperoleh posisi yang sama atau posisi yang tidak sesuai urutan FIFO. Indeks untuk filter tersebut juga tidak tampak pada schema.
- **Rekomendasi:** hitung hanya untuk tab Antrean dan gunakan window function/batch aggregation dengan urutan `(created_at, id)` yang sama seperti promosi. Tambahkan test dua antrean dengan timestamp identik.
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

### A-17 - Ganti kata sandi tidak mencabut sesi lain

- **Kategori / prioritas:** Security, session management / High
- **Lokasi:** frontend/src/app/api/v1/auth/ganti-password/route.ts:48-77; frontend/src/server/auth.ts:8-30,52-56; frontend/prisma/schema.prisma model Sesi
- **Bukti:** route memperbarui `password_hash` dan audit log dalam transaksi. Tidak ada penghapusan sesi lain, rotasi token, atau versi sesi; cookie/session lama tetap valid hingga kedaluwarsa tujuh hari. `hapusSesiAktif` hanya menghapus token yang sedang dipakai saat logout.
- **Akar penyebab:** sesi tidak terikat pada versi kredensial dan alur perubahan password hanya mengubah hash.
- **Dampak:** setelah password diganti karena akun dicurigai diambil alih, sesi yang sudah dicuri tetap dapat dipakai.
- **Rekomendasi:** cabut seluruh sesi pengguna setelah perubahan password atau tambahkan `session_version`/mekanisme rotasi yang diperiksa setiap request. Putuskan secara eksplisit apakah sesi saat ini ikut dicabut dan minta login kembali.
- **Kompleksitas:** S-M.

### A-18 - Token bearer sesi disimpan mentah

- **Kategori / prioritas:** Security, credential storage / Medium
- **Lokasi:** frontend/src/server/auth.ts:8-18,33-45; frontend/prisma/schema.prisma model Sesi
- **Bukti:** token acak 32 byte ditaruh langsung pada cookie dan kolom `Sesi.token`; lookup membandingkan token cookie dengan nilai database.
- **Akar penyebab:** token tidak di-hash sebelum disimpan.
- **Dampak:** dump database atau akses baca yang tidak semestinya dapat dipakai untuk mengambil alih sesi aktif tanpa memecahkan password.
- **Rekomendasi:** simpan hash kriptografis token dan lookup berdasarkan hash; raw token hanya diberikan sekali pada cookie. Pertimbangkan rotasi/revokasi dan expiry cleanup.
- **Kompleksitas:** M.

### A-19 - Advisori dependency lockfile berprioritas High

- **Kategori / prioritas:** Supply chain / High
- **Lokasi:** frontend/package.json dan frontend/package-lock.json; `npm audit --omit=dev` tanggal 6 Desember 2026
- **Bukti:** `npm audit --omit=dev` melaporkan 4 advisori High, 0 Critical: `prisma` 6.19.3 dan rantai `@prisma/config` 6.19.3, `deepmerge-ts` 7.1.5, serta `effect` 3.21.0. `prisma` berada di devDependencies, sehingga hasil ini terutama menandai toolchain/build dependency, bukan bukti paket rentan dipanggil oleh request produksi. Audit npm mengusulkan jalur perbaikan Prisma 7.10.1, yang merupakan major upgrade dari Prisma 6 dan tidak boleh dilakukan tanpa meninjau compatibility.
- **Akar penyebab:** lockfile memuat versi yang masuk rentang advisori; Prisma CLI/config tetap ikut dianalisis walau diminta mengabaikan dependency development.
- **Dampak:** permukaan risiko supply-chain dan konfigurasi/build meningkat; audit ini belum membuktikan jalur rentan dapat dicapai oleh request runtime aplikasi.
- **Rekomendasi:** cocokkan tiap GHSA dengan paket dan fungsi terdampak, uji upgrade Prisma pada branch/staging, perbarui lockfile, lalu jalankan typecheck, test, build dan audit ulang. Jangan menganggap hasil audit sebagai bukti eksploitasi runtime.
- **Kompleksitas:** M-L.

### A-20 - Broadcast Supabase mengabaikan status kegagalan HTTP

- **Kategori / prioritas:** Reliability, realtime / Medium
- **Lokasi:** frontend/src/server/realtime.ts:43-90,103-108
- **Bukti:** `fetch` ke Broadcast API ditunggu, tetapi hasil `Response` tidak diperiksa. Hanya exception jaringan yang ditangkap. HTTP 401/403/429/5xx tidak memicu log atau metrik; pemanggil juga menjalankan broadcast fire-and-forget.
- **Akar penyebab:** pengiriman dianggap berhasil selama fetch tidak melempar exception.
- **Dampak:** lintas-instance invalidation dapat diam-diam hilang, sedangkan operator melihat tidak ada sinyal kegagalan.
- **Rekomendasi:** periksa `response.ok`, catat status dan request correlation ID tanpa secret/PII, ukur kegagalan, dan pastikan polling/SSE fallback benar-benar aktif jika Broadcast tidak tersedia.
- **Kompleksitas:** S.

### A-21 - Header keamanan HTTP tidak tampak pada konfigurasi frontend

- **Kategori / prioritas:** Security, defense in depth / Medium
- **Lokasi:** frontend/next.config.ts:1-31
- **Bukti:** konfigurasi menetapkan strict mode dan remote image hosts, tetapi tidak menetapkan CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, atau `frame-ancestors`/frame protection. Tidak ditemukan konfigurasi headers lain pada file frontend yang diperiksa.
- **Akar penyebab:** hardening header belum didefinisikan di konfigurasi aplikasi yang terlacak.
- **Dampak:** browser memiliki lapisan mitigasi lebih sedikit untuk XSS, clickjacking, MIME sniffing, dan kebocoran referrer. Proxy/CDN dapat menambahkan header di luar repo; itu belum diverifikasi.
- **Rekomendasi:** inventaris header yang sudah dipasang di edge dahulu; tetapkan kebijakan kompatibel melalui Next.js atau platform, mulai CSP dalam Report-Only dan uji font, gambar, Supabase, analytics, serta koneksi API sebelum enforcement.
- **Kompleksitas:** M.

### A-22 - Kanal Realtime Supabase memerlukan verifikasi authorization project

- **Kategori / prioritas:** Security, realtime confidentiality / Needs validation
- **Lokasi:** frontend/src/server/realtime.ts:48-75; frontend/src/lib/use-realtime-sync.ts:76-95; frontend/prisma/supabase-setup.sql:1-70
- **Bukti:** browser subscribe ke nama kanal `bilik:signals:admin`, `bilik:signals:warga:<id>`, dan `bilik:signals:public` dengan publishable key dan tidak mengirim custom Supabase Auth JWT. Server broadcast memakai service role. Payload sinyal tidak mengandung data baris/PII; route SSE memeriksa sesi. File SQL mengaktifkan RLS pada tabel private tetapi RLS tabel tidak dengan sendirinya membuktikan authorization Broadcast channel.
- **Akar penyebab:** aplikasi memakai cookie auth sendiri, sementara authorization channel dikelola terpisah oleh Supabase Realtime.
- **Dampak:** jika channel berjalan sebagai public dan dapat ditebak, pihak tanpa sesi aplikasi mungkin dapat mendengar metadata waktu/jenis event warga/admin, tetapi data transaksi tetap diminta melalui API yang terautentikasi. Eksposur aktual bergantung konfigurasi project.
- **Rekomendasi:** verifikasi private-channel authorization di Supabase, uji subscribe anonim ke kanal warga/admin, dan jangan menganggap RLS tabel melindungi Broadcast. Jika memakai private channel, rancang pemberian token/JWT yang tervalidasi atau gunakan SSE terautentikasi; pertahankan payload minim.
- **Kompleksitas:** M.

### A-23 - Ketiadaan migration ter-versioning membuat perubahan schema sulit ditinjau

- **Kategori / prioritas:** Database governance / Medium
- **Lokasi:** frontend/prisma/schema.prisma; frontend/package.json script db:up; frontend/prisma; infra/db/README.md
- **Bukti:** script database memakai `prisma db push`; inventaris checkout tidak menunjukkan folder migrasi Prisma atau rangkaian migration SQL aktif, sementara dokumen infra menyebut dbmate. `db push` menyamakan schema tanpa menghasilkan catatan migrasi yang menjadi sumber audit/rollback.
- **Akar penyebab:** ada dua workflow schema yang didokumentasikan tetapi tidak ada satu alur migrasi versioned yang jelas pada repo.
- **Dampak:** perubahan schema production lebih sulit direview, direproduksi, dan dipulihkan; kemungkinan drift antara staging dan production meningkat.
- **Rekomendasi:** tetapkan Prisma Migrate atau dbmate sebagai workflow tunggal; buat migration dari schema dan tinjau SQL sebelum deploy. Jangan menjalankan migrasi remote pada tahap audit ini.
- **Kompleksitas:** M.

### A-24 - Polling fallback realtime tidak pulih saat koneksi jatuh setelah tersambung

- **Kategori / prioritas:** Reliability, realtime / Medium
- **Lokasi:** frontend/src/lib/use-realtime-sync.ts:43-51,76-110,125-129
- **Bukti:** satu boolean `isConnected` dipakai untuk Supabase Broadcast dan SSE. Callback Broadcast hanya mengaturnya menjadi true saat `SUBSCRIBED`; status unsubscribe/error tidak mengembalikannya ke false. Saat SSE error, ia hanya mengatur false bila tidak ada channel. Interval fallback hanya melakukan sync ketika boolean false.
- **Akar penyebab:** kesehatan dua transport digabung dan callback disconnect tidak ditangani simetris.
- **Dampak:** setelah koneksi berhasil lalu transport terputus atau event lintas-instance hilang, polling dapat tetap mati dan klien tidak mendapat invalidasi sampai tab aktif kembali atau transport tersambung ulang.
- **Rekomendasi:** lacak status tiap transport terpisah; jadwalkan fallback bila tidak ada transport sehat, dan lakukan resync ketika status pulih. Pertahankan polling berjeda sebagai cadangan saat visible.
- **Kompleksitas:** S-M.

### A-25 - Panduan database dan seed tidak sesuai dengan implementasi aktif

- **Kategori / prioritas:** Dokumentasi, operasi / Medium
- **Lokasi:** 01-arsitektur/panduan-basis-data.md:3,29-70; ../frontend/package.json:12-18,52; ../frontend/prisma/seed.ts:9-19
- **Bukti:** panduan menyebut dbmate di `infra/db/migrations/`, tetapi folder migrasi itu tidak ada dan script `db:up` menjalankan `prisma db push`. Panduan juga menyebut `seed.js`, akun/persona simulasi lama, dan password bawaan, sedangkan aplikasi menjalankan `seed.ts` yang membutuhkan `INITIAL_ACCOUNT_PASSWORD` dan kini berisi roster 22 akun.
- **Dampak:** operator dapat mengikuti langkah yang tidak bekerja, membuat asumsi salah tentang akun/password seed, atau menjalankan sinkronisasi schema tanpa migration yang dapat ditinjau.
- **Rekomendasi:** pilih satu workflow schema versioned, samakan panduan dengan script yang benar, dan hapus kredensial bawaan serta persona yang sudah tidak dipakai.
- **Kompleksitas:** S-M.

### A-26 - Template environment tidak mencantumkan konfigurasi yang dipakai aplikasi

- **Kategori / prioritas:** Dokumentasi, konfigurasi / Medium
- **Lokasi:** ../.env.example; ../frontend/prisma/schema.prisma:5-10; ../frontend/prisma/seed.ts:9-19; ../frontend/src/lib/supabase.ts:14-15; ../frontend/src/server/realtime.ts:44-45
- **Bukti:** template menyebut `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_ASSET_BASE_URL`, `SESSION_SECRET`, dan `TZ`, tetapi tidak mencantumkan `DIRECT_URL`, `INITIAL_ACCOUNT_PASSWORD`, kunci publishable Supabase, atau service-role key yang dibaca kode. `SESSION_SECRET` tidak dipakai pada jalur sesi yang diperiksa.
- **Dampak:** setup baru dapat gagal saat menjalankan Prisma/seed atau mengaktifkan fitur Supabase. Contoh secret tetap berisiko disalin sebagai nilai produksi walaupun memang dimaksudkan sebagai placeholder.
- **Rekomendasi:** buat daftar environment variable yang bersumber dari pemakaian aktual, tandai mana yang wajib per lingkungan, jelaskan cara mendapatkannya, dan gunakan placeholder yang tidak bisa disalahartikan sebagai secret produksi.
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
- Pengembalian masih mengirim event tanpa pengguna_id (A-01), sementara kanal realtime warga bergantung pada identitas itu. Database write selesai tidak otomatis menjamin semua klien memperoleh invalidasi.
- Polling fallback menggabungkan status dua transport dan dapat tetap mati setelah koneksi terputus (A-24).
- Cache katalog 60 detik mengurangi frekuensi load, bukan biaya full-fetch saat cache miss.

### Database
- Profil meminta histori penuh dan membuat N+1 posisi antrean.
- Katalog menghitung agregat dari relasi yang diambil ke Node.
- Query plan, statistik tabel, dan remote indexes tidak diperiksa.
- Prisma schema tidak membuktikan keadaan DB remote sama persis.
- RLS di SQL setup menutup akses langsung tabel private yang disebutkan, tetapi SQL menambahkan beberapa tabel private ke publication juga. Aplikasi saat ini menggunakan sinyal Broadcast minim dan SSE terautentikasi; konfigurasi authorization channel Supabase tetap harus diperiksa di project.
- Tidak ditemukan migration ter-versioning aktif pada checkout; penggunaan `db push` dan penyebutan dbmate perlu disatukan (A-23).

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
- Posisi antrean menggunakan batas timestamp tanpa tie-breaker `id`, sementara promosi FIFO menggunakan keduanya. Timestamp yang sama dapat membuat posisi yang tampil keliru (A-06).

## F. Audit UI/UX dan Design System

- Primary/neutral CSS sesuai design-tokens untuk nilai utama.
- Skrip kontras tidak membaca CSS aktual (A-10); lulus skrip bukan bukti kontras seluruh UI.
- Profil dapat menampilkan state kosong pada error fetch (A-14); total antrean statis (A-15).
- Belum dilakukan pemeriksaan axe/browser semua halaman, keyboard navigation, tap target, dan focus restoration.
- Audit ini tidak menyimpulkan semua halaman konsisten hanya dari token global; pemeriksaan visual lintas breakpoint perlu dilengkapi pada browser.
- Tidak ada pengukuran visual menyeluruh, axe, atau Web Vitals dalam audit ini. Temuan yang terverifikasi berfokus pada checker kontras yang tidak membaca token aktual serta UX profil/error dan pagination di atas; inkonsistensi visual per halaman perlu verifikasi browser.

## G. Audit Arsitektur dan Kualitas Kode

- Arsitektur aktif dominan Next App Router, TypeScript, Prisma. Raw postgres client masih ada untuk domain legacy, menambah dua pola akses DB.
- Suite test mengikuti domain lama, bukan API aktif (A-03/A-04).
- Profil dan katalog menggabungkan transformasi data dengan kebutuhan beberapa tampilan; read model terpisah akan lebih mudah dites.
- Error server dicatat via console pada banyak route; tidak ditemukan bukti kredensial sengaja dikirim ke log. Konfigurasi log provider belum diperiksa.
- `npm audit --omit=dev` tetap melaporkan advisori High pada lockfile Prisma toolchain (A-19); keberhasilan eksploitasi dari jalur runtime aplikasi belum dianalisis.
- Inventory Prisma berisi schema, seed, katalog data, dan SQL setup; migrasi remote tidak diketahui.

### Keamanan dan reliability
- Guard admin memeriksa peran dari pengguna di database pada setiap lookup sesi. Banyak endpoint warga mengikat query ke ID pengguna sesi; tidak ditemukan bukti IDOR yang terkonfirmasi dalam sampling route sensitif, tetapi seluruh kombinasi peran dan objek belum diuji dinamis.
- Cookie sesi memakai `httpOnly`, `sameSite: lax`, `secure` saat production, dan masa berlaku tujuh hari. Risiko yang terbukti adalah token tersimpan mentah dan sesi lain tidak dicabut setelah ganti password (A-17/A-18).
- Login memakai respons kredensial generik dan bcrypt cost 10, tetapi tidak ada rate limit aplikasi atau CAPTCHA. Timing enumeration untuk akun yang ada/tidak ada belum diukur.
- Tidak ada header hardening di konfigurasi repo (A-21); edge/CDN mungkin memasangnya tetapi tidak dapat diverifikasi.
- **CAPTCHA:** prioritas pertama adalah rate limiting terdistribusi per IP dan identifier akun, monitoring, serta backoff. CAPTCHA/turnstile sebaiknya menjadi step-up setelah perilaku mencurigakan, bukan pengganti rate limit atau autentikasi. Turnstile wajib diverifikasi server-side melalui Siteverify; token berlaku 300 detik dan single-use dengan catatan deteksi replay bersifat eventually consistent. [ALTCHA](https://github.com/altcha-org/altcha) layak dievaluasi bila self-hosting dan kontrol data lebih penting; klaim privasi/aksesibilitas pada repository perlu dinilai terhadap implementasi yang dipilih, dan validasi PoW, expiry, replay, serta ketahanan bypass tetap harus diuji di server. Demo Workers bukan integrasi Next.js siap pakai.
- Kumpulan aturan di GitHub topic Cloudflare WAF adalah referensi komunitas, bukan baseline production. Mulai dengan managed rules dan rate limits yang diuji di mode logging/telemetry; pastikan origin tidak dapat dilewati bila Cloudflare dipakai.
- Checkout tidak mencakup `.github` workflow/security policy. Status proteksi branch, review wajib, Dependabot/security alerts, secret scanning, dan disclosure policy remote tidak dapat disimpulkan dari source.

## H. Rekomendasi Perbaikan Bertahap

### 1. Bug dan integritas
1. Sertakan pengguna_id dalam event pengembalian setelah commit dan refresh session/data pemilik. (A-01)
2. Tambahkan integration test return lalu antre/pengajuan ulang, denda, reservasi aktif, dan status selesai. (A-02/A-04)
3. Perbaiki total antrean statis. (A-15)
4. Uji concurrency pengajuan vs antre, pengembalian vs cancel/expiry, dan FIFO promotion.

### 2. Keamanan dan reliability
1. Cabut sesi lama setelah perubahan password dan simpan hash token sesi, bukan bearer token mentah. (A-17/A-18)
2. Cocokkan advisori dependency tree, rencanakan upgrade Prisma yang kompatibel, lalu scan ulang. (A-19)
3. Terapkan rate limiting terdistribusi untuk login sebelum menambahkan CAPTCHA; gunakan Turnstile atau ALTCHA sebagai step-up setelah validasi server dan uji abuse. (A-13)
4. Periksa `response.ok` pada broadcast, ukur kegagalan, dan perbaiki polling fallback tiap transport. (A-20/A-24)
5. Verifikasi authorization kanal Supabase serta header/security controls edge. (A-21/A-22)
6. Pilih field minimum pada lookup sesi. (A-12)
7. Tambahkan error state/retry profil. (A-14)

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
5. Tetapkan satu workflow migration versioned dan periksa SQL deployment sebelum perubahan schema. (A-23)
6. Selaraskan panduan database dan environment template dengan script serta variabel runtime aktual. (A-25/A-26)

## I. Kesimpulan

BILIK memiliki fondasi teknis yang menjanjikan, tetapi belum cukup bukti untuk menyebutnya optimal atau siap skala. Prioritas tertinggi adalah menutup sesi lama dan mengamankan token sesi, menangani advisori dependency, memperbaiki invalidasi realtime pemilik sesudah pengembalian, membuktikan eligibility lewat integration test endpoint aktif, memisahkan data profil, mengurangi query antrean per row, serta mengukur biaya query katalog/indeks melalui staging. Untuk login, pasang rate limiting dahulu lalu pertimbangkan challenge adaptif. Sebelum rilis, verifikasi konfigurasi Realtime, header, WAF, dan kontrol GitHub yang hanya terlihat dari platform.

Reset roster Supabase telah diverifikasi berhasil, tetapi itu tidak menutup temuan source/API di atas. Audit ini tidak menemukan bukti bahwa seluruh transaksi bersamaan menghasilkan duplikasi. Hal tersebut masih memerlukan tes/runtime evidence.

### Metodologi dan referensi keamanan

Audit mengikuti pola source-first: petakan permukaan, tautkan temuan ke bukti implementasi, pisahkan temuan terkonfirmasi dari yang butuh verifikasi platform, dan jangan mengklaim cakupan runtime yang tidak diuji. Ini adaptasi satu auditor; bukan eksekusi lengkap workflow multi-agent Cloudflare. [Cloudflare security-audit-skill](https://github.com/cloudflare/security-audit-skill) mensyaratkan coverage ledger, validasi kandidat terpisah, dan status temuan terstruktur untuk workflow penuh.

Kontrol operasional repository yang disarankan meliputi branch protection, PR review, Dependabot, dan security policy menurut [Google Open Source Security Recommendations](https://opensource.google/documentation/reference/github/security). Untuk mitigasi login, lihat [Cloudflare rate limiting](https://developers.cloudflare.com/waf/rate-limiting-rules/) dan [Turnstile server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/). Daftar [Cloudflare WAF rules di GitHub Topics](https://github.com/topics/cloudflare-waf-rules) dan [Turnstile demo Workers](https://github.com/cloudflare/turnstile-demo-workers) diperlakukan hanya sebagai contoh/penemuan, bukan aturan siap produksi.

## Lampiran: verifikasi lokal

| Perintah | Hasil |
|---|---|
| npm run typecheck | Lulus pada 6 Desember 2026, tsc --noEmit tanpa error |
| npm run lint | 0 error, 3 warning unused imports: AlertTriangle pada halaman sirkulasi admin, cn pada admin topbar, Settings pada user nav |
| npm run test | 2 file, 9 test lulus; ada warning konfigurasi Vite configLoader native |
| npm run check:contrast | Lulus untuk pasangan warna hardcoded; bukan token CSS aktual (A-10) |
| npm audit --omit=dev | 4 High, 0 Critical; advisori pada prisma dan dependency turunannya (A-19). Perintah exit 1 karena advisori. |
| EXPLAIN ANALYZE | Tidak dilakukan; tidak ada database staging read-only yang dikonfirmasi |

### Pembaruan verifikasi 6 Desember 2026

| Pemeriksaan | Hasil |
|---|---|
| `npm --prefix frontend run typecheck` | Lulus setelah perubahan seed roster |
| `npm --prefix frontend run lint` | 0 error, 3 warning unused import pada file lain |
| `npm --prefix frontend run test` | 2 file, 9 test lulus; warning konfigurasi Vite tetap muncul |
| Verifikasi Supabase pasca-reset | 22 akun cocok dengan roster; 21 akun warga diwajibkan mengganti kata sandi; tabel transaksi, notifikasi, favorit, ulasan, opname, log audit, catatan admin, dan kunjungan yang ditargetkan kosong |
| Keadaan katalog | 21 buku, 42 eksemplar, 7 kategori, 1 kebijakan tetap ada; seluruh 42 eksemplar tersedia |
| Vercel | Pemilik mengonfirmasi memakai Supabase yang sama; dashboard environment tidak diperiksa langsung |
| Build produksi, audit dependency, browser, dan query plan | Tidak dijalankan ulang pada pembaruan ini |
| Konfigurasi seed | `INITIAL_ACCOUNT_PASSWORD` wajib saat menjalankan seed dan tidak dicantumkan dalam `.env.example` |

Sembilan sesi milik akun lama dihapus dan 15 sesi milik Akbar dipertahankan. Seed roster sudah diperbarui di working tree, tetapi belum di-commit atau dideploy. Seed tetap memerlukan `INITIAL_ACCOUNT_PASSWORD` saat dijalankan; nilainya tidak disimpan dalam source maupun laporan.

