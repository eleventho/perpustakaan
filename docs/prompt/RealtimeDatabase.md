# BILIK — Implementasi Supabase Realtime pada Sistem Perpustakaan Digital

## Tujuan

Pelajari dan adaptasikan konsep Supabase Realtime dari repository referensi `DI-One1/lacak-v1` ke proyek BILIK.

Tujuan implementasi adalah membuat perubahan data penting pada aplikasi perpustakaan dapat diperbarui secara realtime tanpa pengguna harus melakukan refresh halaman secara manual.

Implementasi harus mengikuti arsitektur, struktur database, coding convention, sistem autentikasi, permission, dan aturan bisnis yang sudah berlaku di BILIK.

**Jangan menyalin struktur database, model, komponen, atau business logic LACAK secara langsung. Repository tersebut hanya menjadi referensi pola implementasi Realtime.**

---

# BAGIAN 1 — AUDIT PROYEK BILIK

Sebelum melakukan implementasi, periksa repository BILIK secara menyeluruh.

Fokus pemeriksaan:

1. Struktur folder dan pembagian frontend/backend.
2. `package.json` dan lockfile.
3. Versi Next.js, React, Prisma, dan dependency yang sudah digunakan.
4. `prisma/schema.prisma`.
5. Seluruh migration Prisma.
6. Konfigurasi koneksi Supabase PostgreSQL.
7. Sistem autentikasi dan pengelolaan sesi.
8. Sistem role dan permission.
9. API Route Handlers dan server-side data access.
10. Notification Center dan notification context.
11. Halaman Meja Sirkulasi.
12. Sistem Pengajuan Peminjaman dan Antrean Buku.
13. Halaman pengelolaan koleksi dan eksemplar.
14. Riwayat transaksi, denda, dan pembayaran.
15. Cache, revalidation, polling, serta mekanisme pembaruan data yang sudah tersedia.

Identifikasi terlebih dahulu:

- Bagian yang sudah menggunakan Supabase.
- Bagian yang menggunakan Prisma untuk membaca dan mengubah database.
- Bagian yang sudah menerapkan pembaruan data secara otomatis.
- Bagian yang masih mengandalkan refresh manual.
- Bagian yang masih menggunakan polling.
- Bagian yang berpotensi mengalami stale data.
- Bagian yang mempunyai risiko race condition atau konflik perubahan data.

Pertahankan implementasi yang sudah benar. Jangan membuat sistem baru apabila mekanisme yang sudah tersedia dapat digunakan dan dikembangkan.

## 1.1. Pahami autentikasi BILIK

Ini merupakan pemeriksaan wajib sebelum membuat Supabase Realtime Client di browser.

Periksa apakah BILIK menggunakan:

- Supabase Auth.
- Autentikasi custom melalui database dan sesi aplikasi.
- Atau mekanisme autentikasi lain yang sudah ditetapkan dalam repository.

Jangan mengasumsikan bahwa pengguna yang sudah login ke BILIK otomatis memiliki identitas Supabase Auth.

Apabila BILIK menggunakan autentikasi custom, tentukan terlebih dahulu mekanisme autentikasi yang aman untuk menghubungkan identitas pengguna BILIK dengan akses Realtime.

Ketentuan:

- Jangan memberikan akses baca publik terhadap tabel pribadi.
- Jangan mengandalkan filter frontend sebagai mekanisme keamanan.
- Jangan menggunakan `anon` untuk membaca notifikasi atau data pribadi seluruh anggota.
- Jangan mengandalkan `user_id` yang dikirim dari browser sebagai bukti identitas.
- Jangan membuat token akses tanpa proses validasi identitas dan permission dari server.
- Jangan menggunakan `service_role` atau secret key pada browser.
- Jangan mengubah sistem autentikasi BILIK hanya demi mempermudah implementasi Realtime.

Apabila integrasi identitas dengan Realtime tidak dapat dilakukan secara aman menggunakan arsitektur yang tersedia, sampaikan kendalanya dan evaluasi mekanisme pembaruan data melalui backend sebagai alternatif. Jangan mengorbankan keamanan data hanya demi mendapatkan fitur realtime.

---

# BAGIAN 2 — PELAJARI REPOSITORY REFERENSI

Clone repository referensi secara terpisah:

`https://github.com/DI-One1/lacak-v1.git`

Contoh lokasi:

`/tmp/lacak-ref`

Repository ini hanya digunakan sebagai referensi. Jangan menggabungkannya ke dalam repository BILIK.

Pelajari bagian berikut apabila tersedia:

1. `prisma/supabase-setup.sql`
   - Setup publication `supabase_realtime`.
   - Pengaturan `REPLICA IDENTITY`.
   - Pemberian privilege database.
   - Pengaturan tabel yang dapat mengirim perubahan melalui Realtime.
   - Sifat idempotent dari SQL setup.

2. `src/lib/supabase.ts`
   - Pembuatan browser client.
   - Singleton client.
   - Pengelolaan environment variable.

3. Client components yang menerapkan Realtime:
   - Pola subscription.
   - Penanganan event INSERT, UPDATE, dan DELETE.
   - Deduplication.
   - Optimistic update.
   - Cleanup subscription.
   - Refetch data setelah menerima event.
   - Fallback ketika koneksi Realtime terputus.

4. Server actions atau API yang digunakan untuk mengambil data lengkap berdasarkan ID.

5. `prisma/schema.prisma`
   - Pelajari relasi dan pola pemodelan data sebagai referensi saja.

Tidak semua pola di LACAK harus diterapkan ke BILIK. Pilih hanya yang sesuai dengan kebutuhan dan arsitektur proyek perpustakaan.

---

# BAGIAN 3 — PERSIAPAN SUPABASE

Sebelum melakukan perubahan, periksa konfigurasi Supabase yang sudah digunakan BILIK.

Identifikasi:

- Supabase Project URL.
- Project Reference.
- Tipe API key yang digunakan.
- Konfigurasi PostgreSQL.
- Mode connection pooler.
- Konfigurasi RLS.
- Publication `supabase_realtime`.
- Dependency Supabase yang sudah terpasang.

Gunakan dokumentasi Supabase terbaru dan periksa changelog sebelum implementasi.

Dokumentasi utama:

- https://supabase.com/docs/guides/realtime/postgres-changes
- https://supabase.com/docs/guides/auth/server-side/creating-a-client
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/reference/javascript/introduction
- https://supabase.com/changelog

## 3.1. Environment variable

Periksa dan gunakan konfigurasi environment variable sesuai arsitektur proyek.

Contoh variabel yang relevan:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Apabila proyek masih menggunakan `anon key` lama, periksa kompatibilitas dan konfigurasi yang berlaku sebelum melakukan perubahan.

Secret key atau `service_role` hanya boleh digunakan server-side apabila memang diperlukan dan sudah sesuai kebijakan keamanan.

Ketentuan:

- Jangan menampilkan nilai secret di terminal output, log, laporan, atau source code.
- Jangan menuliskan secret secara langsung ke source code.
- Jangan memberikan prefix `NEXT_PUBLIC_` pada secret key.
- Jangan mengubah environment variable yang sudah digunakan aplikasi tanpa memeriksa seluruh dependensinya.
- Jangan membuat environment variable duplikat dengan fungsi yang sama.

## 3.2. Supabase CLI

Apabila membutuhkan Supabase CLI:

1. Periksa apakah CLI sudah tersedia.
2. Periksa versinya.
3. Gunakan `supabase --help` untuk mengetahui perintah yang didukung.
4. Periksa apakah proyek sudah mempunyai konfigurasi Supabase CLI.
5. Gunakan project reference dari konfigurasi proyek yang valid.

Jangan memasang dependency atau CLI secara global apabila tidak diperlukan.

Jangan meminta pengguna menempelkan access token atau database password ke source code maupun prompt.

**Penting:** jangan menjalankan perubahan terhadap database production, menjalankan migration production, atau melakukan perubahan privilege sebelum menjelaskan perubahan yang akan dilakukan dan mendapatkan persetujuan eksplisit.

Jangan menjalankan `supabase db push` hanya karena repository referensi menggunakannya. Periksa terlebih dahulu hubungan antara migration Prisma dan migration Supabase agar tidak menciptakan schema drift atau konflik migration history.

---

# BAGIAN 4 — TENTUKAN ENTITAS BILIK YANG MEMBUTUHKAN REALTIME

Lakukan pemetaan berdasarkan model dan nama tabel yang benar-benar tersedia di `schema.prisma`.

Jangan membuat nama tabel baru hanya berdasarkan contoh dalam prompt.

Prioritaskan kebutuhan berikut.

## 4.1. Notification Center

Notification Center merupakan salah satu prioritas utama.

BILIK memiliki tiga role utama:

1. Warga.
2. Admin.
3. Super Admin.

Tidak ada role terpisah bernama Pustakawan.

Notification Center harus mempunyai konteks yang berbeda:

- Warga hanya menerima notifikasi pribadi miliknya.
- Admin hanya menerima notifikasi operasional yang membutuhkan perhatian atau tindakan administratif.
- Super Admin hanya menerima notifikasi teknis dan sistem sesuai permission.

Realtime harus memperbarui:

- Daftar notifikasi.
- Jumlah notifikasi belum dibaca.
- Perubahan status sudah dibaca.
- Notifikasi baru.
- Penghapusan notifikasi apabila memang diizinkan.

Ketentuan:

- Unread count harus terpisah berdasarkan konteks.
- Notifikasi dari konteks Warga tidak boleh muncul pada konteks Admin.
- Notifikasi Admin tidak boleh tercampur dengan notifikasi Super Admin.
- Pengguna yang mempunyai lebih dari satu role tetap harus memperoleh data berdasarkan konteks aplikasi yang sedang digunakan.
- Perubahan status baca harus tersimpan di database.
- Jangan menjadikan state React sebagai sumber kebenaran status baca.
- Setelah browser direload, status baca harus tetap konsisten.
- Event Realtime tidak boleh mengakibatkan notifikasi ganda.

Ketika menerima event perubahan notifikasi, gunakan record ID yang valid untuk memperbarui state atau melakukan refetch melalui endpoint/server-side data access yang sudah tersedia.

## 4.2. Pengajuan Peminjaman dan Antrean Buku

BILIK mempunyai dua mekanisme layanan:

1. Pengajuan Peminjaman.
2. Antrean Buku.

Pada tingkat database, keduanya menggunakan tabel `reservasi` dengan kolom `jenis`:

- `pengajuan` untuk Pengajuan Peminjaman.
- `antre` untuk Antrean Buku.

**Jangan membuat tabel, modul, atau proses Reservasi baru yang menduplikasi kedua mekanisme tersebut. Jangan mengganti tabel `reservasi` hanya karena istilah UI berbeda.**

Realtime dapat digunakan untuk memperbarui:

- Status pengajuan.
- Status antrean.
- Posisi antrean.
- Ketersediaan eksemplar.
- Alokasi eksemplar untuk pengambilan.
- Kedaluwarsa kesempatan pengambilan.
- Pembatalan pengajuan atau antrean.
- Perubahan status akibat validasi FIFO.

Contoh perilaku:

Ketika Warga A berhasil mengajukan peminjaman, halaman Admin dapat memperlihatkan pengajuan baru tanpa refresh manual.

Ketika pengajuan dibatalkan atau kedaluwarsa, perubahan ketersediaan eksemplar dapat diperbarui pada tampilan yang relevan.

Ketika proses FIFO mempromosikan anggota antrean berikutnya, anggota tersebut memperoleh informasi terbaru tanpa harus membuka ulang halaman.

**Realtime hanya menyinkronkan tampilan. Aturan bisnis, validasi, alokasi eksemplar, dan pemrosesan FIFO tetap dijalankan oleh backend.**

Jangan memindahkan business logic transaksi ke client component.

## 4.3. Meja Sirkulasi

Admin harus memperoleh pembaruan informasi ketika terdapat perubahan transaksi yang relevan.

Contoh:

- Pengajuan peminjaman baru.
- Pengajuan yang sudah dibatalkan.
- Pengajuan yang kedaluwarsa.
- Perubahan alokasi eksemplar.
- Peminjaman yang berhasil dikonfirmasi.
- Pengembalian buku.
- Perubahan kondisi eksemplar.

Namun, Realtime tidak boleh menggantikan proses pemindaian kartu anggota dan barcode eksemplar.

Ketentuan:

- Pemindaian kartu anggota tetap diperlukan.
- Pemindaian barcode eksemplar tetap diperlukan.
- Peminjaman baru aktif setelah Admin mengonfirmasi penyerahan buku secara fisik.
- Klik notifikasi atau menerima event Realtime tidak boleh menyelesaikan checkout secara otomatis.

## 4.4. Inventaris dan Eksemplar

Realtime dapat digunakan untuk memperbarui informasi koleksi dan eksemplar yang relevan.

Contoh:

- Eksemplar dialokasikan.
- Eksemplar mulai dipinjam.
- Eksemplar dikembalikan.
- Kondisi eksemplar berubah.
- Eksemplar ditetapkan sebagai rusak atau hilang.
- Eksemplar ditemukan kembali dan dinyatakan layak dipinjam.

Pahami terlebih dahulu bahwa kondisi fisik dan status sirkulasi merupakan dua konsep berbeda.

Kondisi fisik yang berlaku:
- Normal/Baik.
- Rusak.
- Hilang.

Status sirkulasi harus mengikuti enum dan konvensi yang sudah ada.

Jangan menyatukan kedua dimensi tersebut menjadi satu status baru tanpa audit database.

## 4.5. Peminjaman, Pengembalian, dan Denda

Realtime dapat digunakan untuk memperbarui:

- Daftar peminjaman aktif.
- Riwayat peminjaman.
- Riwayat pengembalian.
- Status keterlambatan.
- Saldo denda.
- Penambahan denda harian.
- Status pelunasan denda.

Aturan penting:

- Denda tetap dihitung oleh backend/scheduler.
- Pembayaran tetap dikonfirmasi Admin.
- Realtime tidak boleh mengubah tagihan secara langsung.
- Penambahan denda harus tetap mengikuti mekanisme idempotensi yang sudah ditentukan.
- Peminjaman dan pengembalian tetap tercatat dalam Transaction History.
- Perubahan administratif tetap tercatat dalam Audit Log.

Jangan melakukan subscribe terhadap seluruh tabel database tanpa alasan. Pilih entitas dan event yang memang dibutuhkan oleh halaman terkait.

---

# BAGIAN 5 — POLA IMPLEMENTASI REALTIME

Buat implementasi yang terstruktur dan dapat digunakan kembali.

## 5.1. Supabase client

Apabila browser Realtime memang diperlukan dan mekanisme autentikasinya telah dinyatakan aman:

- Gunakan client singleton yang sesuai dengan dependency dan versi proyek.
- Gunakan pendekatan resmi Supabase yang kompatibel dengan Next.js.
- Jangan membuat instance client berkali-kali setiap component render.
- Jangan mencampurkan browser client dan server client.
- Jangan menggunakan service role di browser.

Gunakan `@supabase/ssr` apabila memang diperlukan oleh mekanisme SSR atau Supabase Auth yang digunakan.

Jangan membuat Supabase Auth baru hanya untuk mengikuti pola repository referensi apabila BILIK memang menggunakan autentikasi custom.

## 5.2. Subscription lifecycle

Setiap subscription harus:

1. Mempunyai nama channel yang jelas.
2. Mendengarkan tabel dan event yang memang diperlukan.
3. Menggunakan filter apabila sesuai dan didukung.
4. Memproses event secara konsisten.
5. Memperbarui state atau melakukan refetch.
6. Melakukan cleanup menggunakan mekanisme `removeChannel` ketika component unmount.
7. Memperhatikan perubahan identitas pengguna dan konteks aplikasi.
8. Menangani koneksi yang gagal atau terputus.
9. Mencegah subscription ganda.
10. Tidak menyebabkan event lama mengembalikan state ke kondisi sebelumnya.

Jangan membuat subscription global tanpa kebutuhan.

Hindari terlalu banyak channel yang mendengarkan tabel sama dari berbagai component.

Gunakan satu pola pengelolaan subscription yang konsisten dan mudah diaudit.

## 5.3. Pengambilan data lengkap

Payload Postgres Changes tidak boleh diasumsikan sudah memiliki seluruh relasi yang dibutuhkan UI.

Ketika suatu event diterima:

1. Identifikasi record yang berubah.
2. Validasi apakah record tersebut relevan dengan konteks halaman.
3. Ambil data lengkap melalui endpoint, server action, atau service yang sudah berlaku di BILIK.
4. Pastikan autentikasi dan permission diperiksa di server.
5. Perbarui tampilan menggunakan data terbaru.

Gunakan Prisma untuk pengambilan data dan relasi apabila Prisma memang menjadi data access layer yang berlaku di proyek.

Jangan mengakses data privat secara langsung dari browser untuk menghindari pemeriksaan permission backend.

## 5.4. Optimistic update

Optimistic update boleh digunakan apabila memberikan manfaat nyata terhadap pengalaman pengguna.

Ketentuan:

- State sementara harus dapat dibedakan dari data yang sudah tersimpan.
- Event Realtime tidak boleh menyebabkan item muncul dua kali.
- Kegagalan mutasi harus mengembalikan state ke keadaan yang benar.
- Event yang datang terlambat tidak boleh menimpa data yang lebih baru.
- Jangan menganggap optimistic update sebagai bukti transaksi berhasil.

---

# BAGIAN 6 — PERBAIKAN KONSISTENSI DATA

Implementasi BILIK harus memperhatikan kemungkinan event ganda, event terlambat, koneksi terputus, dan perubahan bersamaan.

## 6.1. Optimistic concurrency control

Audit tabel dan proses yang berpotensi mengalami perubahan bersamaan.

Periksa apakah kolom `updatedAt`, version, timestamp, atau mekanisme kontrol perubahan sudah tersedia.

Apabila diperlukan:

- Gunakan versioning atau mekanisme optimistic concurrency control yang sesuai.
- Pada operasi UPDATE, validasi bahwa versi data masih sama dengan versi yang dibaca.
- Jika data sudah berubah, jangan menimpa perubahan terbaru.
- Berikan respons konflik yang dapat dipahami.
- Lakukan refetch agar pengguna memperoleh kondisi terbaru.

Jangan menambahkan kolom `version` ke semua tabel secara otomatis.

Gunakan mekanisme yang sudah tersedia apabila cukup untuk menjamin konsistensi.

## 6.2. Deduplication event

Jangan menggunakan heuristik ID seperti `temp-*` sebagai satu-satunya cara mencocokkan optimistic record dengan event database.

Untuk proses yang memang membutuhkan identitas mutasi:

- Evaluasi penggunaan `client_mutation_id` berupa UUID.
- Pastikan identifier dibuat dengan benar.
- Pastikan event INSERT dapat dicocokkan dengan mutasi asal.
- Pastikan idempotensi backend tetap menjadi pengaman utama.

Jangan menambahkan kolom tersebut ke semua model apabila tidak dibutuhkan.

## 6.3. Database constraint

Audit aturan bisnis yang memerlukan perlindungan di tingkat database.

Contoh area yang perlu diperiksa:

- Duplikasi antrean aktif yang tidak diperbolehkan.
- Pengajuan aktif yang saling bertentangan.
- Alokasi satu eksemplar kepada lebih dari satu pengguna.
- Penambahan denda harian ganda pada tanggal yang sama.
- Pembayaran yang tercatat berulang akibat retry.

Gunakan constraint, unique index, transaksi, atau mekanisme database lain sesuai struktur aktual.

Jangan menambahkan unique constraint hanya berdasarkan contoh. Pastikan aturan tersebut benar-benar sesuai dengan business logic BILIK dan data yang sudah tersimpan.

## 6.4. Race condition transaksi

Untuk proses seperti:

- Pengajuan peminjaman.
- Alokasi eksemplar.
- Promosi antrean FIFO.
- Pembatalan pengajuan.
- Kedaluwarsa pengambilan.
- Pengembalian buku.
- Penambahan denda.

Pastikan perubahan data dijalankan secara konsisten melalui backend dan transaksi database jika diperlukan.

Realtime hanya menginformasikan hasil perubahan. Realtime bukan pengganti transaksi database maupun mekanisme locking.

---

# BAGIAN 7 — KEAMANAN REALTIME DAN ROW LEVEL SECURITY

Ini merupakan bagian wajib karena BILIK menyimpan data pribadi anggota dan data operasional perpustakaan.

## 7.1. Akses tabel

Sebelum mengaktifkan tabel pada publication:

1. Audit apakah tabel berada pada schema `public` atau schema lain.
2. Audit RLS.
3. Audit privilege `SELECT`.
4. Audit policy berdasarkan pengguna.
5. Audit kebutuhan akses masing-masing role.
6. Audit apakah data tersebut memang perlu dikirim ke browser.

Jangan melakukan:

`GRANT SELECT ON ALL TABLES TO anon;`

Jangan memberikan akses baca publik secara massal kepada tabel pengguna, notifikasi, peminjaman, antrean, denda, atau pembayaran.

Pemberian privilege database harus berdasarkan kebutuhan yang telah diaudit.

## 7.2. RLS

Jika akses browser membutuhkan Supabase Auth:

- Pastikan identitas Supabase Auth benar-benar terhubung dengan identitas BILIK.
- Policy harus membatasi akses ke record yang memang boleh dibaca pengguna.
- Jangan hanya menggunakan `TO authenticated` tanpa pembatasan kepemilikan atau permission.
- Jangan menggunakan user metadata yang dapat diubah pengguna sebagai sumber otorisasi.
- Pastikan policy UPDATE memiliki `USING` dan `WITH CHECK` jika memang diperlukan.

Jika BILIK menggunakan autentikasi custom:

- Jangan membuat policy seolah-olah identitas pengguna sudah terhubung dengan `auth.uid()`.
- Rancang jembatan autentikasi yang aman terlebih dahulu.
- Jika tidak memungkinkan, jangan membuka tabel pribadi melalui browser Realtime.
- Gunakan pendekatan server-mediated yang sesuai dengan arsitektur aplikasi.

## 7.3. Publication dan REPLICA IDENTITY

Buat SQL setup Realtime yang mengikuti struktur aktual BILIK.

SQL harus:

- Memeriksa keberadaan publication.
- Menambahkan tabel yang benar-benar diperlukan.
- Mencegah penambahan tabel secara berulang.
- Mengatur `REPLICA IDENTITY FULL` hanya untuk tabel yang membutuhkannya.
- Menghindari perubahan schema yang tidak diperlukan.
- Tidak memberikan privilege secara massal tanpa audit.

Ingat bahwa `REPLICA IDENTITY FULL` bukan pengganti RLS dan tidak otomatis membuat akses data aman.

Untuk event DELETE, jangan mengasumsikan seluruh data lama selalu tersedia dalam payload meskipun REPLICA IDENTITY sudah FULL.

Jika membutuhkan informasi lengkap record yang dihapus, gunakan strategi pengambilan data atau pencatatan yang aman dan sesuai kebutuhan.

---

# BAGIAN 8 — BROADCAST, PRESENCE, DAN FALLBACK

Jangan menggunakan seluruh fitur Supabase Realtime hanya karena tersedia.

## 8.1. Postgres Changes

Prioritaskan Postgres Changes untuk kebutuhan sinkronisasi perubahan data database yang memang diperlukan oleh BILIK.

Gunakan filter dan batasi jumlah event yang diterima.

Jangan subscribe ke semua tabel apabila hanya beberapa entitas yang dibutuhkan halaman.

## 8.2. Broadcast dan Presence

Evaluasi Broadcast atau Presence hanya jika memiliki kebutuhan yang nyata.

Contohnya:

- Beberapa Admin mengerjakan data operasional secara bersamaan.
- Indikator Admin lain sedang membuka atau memproses transaksi tertentu.
- Pembaruan sementara yang tidak perlu disimpan sebagai record bisnis.

Jangan membuat fitur "sedang diedit" apabila belum ada kebutuhan operasionalnya.

Jangan menggunakan Presence sebagai pengganti status transaksi permanen.

## 8.3. Polling fallback

Realtime dapat mengalami keterputusan jaringan atau koneksi yang tidak stabil.

Pertahankan atau buat fallback polling untuk data yang benar-benar membutuhkan pembaruan berkala.

Ketentuan:

- Gunakan interval yang masuk akal.
- Hindari polling terlalu agresif.
- Hindari polling ganda pada component yang sama.
- Hentikan polling ketika tidak diperlukan.
- Pertimbangkan status tab aktif dan koneksi browser.
- Setelah reconnect, lakukan sinkronisasi ulang dari database.
- Jangan menganggap seluruh event selama disconnect pasti diterima.

Untuk notifikasi, interval fallback dapat dievaluasi berdasarkan implementasi yang sudah tersedia. Jangan memaksakan interval 60 detik apabila mekanisme lain yang lebih sesuai sudah digunakan.

---

# BAGIAN 9 — PENERAPAN SECARA BERTAHAP

Implementasi dilakukan berdasarkan hasil audit dan prioritas.

Urutan yang disarankan:

## Tahap 1 — Fondasi

- Audit autentikasi.
- Audit permission.
- Audit database dan RLS.
- Audit konfigurasi Supabase.
- Tentukan arsitektur Realtime yang aman.
- Tentukan daftar tabel yang benar-benar dibutuhkan.

Jangan melakukan perubahan database production pada tahap ini.

## Tahap 2 — Notification Center

Implementasikan pembaruan realtime untuk:

- Notifikasi Warga.
- Notifikasi Admin.
- Notifikasi Super Admin.

Pastikan konteks tidak tercampur dan status baca tetap tersimpan di database.

## Tahap 3 — Pengajuan dan Antrean

Implementasikan pembaruan realtime untuk:

- Pengajuan baru.
- Perubahan status pengajuan.
- Perubahan posisi antrean.
- Promosi antrean.
- Pembatalan.
- Kedaluwarsa pengambilan.

Jangan mengubah aturan bisnis FIFO yang sudah ditetapkan.

## Tahap 4 — Meja Sirkulasi dan Inventaris

Implementasikan pembaruan tampilan untuk:

- Pengajuan yang menunggu pengambilan.
- Checkout yang telah dikonfirmasi.
- Pengembalian.
- Perubahan kondisi eksemplar.
- Ketersediaan koleksi.

Pastikan proses scan dan konfirmasi fisik tetap berjalan sebagaimana mestinya.

## Tahap 5 — Peminjaman dan Denda

Implementasikan pembaruan tampilan untuk:

- Peminjaman aktif.
- Pengembalian.
- Keterlambatan.
- Penambahan denda.
- Pembayaran yang dikonfirmasi.

Jangan memindahkan penghitungan denda ke Realtime atau browser.

## Tahap 6 — Optimasi dan Pengujian

- Deduplication.
- Optimistic concurrency.
- Reconnect.
- Polling fallback.
- Pengujian permission.
- Pengujian multi-session.
- Pengujian beban subscription secara wajar.

Jangan memaksakan implementasi semua tahap sekaligus apabila tahap sebelumnya masih memiliki masalah.

---

# BAGIAN 10 — ACCEPTANCE CRITERIA

## A. Repository dan Arsitektur

- [ ] Repository BILIK sudah diaudit.
- [ ] Repository LACAK hanya menjadi referensi.
- [ ] Tidak ada struktur atau business logic LACAK yang disalin secara membabi buta.
- [ ] Sistem autentikasi BILIK tidak dirusak.
- [ ] Prisma tetap mengikuti konvensi data access yang berlaku.
- [ ] Tidak terjadi schema drift yang tidak disengaja.
- [ ] Dependency tidak diduplikasi.

## B. Supabase Security

- [ ] Environment variable diperiksa.
- [ ] Secret tidak terekspos ke browser.
- [ ] Tidak ada akses SELECT publik massal terhadap tabel privat.
- [ ] RLS diaudit.
- [ ] Publication hanya berisi tabel yang diperlukan.
- [ ] REPLICA IDENTITY diatur sesuai kebutuhan.
- [ ] Identitas pengguna Realtime dapat divalidasi dengan aman.
- [ ] Permission tetap diperiksa di server.
- [ ] Pengguna tidak dapat menerima data pengguna lain.

## C. Notification Center

- [ ] Notifikasi Warga diperbarui secara realtime.
- [ ] Notifikasi Admin diperbarui secara realtime.
- [ ] Notifikasi Super Admin diperbarui secara realtime.
- [ ] Konteks notifikasi tidak tercampur.
- [ ] Unread count diperbarui dengan benar.
- [ ] Status baca tersimpan di database.
- [ ] Status baca bertahan setelah reload.
- [ ] Tidak terjadi notifikasi ganda akibat event Realtime.
- [ ] Deep link tetap mengarah ke halaman operasional yang benar.

## D. Pengajuan dan Antrean

- [ ] Pengajuan baru terlihat pada tampilan Admin tanpa refresh manual.
- [ ] Perubahan status pengajuan tersinkronisasi.
- [ ] Perubahan posisi antrean tersinkronisasi.
- [ ] Promosi FIFO tersinkronisasi.
- [ ] Pembatalan antrean tersinkronisasi.
- [ ] Kedaluwarsa pengambilan tersinkronisasi.
- [ ] Tidak ada konflik alokasi eksemplar.
- [ ] Tabel `reservasi` dan kolom `jenis` tetap mengikuti struktur aktual BILIK.

## E. Sirkulasi dan Inventaris

- [ ] Status checkout diperbarui.
- [ ] Pengembalian diperbarui.
- [ ] Kondisi eksemplar diperbarui.
- [ ] Ketersediaan katalog konsisten.
- [ ] Pemindaian kartu anggota tetap wajib.
- [ ] Pemindaian barcode eksemplar tetap wajib.
- [ ] Realtime tidak mengonfirmasi transaksi secara otomatis.

## F. Konsistensi Data

- [ ] Event ganda tidak menghasilkan record ganda.
- [ ] Event yang terlambat tidak menimpa state lebih baru.
- [ ] Perubahan bersamaan ditangani.
- [ ] Transaksi backend tetap menjadi sumber kebenaran.
- [ ] Kegagalan koneksi tidak menyebabkan data hilang.
- [ ] Setelah reconnect, aplikasi melakukan sinkronisasi ulang.

## G. Fallback dan Lifecycle

- [ ] Subscription mempunyai cleanup.
- [ ] Tidak ada subscription ganda.
- [ ] Reconnect ditangani.
- [ ] Polling fallback berfungsi jika diperlukan.
- [ ] Polling tidak berjalan secara berlebihan.
- [ ] Tidak ada kebocoran subscription ketika berpindah halaman.

---

# BAGIAN 11 — BATASAN IMPLEMENTASI

1. Jangan merombak desain UI BILIK.
2. Jangan membuat ulang Notification Center jika komponen yang ada masih dapat dikembangkan.
3. Jangan membuat tabel database baru tanpa kebutuhan yang terbukti.
4. Jangan mengubah enum atau nama kolom tanpa audit dampak.
5. Jangan membuat role Pustakawan.
6. Jangan membuat proses Reservasi terpisah dari Pengajuan Peminjaman dan Antrean Buku.
7. Jangan memindahkan validasi business logic ke browser.
8. Jangan melewati permission backend.
9. Jangan memberikan akses database publik secara luas.
10. Jangan menghapus mekanisme fallback yang masih diperlukan.
11. Jangan mengimplementasikan Broadcast atau Presence tanpa kebutuhan nyata.
12. Jangan melakukan perubahan production database tanpa persetujuan.
13. Jangan menambahkan fitur yang tidak diminta.
14. Jangan mengklaim implementasi berhasil sebelum pengujian benar-benar dilakukan.

---

# BAGIAN 12 — LAPORAN HASIL PEKERJAAN

Setelah implementasi, sampaikan laporan yang dapat diverifikasi.

Isi laporan:

### 1. Hasil Audit
- Kondisi awal arsitektur.
- Konfigurasi Supabase yang sudah ada.
- Sistem autentikasi yang digunakan.
- Tabel yang dipilih untuk Realtime.
- Tabel yang tidak dipilih beserta alasannya.

### 2. Arsitektur Realtime
- Diagram alur data.
- Mekanisme autentikasi.
- Mekanisme RLS dan permission.
- Mekanisme subscription.
- Mekanisme pengambilan data lengkap.
- Mekanisme reconnect dan fallback.

### 3. Perubahan Source Code
- File yang dibuat.
- File yang diubah.
- Dependency yang ditambahkan atau diperbarui.
- Komponen yang digunakan kembali.

### 4. Perubahan Database
- SQL yang dibuat.
- Publication yang diubah.
- Pengaturan REPLICA IDENTITY.
- RLS dan policy yang diubah.
- Migration yang ditambahkan.
- Dampak terhadap data dan struktur lama.

### 5. Hasil Pengujian
- TypeScript typecheck.
- ESLint.
- Unit test.
- Integration test.
- Build produksi.
- Pengujian realtime antar-session.
- Pengujian isolasi data antar-role.
- Pengujian reconnect.
- Pengujian tidak terjadinya event ganda.

### 6. Pekerjaan yang Belum Selesai
Jelaskan:
- Bagian yang belum diimplementasikan.
- Kendala teknis.
- Kebutuhan konfigurasi manual.
- Perubahan production yang menunggu persetujuan.
- Risiko yang masih perlu diperiksa.

**Jangan menyatakan seluruh implementasi berhasil hanya karena typecheck atau lint lulus.**

---

# INSTRUKSI AKHIR

Terapkan Supabase Realtime sebagai mekanisme sinkronisasi perubahan data pada BILIK, bukan sebagai pengganti backend, Prisma, database transaction, autentikasi, maupun business logic perpustakaan.

Prioritaskan keamanan data, konsistensi transaksi, isolasi notifikasi berdasarkan konteks, dan kestabilan aplikasi.

Mulai dengan audit repository dan perancangan arsitektur. Setelah itu, implementasikan secara bertahap berdasarkan kebutuhan aktual BILIK.

Pertahankan seluruh fitur perpustakaan yang sudah berjalan dengan benar.

Jangan melakukan perubahan database production sebelum mendapatkan persetujuan eksplisit.

**Prinsip utama: Realtime harus membuat BILIK lebih responsif tanpa membuat data lebih terbuka, transaksi lebih rentan, atau arsitektur lebih rumit.**

## ADDENDUM — PERUBAHAN KONSEP RESERVASI MENJADI AJUAN

Ubah konsep dan terminologi **Reservasi** menjadi **Ajuan** pada sistem BILIK. Istilah Ajuan lebih tepat karena menggambarkan tindakan Warga yang mengajukan permintaan peminjaman buku ataupun Ajukan Perpanjangan.

### Ketentuan Terminologi

Gunakan istilah berikut secara konsisten:

1. **Ajuan Peminjaman**: Warga mengajukan peminjaman ketika tersedia eksemplar buku yang dapat dipinjam.
2. **Antrean Buku**: Warga mendaftarkan diri ketika seluruh eksemplar buku sedang tidak tersedia.

Jangan menggunakan istilah Reservasi sebagai nama fitur, menu, halaman, atau proses bisnis yang ditampilkan kepada pengguna.

### Penyesuaian Teknis

Audit seluruh implementasi yang masih menggunakan konsep atau penamaan Reservasi, meliputi:

- Prisma model dan database table.
- Kolom dan enum terkait.
- API endpoint dan request/response.
- Service dan repository.
- Business logic.
- Komponen frontend.
- Notification Center.
- Transaction History dan Audit Log.
- Dokumentasi serta validasi.

Selaraskan penamaan teknis menjadi Ajuan apabila memang sesuai dengan struktur dan konvensi proyek.

Apabila tabel atau model saat ini masih bernama `reservasi`, evaluasi kemungkinan migrasi menjadi `ajuan`. Jika dilakukan, pastikan migrasi aman, seluruh data historis dan relasi tetap utuh, serta tidak menimbulkan schema drift.

Jangan sekadar mengganti teks UI apabila konsep dan penamaan teknis masih menggunakan istilah lama tanpa alasan kompatibilitas yang jelas.

### Batasan

- Ajuan Peminjaman dan Antrean Buku tetap merupakan dua mekanisme bisnis yang berbeda.
- Jangan menggabungkan alur bisnis keduanya.
- Jangan membuat tabel atau mekanisme duplikat.
- Pertahankan seluruh data historis.
- Jangan mengubah aturan FIFO, alokasi eksemplar, batas pengambilan 24 jam, maupun validasi peminjaman yang sudah ditetapkan.
- Periksa seluruh dampak perubahan nama terhadap API, migration, relasi, dan fitur yang sudah berjalan sebelum implementasi.

Setelah audit, laporkan penamaan lama, penamaan baru, bagian yang perlu diubah, dan dampak migrasinya. Jangan melakukan migrasi database production tanpa persetujuan eksplisit.

**Tujuan akhir: BILIK menggunakan konsep Ajuan Peminjaman dan Antrean Buku secara konsisten, baik dalam terminologi bisnis maupun implementasi teknis.**