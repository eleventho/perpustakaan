# BILIK — Standar Routing, Rendering, Performa, Optimasi Aset, dan Halaman Layanan & Ketentuan

**Jenis dokumen:** Spesifikasi audit dan implementasi  
**Target lokasi di repository:** `docs/standar-routing-rendering-performa-layanan-ketentuan.md`  
**Proyek:** BILIK — Basis Informasi & Literasi Islam Terpadu Kejuruan  
**Platform:** Next.js App Router, TypeScript, Prisma, PostgreSQL/Supabase  

---

## 1. Tujuan

Lakukan audit dan penyempurnaan arsitektur halaman BILIK agar pengalaman bagian publik terasa seperti katalog e-commerce modern: cepat dibuka, pencarian dan penelusuran buku responsif, konten dimuat sesuai kebutuhan, dan navigasi konsisten. Namun, BILIK tetap merupakan aplikasi perpustakaan, bukan toko online. Istilah, alur, dan CTA harus mengikuti proses perpustakaan seperti melihat detail buku, Ajuan Peminjaman, dan Antrean Buku—bukan keranjang belanja atau checkout pembelian.

Pekerjaan mencakup:

1. Pembuatan halaman **Layanan & Ketentuan** dengan layout mandiri tanpa header dan footer publik.
2. Audit dan klasifikasi seluruh route berdasarkan fungsi dan kebutuhan rendering.
3. Penetapan strategi Server Components, Client Components, prerendering, dynamic rendering, caching, revalidation, dan streaming.
4. Optimasi katalog buku, pencarian, filter, pagination, dan pemuatan bertahap saat scroll.
5. Audit query Prisma, indeks database, payload, dan pembaruan data.
6. Audit aset gambar dan font; optimasi format hanya jika hasil pengukuran mendukung.
7. Pembersihan file kosong atau aset tidak terpakai dengan verifikasi referensi.
8. Pengujian performa, aksesibilitas, SEO, dan regresi.

**Instruksi terpenting:** jangan mulai dengan merombak folder atau mengganti strategi rendering secara massal. Audit kondisi aktual repository dan versi dependency terlebih dahulu. Pertahankan implementasi yang sudah benar.

---

## 2. Audit awal repository

Periksa source of truth proyek sebelum menentukan implementasi:

- `package.json` dan lockfile untuk memastikan versi Next.js, React, Prisma, dan dependency.
- `next.config.*`, konfigurasi TypeScript, Tailwind/CSS, dan konfigurasi image.
- Seluruh struktur `src/app` atau `app`, termasuk `layout`, `page`, `loading`, `error`, `not-found`, route handlers, dan route groups.
- Provider global, autentikasi, sesi, permission, notification context, serta komponen navigasi.
- Service/repository Prisma, query katalog, pencarian, filter, dan pagination.
- Semua komponen kartu buku, sampul, banner, carousel, dan daftar rekomendasi.
- `public/`, folder aset, file Markdown di `docs/`, dan referensi gambar/desain.
- Metadata, sitemap, robots, canonical URL, dan structured data jika tersedia.
- Cache/revalidation, React Suspense, lazy loading, prefetching, serta mekanisme realtime yang telah dipakai.

Hasil audit harus memetakan:

- Route yang sudah ada dan URL publik aktual.
- Layout yang digunakan setiap route.
- Apakah route bersifat publik, personal, administratif, atau mandiri.
- Sumber data dan query yang dipanggil.
- Rendering/caching yang terjadi saat ini.
- Komponen Client yang benar-benar membutuhkan interaktivitas.
- Route yang memuat seluruh record atau payload terlalu besar.
- Aset yang kosong, duplikat, besar, atau tidak lagi direferensikan.
- Risiko cache data personal atau data ketersediaan yang sudah kedaluwarsa.

Jangan mengarang struktur route. Contoh klasifikasi dalam dokumen ini adalah pedoman, bukan perintah untuk memaksa nama folder atau URL baru.

---

## 3. Halaman Layanan & Ketentuan

### 3.1. Tujuan dan posisi halaman

Halaman **Layanan & Ketentuan** adalah halaman informasi mandiri yang menjelaskan layanan perpustakaan dan aturan penggunaannya. Halaman ini bukan bagian dari alur penelusuran katalog yang membutuhkan header/footer publik lengkap.

Ketentuan layout:

- Jangan tampilkan header publik, navbar katalog, search bar global, footer publik, atau elemen storefront lainnya.
- Sediakan tombol/link **Kembali ke Beranda** di pojok kiri atas.
- Tombol tersebut mengarah ke route beranda publik BILIK yang benar-benar digunakan. Jangan hanya mengandalkan `history.back()` karena halaman mungkin dibuka langsung dari bookmark atau tautan eksternal.
- Halaman harus tetap memakai identitas visual BILIK: tipografi, warna, spacing, border, dan komponen yang konsisten. Layout mandiri bukan berarti tampilannya terputus dari design system.
- Gunakan lebar konten yang nyaman dibaca, hirarki heading jelas, daftar/tabel seperlunya, dan jarak antarbagian konsisten.
- Pada layar kecil, konten harus mengalir satu kolom tanpa overflow horizontal.
- Sediakan anchor/daftar isi apabila dokumen cukup panjang.
- Pastikan fokus keyboard terlihat, tombol memiliki label yang jelas, dan struktur heading semantik.

### 3.2. Isi halaman

Susun isi berdasarkan aturan bisnis BILIK yang sudah disahkan dan dokumentasi proyek. Struktur awal yang perlu diaudit dan diisi:

1. **Tentang Layanan BILIK** — penjelasan singkat fungsi perpustakaan digital dan layanan fisiknya.
2. **Keanggotaan dan Akun** — siapa yang dapat menggunakan layanan, proses akun, serta aturan email/OTP berdasarkan implementasi aktual.
3. **Penelusuran Koleksi** — cara mencari buku, melihat detail, status ketersediaan, penulis, kategori, dan informasi eksemplar yang memang boleh ditampilkan.
4. **Ajuan Peminjaman** — persyaratan, proses Ajuan ketika eksemplar tersedia, alokasi buku, batas pengambilan 24 jam, dan konfirmasi fisik oleh Admin.
5. **Antrean Buku** — kapan antrean digunakan, urutan FIFO, validasi ulang ketika mendapat giliran, dan kedaluwarsa kesempatan pengambilan.
6. **Pengambilan dan Checkout** — kewajiban membawa/memindai kartu anggota serta pemindaian barcode eksemplar oleh Admin.
7. **Masa Peminjaman dan Pengembalian** — lama pinjaman, jatuh tempo, prosedur pengembalian, dan aturan perpanjangan hanya jika fiturnya memang tersedia.
8. **Keterlambatan dan Denda** — rumus/tarif yang benar-benar berlaku dari konfigurasi kebijakan, waktu perhitungan, pembayaran sekaligus, dan konfirmasi Admin.
9. **Buku Rusak atau Hilang** — kewajiban pelaporan dan penanganan sesuai kebijakan institusi yang telah disetujui.
10. **Bantuan dan Kontak** — gunakan kontak resmi yang benar-benar tersedia di dokumen/informasi institusi.
11. **Riwayat Perubahan Ketentuan** — tampilkan tanggal berlaku atau pembaruan hanya jika datanya tersedia dan disetujui.

**Jangan mengarang kebijakan.** Jangan menetapkan nominal denda, durasi pinjaman, sanksi kehilangan, batas jumlah buku, kontak, jam layanan, atau persyaratan baru hanya berdasarkan perkiraan. Jika ketentuan belum diputuskan, tandai sebagai belum tersedia untuk dikonfirmasi; jangan menampilkannya seolah-olah kebijakan resmi.

### 3.3. Rendering halaman

- Halaman Layanan & Ketentuan sebaiknya menjadi Server Component dan diprerender/cache karena kontennya relatif stabil.
- Hindari Client Component untuk seluruh halaman hanya demi tombol kembali atau daftar isi sederhana.
- Gunakan Client Component hanya untuk interaksi yang benar-benar diperlukan, misalnya daftar isi interaktif jika native anchor tidak memadai.
- Jangan melakukan query data transaksi atau notifikasi pada halaman ini.
- Sediakan metadata judul dan deskripsi yang sesuai.

---

## 4. Klasifikasi route dan layout

Lakukan inventaris seluruh route aktual, lalu kelompokkan berdasarkan fungsi. Gunakan Route Groups Next.js bila bermanfaat untuk mengorganisasi layout tanpa mengubah URL. Jangan memindahkan route secara massal sebelum memeriksa dampak URL, middleware/proxy, import alias, metadata, dan link internal.

### 4.1. Kelompok konseptual

| Kelompok | Contoh halaman | Layout yang diharapkan | Sifat data |
|---|---|---|---|
| Public storefront | Beranda, katalog, kategori, detail buku | Header dan footer publik BILIK | Sebagian besar dapat diprerender/cache; data dinamis dipisah |
| Public standalone | Layanan & Ketentuan dan halaman informasi mandiri lain jika ada | Tanpa header/footer publik; navigasi kembali sederhana | Statis/cache |
| Authentication | Masuk dan halaman autentikasi yang tersedia | Layout autentikasi minimal sesuai desain | Bergantung sesi/request; jangan cache antar pengguna |
| Warga | Profil, aktivitas, Ajuan, antrean, peminjaman, notifikasi | Layout Warga | Personal, dinamis, permission-aware |
| Admin | Operasional perpustakaan, sirkulasi, koleksi, laporan, notifikasi Admin | Layout Admin | Dinamis, permission-aware, data paginated |
| Super Admin | Konfigurasi teknis dan monitoring sesuai permission | Layout Super Admin | Dinamis, sangat terbatas aksesnya |

Nama route di tabel hanya contoh kategori. Gunakan path yang telah berlaku di repository.

### 4.2. Prinsip route groups

- Route group seperti `(public)`, `(standalone)`, `(auth)`, atau kelompok lain boleh dipertimbangkan untuk membedakan layout.
- Nama folder dalam tanda kurung tidak menjadi bagian URL.
- Jangan membuat beberapa root layout tanpa alasan yang kuat. Perpindahan antar root layout dapat memicu full page load.
- Jangan sampai dua route group menghasilkan URL yang sama.
- Pertahankan URL publik yang sudah terindeks atau sudah dipakai oleh link internal. Jika URL harus berubah, buat redirect yang tepat dan periksa canonical/sitemap.
- Root layout sebaiknya hanya memuat elemen global yang memang harus berlaku lintas konteks. Header/footer ditempatkan pada layout kelompok yang sesuai.

### 4.3. Pemisahan layout

**Public storefront layout**
- Memuat header, navigasi, footer, dan komponen publik yang memang konsisten di halaman katalog.
- Jangan memasukkan provider Client atau script berat secara global jika hanya diperlukan pada beberapa halaman.
- Jangan membuat halaman publik menjadi Client Component hanya karena search bar atau carousel interaktif.

**Standalone layout**
- Tidak memuat header/footer storefront.
- Menyediakan tombol/link kembali ke beranda publik.
- Cocok untuk Layanan & Ketentuan jika audit route mendukung pemisahan layout.

**Warga/Admin/Super Admin layout**
- Tetap mengikuti layout dan permission masing-masing.
- Jangan mewarisi header/footer publik secara tidak sengaja.
- Jangan mencampur konteks notifikasi atau navigasi antar role.

---

## 5. Strategi rendering berdasarkan jenis halaman

Tidak ada satu metode rendering yang tepat untuk seluruh route. Tentukan strategi pada tingkat route dan, bila perlu, pada tingkat komponen/section.

### 5.1. Matriks strategi rendering

| Jenis halaman/data | Strategi yang diprioritaskan | Alasan dan batasan |
|---|---|---|
| Layanan & Ketentuan | Static prerender / cache | Konten stabil dan dapat dibaca tanpa query personal |
| Beranda publik | Static shell + cached sections + streaming section dinamis seperlunya | Konten utama tampil cepat; rak buku dapat dimuat terpisah |
| Master data publik yang jarang berubah | Cache dengan revalidation | Kategori/label boleh di-cache selama perubahan diinvalidasi dengan benar |
| Katalog dan hasil pencarian | Server-side query + server pagination; cache hanya bagian yang aman | URL filter/search dapat dibagikan; data tidak diunduh sekaligus |
| Detail buku | Server-rendered/prerendered metadata dan informasi stabil; availability dipisah sebagai data lebih segar | SEO tetap baik tanpa membuat stok/ketersediaan terlalu stale |
| Profil dan data pribadi Warga | Dynamic per request | Tidak boleh tercampur dalam cache lintas pengguna |
| Ajuan, antrean, peminjaman, notifikasi Warga | Dynamic per request; realtime/refetch sesuai kebutuhan | Status transaksi harus otoritatif dari backend |
| Admin dan Super Admin | Dynamic per request; query terukur dan paginated | Memerlukan autentikasi, permission, serta data terbaru |
| API mutation/transaksi | Server-side dan tidak dicache sebagai respons publik | Menjaga otorisasi dan konsistensi transaksi |

### 5.2. Server Components sebagai default

- Pertahankan Page dan Layout sebagai Server Components selama tidak memerlukan state/event browser.
- Batasi Client Components pada bagian yang memerlukan interaksi: input pencarian, filter interaktif, carousel, tombol favorit, pemuatan daftar berikutnya, atau subscription Realtime.
- Jangan menambahkan `use client` ke root layout atau seluruh halaman hanya untuk satu komponen interaktif.
- Lakukan query Prisma di server melalui service/repository yang telah berlaku.
- Pilih field seperlunya menggunakan `select`; hindari mengambil seluruh relasi jika kartu hanya membutuhkan judul, penulis, kategori, rating, dan cover.
- Hindari pola N+1 dan query berulang yang sebenarnya dapat digabung.
- Jalankan query independen secara paralel apabila aman dan memang tidak saling bergantung.

### 5.3. Caching dan revalidation

Sebelum memilih API cache, periksa versi Next.js dan konfigurasi `next.config.*`.

- Jika proyek memakai model caching lama, ikuti API yang sesuai dengan versi dan implementasi yang ada.
- Jika `cacheComponents` sudah digunakan dan cocok dengan versi Next.js, evaluasi `use cache`, `cacheLife`, `cacheTag`, `revalidateTag`, dan `updateTag` sesuai kebutuhan.
- Jangan mengaktifkan `cacheComponents` atau memigrasikan seluruh aplikasi ke model cache baru sebagai bagian dari pekerjaan kecil tanpa audit dampak.
- Gunakan tag berdasarkan domain data, misalnya katalog, detail buku, kategori, atau koleksi, setelah penamaan disesuaikan dengan konvensi repository.
- Setelah Admin menambah/mengubah/menghapus buku atau cover, invalidasi cache yang berkaitan.
- Pastikan perubahan status eksemplar juga memperbarui informasi ketersediaan yang ditampilkan.
- Untuk perubahan yang harus langsung terlihat oleh pengguna setelah mutasi, gunakan mekanisme invalidasi yang sesuai dengan jenis Server Action atau Route Handler.
- Jangan cache data pribadi, sesi, notifikasi personal, Ajuan, antrean pribadi, peminjaman personal, atau saldo denda lintas pengguna.
- Pisahkan informasi detail buku yang relatif stabil dari status ketersediaan eksemplar yang berubah lebih sering.

Jangan memilih angka revalidation seperti 60 detik hanya karena digunakan proyek referensi. Tentukan TTL berdasarkan toleransi stale data, frekuensi perubahan, dan mekanisme invalidasi aktual.

### 5.4. Streaming dan Suspense

- Gunakan `loading.tsx` untuk route segment yang membutuhkan fallback loading.
- Gunakan `Suspense` pada section yang lambat atau independen, bukan membungkus seluruh halaman dengan satu spinner tanpa konteks.
- Beranda dapat menampilkan shell, hero, heading, dan layout utama lebih dahulu, sementara section rekomendasi/koleksi menunggu data.
- Skeleton harus menyerupai bentuk konten sebenarnya agar tidak menyebabkan layout shift besar.
- Jangan menunda konten utama/hero di balik skeleton jika konten tersebut dapat dirender segera.
- Jangan menempatkan akses `cookies()`, `headers()`, atau query runtime yang lambat di layout global jika itu menghambat seluruh navigasi.

---

## 6. Katalog buku: progressive loading, pencarian, dan pagination

### 6.1. Prinsip utama

Jangan mengambil seluruh buku beserta seluruh relasinya ke browser lalu melakukan filter, sorting, dan pagination hanya di sisi client.

- Query katalog, pencarian, kategori, penulis, penerbit, status, dan pengurutan harus dijalankan di server/database jika cakupan data dapat bertambah.
- Gunakan parameter URL untuk state pencarian/filter/pagination yang perlu dapat dibagikan atau dibookmark.
- Query harus memvalidasi parameter, membatasi panjang pencarian, dan membatasi ukuran page size.
- Gunakan `select` untuk payload minimal.
- Evaluasi indeks berdasarkan query nyata dan `EXPLAIN ANALYZE`, jangan menambah indeks secara spekulatif.

### 6.2. Pemuatan bertahap saat scroll

Terapkan progressive loading untuk katalog panjang jika cocok dengan desain dan aksesibilitas.

- Halaman pertama dirender dari server agar konten awal dapat terlihat tanpa menunggu JavaScript client selesai.
- Ambil batch awal yang wajar. Jadikan **12 buku sebagai titik awal eksperimen**, bukan standar permanen. Sesuaikan dengan jumlah kolom, ukuran kartu, performa perangkat, dan hasil pengukuran.
- Ketika pengguna mendekati bagian bawah daftar, ambil batch berikutnya menggunakan cursor pagination.
- Gunakan stable ordering dengan tie-breaker unik agar item tidak terlewat atau muncul berulang ketika ada perubahan data.
- Tampilkan skeleton kartu untuk batch berikutnya.
- Sertakan tombol **Muat lebih banyak** sebagai kontrol yang dapat digunakan dengan keyboard dan pembaca layar. Infinite scroll tidak boleh menjadi satu-satunya cara menemukan buku.
- Cegah request ganda ketika observer berkali-kali aktif.
- Hentikan pemuatan ketika server menyatakan tidak ada halaman berikutnya.
- Pertahankan filter, sorting, dan pencarian pada request berikutnya.
- Jangan memuat seluruh cover gambar untuk halaman yang belum terlihat.
- Pertimbangkan URL pagination/canonical agar halaman katalog tetap dapat ditemukan crawler. Jangan membuat halaman berikutnya tidak dapat diakses tanpa interaksi browser.

### 6.3. Search dan filter

- Search/filter yang memengaruhi hasil database harus diproses server-side.
- Gunakan URL search params agar hasil pencarian bisa dibagikan dan dipulihkan setelah reload.
- Debounce input teks untuk menghindari request pada setiap karakter, tetapi jangan membuat UI terasa lamban.
- Pertahankan state filter yang aktif secara jelas dan sediakan cara menghapus filter.
- Empty state harus menjelaskan bahwa tidak ada hasil dan menawarkan tindakan menghapus/mengubah filter.
- Bedakan error jaringan dari hasil pencarian kosong.
- Terapkan pagination atau cursor berdasarkan query aktual; jangan hanya membagi array 100 data yang diambil sekali.
- Evaluasi PostgreSQL full-text search atau trigram hanya setelah pola pencarian dan kebutuhan kualitas hasil dianalisis.

### 6.4. Beranda dan rak buku

- Jangan memuat semua koleksi pada beranda.
- Setiap rak/section mengambil jumlah terbatas sesuai tujuan desain.
- Rak seperti buku terbaru, rekomendasi, populer, atau kategori hanya boleh ditampilkan jika definisi dan sumber datanya memang tersedia.
- Jangan mengarang label “populer” atau “terlaris” tanpa metrik yang mendukung.
- Jika section berada jauh di bawah viewport dan tidak memengaruhi SEO utama, pertimbangkan streaming/lazy data fetching.
- Gunakan skeleton lokal per-section, bukan memblokir seluruh beranda.
- Hindari duplicate query jika satu hasil dapat digunakan bersama secara aman.

---

## 7. Rendering detail buku dan SEO

- Judul buku, penulis, cover utama, sinopsis ringkas, dan metadata penting harus tersedia pada HTML hasil server rendering.
- Gunakan metadata statis atau `generateMetadata` berdasarkan data buku aktual.
- Periksa canonical URL agar variasi query/filter tidak menghasilkan duplikasi indeks yang tidak perlu.
- Sediakan sitemap dan robots sesuai route publik yang memang boleh diindeks.
- Halaman profil, riwayat, Ajuan, notifikasi, dan admin harus diberi kebijakan `noindex` yang sesuai agar data privat tidak masuk mesin pencari.
- Terapkan structured data hanya jika sesuai dengan fakta konten dan pedoman schema yang relevan. Jangan menandai layanan perpustakaan sebagai transaksi toko online.
- Jika slug tidak ditemukan, kembalikan halaman not-found yang benar.
- Jangan menampilkan metadata atau sinopsis dari state client-only yang tidak ada pada HTML awal.

---

## 8. Optimasi gambar, cover, dan aset statis

### 8.1. Audit gambar

Inventaris seluruh aset gambar dan catat:

- Nama file dan lokasi.
- Format, dimensi, ukuran file, dan transparansi.
- Halaman/komponen yang mereferensikannya.
- Apakah aset muncul above-the-fold atau below-the-fold.
- Apakah aset merupakan logo, cover buku, banner, icon, screenshot referensi, atau aset desain.
- Apakah file masih menjadi sumber desain/dokumentasi.

### 8.2. Kebijakan format

- Gunakan `next/image` untuk gambar konten apabila kompatibel dengan arsitektur aplikasi.
- Aktifkan format output modern yang didukung konfigurasi Next.js dan deployment, misalnya WebP/AVIF, setelah memeriksa konfigurasi yang ada.
- Jangan mengonversi semua PNG secara massal hanya berdasarkan ekstensi.
- PNG dengan transparansi, logo, diagram, screenshot UI, dan aset yang memerlukan pixel-perfect harus diperiksa sebelum konversi.
- Bila aset sumber perlu dipertahankan untuk kualitas atau dokumentasi, simpan sumber dan gunakan hasil optimasi untuk delivery.
- Konversi hanya jika menghasilkan ukuran lebih kecil dengan kualitas visual yang dapat diterima.
- Periksa hasil pada ukuran layar sebenarnya, bukan hanya thumbnail.
- Jangan mengubah rasio cover buku yang telah ditetapkan oleh design system. Cover BILIK menggunakan proporsi vertikal yang sudah berlaku; audit komponen aktual sebelum mengubah dimensi.

### 8.3. Loading gambar

- Tetapkan aspect ratio/dimensi agar ruang gambar sudah tersedia sebelum file selesai dimuat.
- Gambar hero/LCP yang benar-benar berada di viewport awal jangan dibuat lazy.
- Gunakan prioritas/preload hanya untuk aset utama yang telah dibuktikan menjadi LCP.
- Gambar cover dan gambar section below-the-fold menggunakan lazy loading.
- Gunakan `sizes` yang sesuai dengan grid desktop/tablet/mobile.
- Hindari mengunduh cover berukuran penuh untuk kartu kecil jika ukuran thumbnail cukup.
- Gunakan placeholder yang tidak menyebabkan layout shift dan tidak membuat tampilan seperti gambar generik.
- Audit gambar yang gagal dimuat dan fallback-nya.

### 8.4. Aset lokal dan font

- Prioritaskan aset lokal yang memang milik proyek dan telah disetujui.
- Audit font yang digunakan dan apakah build mengandalkan pengambilan font eksternal.
- Pertahankan Geist Sans/design tokens yang telah ditetapkan, kecuali ada alasan terukur dan persetujuan desain.
- Jangan mengganti font atau identitas visual hanya demi klaim performa.
- Jika font remote menyebabkan build tidak dapat berjalan pada environment offline, evaluasi opsi self-hosting font yang lisensinya jelas atau mekanisme yang sesuai. Jangan mengambil font dari sumber tidak tepercaya.

---

## 9. Pembersihan file dan dokumentasi

Lakukan pembersihan dengan audit referensi, bukan berdasarkan nama file saja.

Contoh file yang perlu diperiksa jika memang terdapat di repository:

- `frontend-live-view.png`
- `HalamanPeminjaman.png`
- File gambar kosong/0 byte.
- Screenshot duplikat.
- Hasil export sementara.
- File mockup lama yang sudah tidak digunakan.

Prosedur:

1. Inventaris file dan ukuran.
2. Periksa apakah file 0 byte atau corrupt.
3. Cari referensi file di source code, Markdown, README, dokumentasi desain, konfigurasi, dan pipeline.
4. Bedakan aset yang benar-benar tidak terpakai dengan screenshot yang masih menjadi acuan desain atau bukti audit.
5. Periksa status Git agar tidak menghapus pekerjaan pengguna yang belum di-commit.
6. Laporkan kandidat penghapusan beserta alasan.
7. Hapus hanya file yang terbukti kosong/tidak terpakai dan tidak menjadi sumber dokumentasi atau desain.
8. Setelah penghapusan/konversi, jalankan pemeriksaan build, referensi aset, dan visual regression pada halaman terkait.

Jangan menghapus seluruh gambar dokumentasi hanya karena tidak di-import dari TypeScript. File tersebut mungkin masih dirujuk oleh Markdown atau dipakai sebagai referensi visual.

Untuk perubahan aset, pertahankan nama/path atau perbarui seluruh referensi secara konsisten. Jangan menyisakan import yang mengarah ke file lama.

---

## 10. Database dan skalabilitas

- Audit semua query katalog dan halaman daftar.
- Jangan mengambil seluruh koleksi, warga, transaksi, atau riwayat tanpa batas.
- Terapkan pagination server untuk halaman data yang dapat terus bertambah.
- Gunakan cursor pagination untuk daftar panjang dengan urutan deterministik.
- Batasi relasi yang diambil dan pilih kolom yang diperlukan UI.
- Cegah N+1 query.
- Tambahkan indeks berdasarkan filter, pencarian, join, dan sorting yang benar-benar digunakan.
- Validasi query berat menggunakan `EXPLAIN ANALYZE` di lingkungan yang aman.
- Jangan mengubah schema atau menambahkan indeks production tanpa menilai lock, ukuran tabel, dan dampak migration.
- Jangan mengasumsikan contoh 100 item dari proyek lain cocok untuk katalog BILIK.
- Jangan membuat mesin pencari eksternal sebelum kemampuan PostgreSQL dan kebutuhan pencarian diukur.

Untuk halaman laporan dan administrasi, gunakan agregasi database jika sesuai. Jangan memuat semua record mentah ke browser hanya untuk menghitung total.

---

## 11. Navigasi dan pengalaman pengguna

- Gunakan navigasi Next.js yang sesuai dengan versi proyek dan komponen Link yang berlaku.
- Audit prefetching. Prefetch membantu navigasi, tetapi terlalu banyak prefetch pada ribuan kartu/link dapat membuang bandwidth dan resource server.
- Pertimbangkan menonaktifkan atau membatasi prefetch untuk daftar kartu yang sangat panjang jika pengukuran menunjukkan beban berlebih.
- Jangan membuat strategi prefetch custom jika perilaku default Next.js sudah cukup.
- Navigasi harus dapat digunakan dengan keyboard dan pembaca layar.
- Pada mobile, pastikan target sentuh memadai, navigasi tidak menutupi konten, dan safe area diperhitungkan.
- Gunakan state loading, empty, error, retry, unavailable, dan success secara konsisten.
- Perubahan filter tidak boleh menghilangkan konteks halaman secara tidak terduga.
- Tombol browser back/forward harus tetap bekerja dengan URL search params.
- Hindari modal untuk sekadar menyampaikan kegagalan validasi sederhana; gunakan feedback sesuai pola BILIK yang sudah berlaku.

---

## 12. Pengukuran performa

Jangan menyatakan halaman cepat hanya berdasarkan kesan visual atau satu kali pengujian lokal.

Ukur kondisi awal dan setelah perubahan, minimal pada beranda, katalog, hasil pencarian, detail buku, halaman Layanan & Ketentuan, satu halaman Warga, dan satu halaman Admin.

Gunakan:

- Lighthouse/PageSpeed Insights untuk audit lab.
- Chrome DevTools Performance/Network untuk request, payload, dan waktu rendering.
- Web Vitals/observabilitas produksi jika tersedia.
- Query logging atau pengukuran durasi service/query.

Pantau Core Web Vitals pada persentil ke-75, dipisahkan antara mobile dan desktop:

| Metrik | Target pengalaman baik |
|---|---:|
| LCP | ≤ 2,5 detik |
| INP | ≤ 200 ms |
| CLS | ≤ 0,1 |

Catat juga:

- TTFB.
- Ukuran HTML dan payload data.
- Jumlah request jaringan.
- Ukuran JavaScript awal.
- Ukuran/format gambar yang diunduh.
- Waktu query database.
- Jumlah record per request.
- Jumlah subscription/polling aktif.
- Waktu navigasi antar route.

Jangan membuat klaim pengurangan persentase ukuran file atau waktu loading tanpa perbandingan sebelum/sesudah yang dapat direproduksi.

---

## 13. Acceptance criteria

### Layanan & Ketentuan
- [ ] Halaman tersedia pada URL yang konsisten dengan struktur route aktual.
- [ ] Tidak menampilkan header publik.
- [ ] Tidak menampilkan footer publik.
- [ ] Tombol/link Kembali ke Beranda tersedia di pojok kiri atas.
- [ ] Tombol kembali tetap berfungsi ketika halaman dibuka langsung.
- [ ] Halaman mempertahankan identitas visual BILIK.
- [ ] Isi sesuai aturan bisnis yang telah disetujui.
- [ ] Tidak ada kebijakan, nominal, tanggal, atau kontak yang dikarang.
- [ ] Responsif, dapat diakses keyboard, dan memiliki metadata.

### Routing dan layout
- [ ] Seluruh route telah diinventarisasi.
- [ ] Route publik, standalone, auth, Warga, Admin, dan Super Admin memiliki layout yang tepat.
- [ ] Tidak ada header/footer yang salah diwariskan.
- [ ] URL lama tetap berfungsi atau memiliki redirect yang benar.
- [ ] Tidak ada konflik route group.
- [ ] Root layout tidak dibebani provider/Client Component yang tidak diperlukan.

### Rendering dan cache
- [ ] Konten stabil diprerender/cache bila sesuai.
- [ ] Data personal dan operasional tidak tercampur antar pengguna melalui cache.
- [ ] Data ketersediaan buku tidak menjadi stale melebihi toleransi yang ditentukan.
- [ ] Cache katalog diinvalidasi setelah perubahan koleksi/eksemplar yang relevan.
- [ ] Server Components tetap menjadi default.
- [ ] Client Components hanya digunakan untuk interaksi yang memerlukannya.
- [ ] Suspense/loading digunakan per bagian yang tepat.

### Katalog dan data
- [ ] Katalog tidak mengambil semua buku tanpa batas.
- [ ] Pencarian/filter database berjalan di server.
- [ ] Filter/search dapat dipulihkan melalui URL.
- [ ] Batch awal dan batch berikutnya memiliki batas yang terukur.
- [ ] Pemuatan bertahap tidak menimbulkan item ganda atau terlewat.
- [ ] Ada tombol Muat lebih banyak sebagai fallback aksesibel.
- [ ] Query memilih field seperlunya.
- [ ] Pagination stabil dan deterministik.

### Aset
- [ ] Semua aset sudah diaudit.
- [ ] File kosong dan duplikat telah diverifikasi.
- [ ] Tidak ada aset referensi desain yang terhapus secara tidak sengaja.
- [ ] Konversi format dilakukan hanya jika menguntungkan.
- [ ] Referensi file telah diperbarui.
- [ ] Dimensi/aspect ratio menghindari layout shift.
- [ ] Gambar utama tidak lazy-loaded secara keliru.
- [ ] Gambar below-the-fold tidak membebani initial load.

### Pengujian
- [ ] Typecheck lulus.
- [ ] Lint lulus.
- [ ] Test yang relevan lulus.
- [ ] Production build berhasil.
- [ ] Route utama diuji pada desktop dan mobile.
- [ ] Tidak ada broken image/link.
- [ ] Tidak ada hydration error baru.
- [ ] Navigasi back/forward dan query params berfungsi.
- [ ] Hasil performa sebelum/sesudah dicatat.

---

## 14. Urutan pelaksanaan

1. Audit route, layout, rendering, query, aset, serta dokumentasi.
2. Laporkan temuan dan rencana perubahan berdasarkan prioritas.
3. Bangun halaman Layanan & Ketentuan dengan layout mandiri.
4. Terapkan klasifikasi rendering/cache tanpa mengubah URL yang sudah berjalan.
5. Optimasi query katalog, search, filter, dan pagination.
6. Terapkan progressive loading/infinite scroll yang tetap mempunyai tombol Muat lebih banyak.
7. Optimasi gambar dan aset berdasarkan pengukuran.
8. Bersihkan file kosong/duplikat/tidak terpakai setelah referensinya diverifikasi.
9. Jalankan pengujian dan pengukuran sebelum/sesudah.
10. Dokumentasikan keputusan dan perubahan.

Jangan menggabungkan seluruh pekerjaan menjadi satu refactor besar yang sulit ditinjau. Pecah perubahan per area dan pastikan setiap tahap tidak merusak halaman lain.

---

## 15. Laporan akhir yang wajib diberikan agent

1. Daftar route aktual dan kategori/layout masing-masing.
2. Strategi rendering yang dipilih untuk setiap route utama beserta alasannya.
3. Strategi cache dan invalidasi untuk setiap kelompok data.
4. Daftar query yang dioptimalkan, pagination, serta indeks yang ditambahkan bila ada.
5. Jumlah data awal dan jumlah data per batch yang dipilih beserta alasan pengukuran.
6. Daftar aset yang dikonversi, dihapus, dipertahankan, atau diarsipkan beserta ukuran sebelum/sesudah.
7. Daftar file yang dibuat, diubah, dipindahkan, atau dihapus.
8. Hasil test, lint, typecheck, build, dan pengukuran performa.
9. Risiko dan pekerjaan yang belum selesai.
10. Bukti bahwa halaman Layanan & Ketentuan tidak mewarisi header/footer publik.

Jangan mengklaim benchmark telah dilakukan jika hanya membaca kode. Jangan menyatakan file aman dihapus sebelum pencarian referensi selesai. Jangan mengubah kebijakan perpustakaan atau desain inti tanpa dasar dokumentasi dan persetujuan.

---

## 16. Referensi teknis resmi

Gunakan dokumentasi sesuai versi yang benar-benar terpasang di proyek. Referensi berikut menjadi titik awal, bukan alasan untuk mengadopsi API tanpa memeriksa kompatibilitas:

- Next.js — Server and Client Components: https://nextjs.org/docs/app/getting-started/server-and-client-components
- Next.js — Revalidating dan cache: https://nextjs.org/docs/app/getting-started/revalidating
- Next.js — Cache Components: https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents
- Next.js — `use cache`: https://nextjs.org/docs/app/api-reference/directives/use-cache
- Next.js — `cacheLife`: https://nextjs.org/docs/app/api-reference/functions/cacheLife
- Next.js — `revalidateTag`: https://nextjs.org/docs/app/api-reference/functions/revalidateTag
- Next.js — `updateTag`: https://nextjs.org/docs/app/api-reference/functions/updateTag
- Next.js — Loading UI dan Streaming: https://nextjs.org/docs/app/api-reference/file-conventions/loading
- Next.js — Fetching Data: https://nextjs.org/docs/app/getting-started/fetching-data
- Next.js — Route Groups: https://nextjs.org/docs/app/api-reference/file-conventions/route-groups
- Next.js — Linking and Navigating: https://nextjs.org/docs/app/getting-started/linking-and-navigating
- Next.js — Link Prefetching: https://nextjs.org/docs/app/guides/prefetching
- Next.js — Image Component: https://nextjs.org/docs/app/api-reference/components/image
- Next.js — Metadata dan OG Images: https://nextjs.org/docs/app/getting-started/metadata-and-og-images
- web.dev — Core Web Vitals: https://web.dev/articles/vitals
- web.dev — Responsive Images: https://web.dev/learn/design/responsive-images
- web.dev — Browser-level Image Lazy Loading: https://web.dev/articles/browser-level-image-lazy-loading

**Prinsip akhir:** BILIK harus terasa cepat karena konten yang tepat dikirim pada waktu yang tepat, bukan karena seluruh data dimuat sekaligus atau semua halaman dipaksa menjadi statis. Utamakan pengalaman pengguna, keamanan data, SEO, aksesibilitas, dan skalabilitas secara seimbang.
