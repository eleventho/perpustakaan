# ADDENDUM — Pagination, Progressive Rendering, dan Strategi Pemuatan per Halaman BILIK

Dokumen ini merupakan addendum untuk spesifikasi `standar-routing-rendering-performa-layanan-ketentuan.md`. Terapkan bersama dokumen utama, bukan sebagai pengganti. Fokusnya adalah memastikan setiap rute BILIK menampilkan bagian yang sudah siap tanpa menunggu seluruh data halaman selesai dimuat.

## 1. Tujuan dan prinsip utama

Buat pengalaman bagian publik BILIK dengan pola discovery e-commerce modern seperti Shopee, tetapi pertahankan fungsi dan identitas sebagai perpustakaan digital sekolah.

Prinsip yang wajib diterapkan:

1. **Render shell lebih dahulu.** Header, kerangka halaman, navigasi, dan struktur footer tidak boleh tertahan oleh query katalog atau widget yang lambat.
2. **Load data sesuai kebutuhan.** Jangan mengambil seluruh data buku, anggota, transaksi, notifikasi, atau log ketika halaman pertama kali dibuka.
3. **Pisahkan data per section.** Satu section yang lambat tidak boleh menahan section lain yang sudah siap.
4. **Gunakan pagination di server/database.** Browser hanya menerima batch yang sedang dibutuhkan.
5. **Jangan menampilkan loading satu halaman penuh** ketika hanya satu bagian kecil yang masih mengambil data.
6. **Pertahankan konsistensi data dan akses.** Cache tidak boleh membagikan data personal antar pengguna atau menampilkan status sirkulasi yang sudah tidak valid.
7. **Jangan mengubah desain dan business logic di luar ruang lingkup.** Audit terlebih dahulu sebelum memindahkan route, mengganti komponen, atau mengubah struktur data.

Targetnya bukan sekadar skor Lighthouse tinggi. Targetnya adalah pengguna melihat konten yang bermakna secepat mungkin, dapat berinteraksi tanpa menunggu bagian yang tidak sedang dibuka, dan tidak mengunduh data yang belum diperlukan.

---

## 2. Beranda publik — struktur dan perilaku yang diminta

### 2.1. Urutan section beranda

Susun ulang beranda publik dengan urutan berikut:

1. Header publik.
2. Hero/area pengenalan dan pencarian sesuai desain yang sudah disetujui.
3. Jelajahi Kategori.
4. Pilihan untuk Anda.
5. Lainnya.
6. Tombol **Muat Lebih Banyak** pada akhir daftar Lainnya apabila masih ada data.
7. Footer publik.

**Hapus section “Buku Terkini” dari beranda.** Jangan hanya menyembunyikannya dengan CSS; hapus pemanggilan data, komponen, dan query khususnya jika memang tidak digunakan lagi oleh halaman lain.

Jangan membuat section baru di luar urutan tersebut tanpa alasan produk yang jelas.

### 2.2. Header dan footer harus independen dari pemuatan katalog

Ketika pengunjung membuka beranda:

- Header publik harus menjadi bagian shell yang dapat dirender segera.
- Struktur utama halaman dan area section harus segera tersedia.
- Footer harus tetap menjadi bagian dari dokumen halaman dan tidak menunggu seluruh halaman atau seluruh katalog selesai diambil.
- Footer secara visual tetap berada setelah seluruh konten dan tombol Muat Lebih Banyak, bukan muncul di tengah daftar.
- Query buku untuk satu section tidak boleh memblokir render header, section lain, atau shell footer.

Gunakan batas streaming/loading di sekitar section yang memang mengambil data. Jangan membungkus seluruh beranda dalam satu boundary besar apabila akibatnya semua section menunggu query paling lambat.

### 2.3. “Pilihan untuk Anda”

Letakkan tepat setelah “Jelajahi Kategori”.

- Gunakan sumber data dan aturan pemilihan buku yang benar-benar tersedia di BILIK.
- Audit apakah proyek sudah mempunyai data buku unggulan, rekomendasi, popularitas, rating, atau riwayat interaksi.
- Jangan mengklaim rekomendasi personal berbasis AI apabila sistem tidak memiliki mekanisme tersebut.
- Untuk pengunjung anonim atau pengguna tanpa riwayat yang memadai, gunakan pilihan unggulan/populer/kurasi yang memang didukung data dan kebijakan proyek.
- Batasi jumlah item agar section ini ringkas dan tidak menduplikasi daftar “Lainnya”.
- Jangan mengambil seluruh katalog hanya untuk memilih beberapa buku.
- Ambil hanya kolom yang diperlukan untuk kartu buku.

Jumlah item section ini mengikuti komposisi desain yang ada setelah audit; jangan mengarang jumlah atau mengubah desain kartu tanpa kebutuhan.

### 2.4. “Lainnya” — batch pertama dan Muat Lebih Banyak

Section “Lainnya” menjadi daftar buku utama yang dapat dijelajahi bertahap.

Target batch awal desktop:

- **6 kolom horizontal × 8 baris vertikal = maksimal 48 kartu buku** pada batch pertama.
- Angka 48 adalah jumlah maksimum data untuk satu batch, bukan kewajiban mengisi 48 kartu ketika hasil yang tersedia lebih sedikit.
- Jumlah kolom visual menyesuaikan breakpoint layar. Jangan memaksakan enam kolom pada tablet atau ponsel.
- Perubahan jumlah kolom visual tidak boleh membuat query mengambil semua katalog.
- Pastikan kartu tetap konsisten dengan desain kartu BILIK yang sudah ditetapkan.

Perilaku:

1. Saat beranda dibuka, ambil batch pertama “Lainnya” dari server/database, maksimal 48 buku.
2. Render kartu yang sudah diterima tanpa menunggu batch berikutnya.
3. Setelah batch pertama, tampilkan tombol **Muat Lebih Banyak** tepat di bawah grid.
4. Footer berada setelah tombol tersebut.
5. Ketika tombol diklik, ambil batch selanjutnya dari server menggunakan cursor berikutnya.
6. Tambahkan hasil baru ke daftar yang sedang tampil; jangan mengganti batch lama.
7. Selama request, tombol menunjukkan loading dan mencegah klik ganda.
8. Setelah request selesai, tombol kembali aktif jika masih ada data.
9. Jika tidak ada data berikutnya, hilangkan/nonaktifkan tombol dan tampilkan footer setelah daftar.
10. Jika request gagal, pertahankan kartu yang sudah tampil dan sediakan aksi coba lagi.

Jangan otomatis mengambil semua batch hanya karena pengguna melakukan scroll sampai bawah. Interaksi utama tetap tombol **Muat Lebih Banyak**. Prefetch batch berikutnya boleh dipertimbangkan ketika tombol mendekati viewport, tetapi harus ringan, tidak mengunduh seluruh data, dan tidak menggantikan tindakan eksplisit pengguna.

### 2.5. Tidak boleh ada duplikasi antara section

- Buku yang sudah ditampilkan di “Pilihan untuk Anda” sebaiknya tidak diulang di “Lainnya” pada sesi/halaman yang sama, selama mekanisme query dapat mengecualikan ID tersebut secara efisien.
- Jangan mengambil katalog penuh ke browser hanya untuk menghapus duplikasi di client.
- Pastikan hasil “Lainnya” memiliki urutan deterministik.
- Ketika data berubah dan cursor tidak lagi valid, tangani secara konsisten: jangan menampilkan item ganda atau melompati item tanpa penjelasan.

---

## 3. Standar pagination untuk seluruh BILIK

Jangan memakai satu pola pagination yang sama untuk semua halaman. Tentukan berdasarkan jenis data, volume, pola akses, kebutuhan URL, dan frekuensi perubahan.

### 3.1. Pilih mekanisme yang sesuai

| Jenis halaman/data | Mekanisme yang diprioritaskan | Alasan |
|---|---|---|
| Beranda: daftar “Lainnya” | Cursor pagination + tombol Muat Lebih Banyak | Pengalaman discovery berkelanjutan, data ditambahkan tanpa mengganti daftar |
| Katalog buku | Server-side search/filter + cursor pagination | Katalog dapat bertambah besar; jangan mengunduh semua buku |
| Hasil kategori | Server-side filter + cursor pagination | Hanya mengambil buku pada kategori dan batch yang diminta |
| Hasil pencarian | Server-side search + pagination | Hasil harus mencakup seluruh katalog, bukan hanya data yang kebetulan sudah dimuat |
| Riwayat peminjaman/pengembalian Warga | Cursor pagination atau pagination server sesuai pola UI | Data pribadi bertambah dari waktu ke waktu |
| Daftar notifikasi | Pagination server; realtime memperbarui data relevan | Jangan mengambil seluruh riwayat notifikasi saat membuka dropdown |
| Tabel Admin (anggota, eksemplar, transaksi) | Server-side pagination dengan filter/sort server | Tabel operasional tidak boleh memuat semua record |
| Audit Log dan System Log | Cursor pagination untuk feed kronologis besar | Record dapat terus bertambah dan sering diurutkan berdasarkan waktu |
| Laporan | Query agregasi server + tabel detail yang dipaginasi | Jangan mengunduh semua transaksi ke browser untuk menghitung statistik |
| Dashboard | Ringkasan agregat + daftar terbaru terbatas | Dashboard harus cepat terlihat dan tidak menjadi halaman dump database |
| Detail buku | Satu record utama + relasi terpilih + rekomendasi terbatas | Tidak perlu mengambil seluruh koleksi terkait |

### 3.2. Ukuran batch

Gunakan ukuran batch sesuai konteks:

- Beranda “Lainnya”: maksimal 48 buku per batch, sesuai spesifikasi di atas.
- Katalog dan halaman kategori: evaluasi batch awal sekitar 24–48 kartu berdasarkan ukuran kartu, perangkat, dan hasil pengukuran.
- Daftar tabel Admin: ukuran halaman yang lebih ringkas, misalnya 20–25 record, dengan opsi ukuran halaman yang masuk akal jika diperlukan.
- Notifikasi dan riwayat: batch ringkas yang sesuai tinggi UI dan pola penggunaan.
- Laporan: pisahkan ringkasan agregat dari tabel detail; ukuran detail mengikuti kebutuhan laporan.

Angka tersebut adalah titik awal evaluasi, bukan angka universal yang harus diterapkan tanpa pengujian. Jangan mengirim payload besar hanya untuk memenuhi jumlah item tertentu.

### 3.3. Cursor pagination dan urutan stabil

Untuk daftar besar atau data yang sering berubah, prioritaskan cursor pagination apabila model dan query mendukungnya.

Ketentuan:

- Gunakan cursor yang stabil dan sesuai kolom pengurutan.
- Jika urutan menggunakan timestamp yang dapat sama, gunakan tie-breaker unik seperti ID.
- Tentukan sort order secara eksplisit.
- Jangan menggunakan cursor yang hanya bergantung pada kolom yang tidak unik.
- Pastikan query berikutnya dimulai setelah record terakhir batch sebelumnya.
- Terapkan limit di server dan validasi parameter dari client.
- Jangan mempercayai `limit`, cursor, filter, atau sort dari browser tanpa validasi.
- Pastikan indeks database mendukung filter dan urutan yang benar-benar dipakai.

Offset pagination tetap boleh digunakan untuk tabel tertentu yang membutuhkan nomor halaman langsung dan volume datanya terkendali. Pilih berdasarkan kebutuhan, bukan dogma.

### 3.4. Search, filter, dan sort

Untuk katalog, kategori, dan daftar operasional:

- Search, filter, sort, dan pagination harus diproses pada server/database.
- Jangan mengunduh 100 atau 1.000 record terlebih dahulu lalu menyebutnya server-side pagination.
- Ketika keyword/filter/sort berubah, reset cursor dan mulai dari batch pertama.
- Jangan mencampur cursor dari kombinasi filter yang berbeda.
- Sinkronkan parameter pencarian/filter penting ke URL query string agar halaman dapat dibagikan, direload, dan dinavigasi dengan tombol Back/Forward secara konsisten.
- Debounce input pencarian seperlunya; jangan mengirim query database untuk setiap karakter tanpa kontrol.
- Tampilkan jumlah hasil hanya bila memang tersedia secara akurat dan biaya query-nya wajar.

### 3.5. State pagination

Setiap daftar yang dipaginasi harus menangani:

- Initial loading.
- Append loading untuk batch berikutnya.
- Empty state.
- End of list.
- Error state.
- Retry.
- Perubahan filter/sort.
- Klik ganda.
- Request yang datang terlambat.
- Perpindahan halaman saat request masih berjalan.
- Deduplication berdasarkan ID.

Jangan menghapus data yang sudah tampil hanya karena request batch berikutnya gagal.

---

## 4. Rendering bertahap per section dan per tab

### 4.1. Jangan menunggu semua data halaman

Audit setiap halaman yang mempunyai beberapa section independen.

Contoh: jika halaman mempunyai header, ringkasan, daftar buku, rekomendasi, dan footer, jangan membuat satu query besar yang menunggu seluruh bagian selesai sebelum halaman terlihat.

- Render shell/layout lebih dahulu.
- Render data yang paling penting untuk viewport awal.
- Beri Suspense/loading boundary per bagian independen.
- Mulai query independen secara paralel bila tidak saling bergantung.
- Jangan membuat request waterfall yang sebenarnya dapat dijalankan bersamaan.
- Jangan memindahkan seluruh halaman menjadi Client Component hanya demi loading state.

Fallback harus menyerupai bentuk konten final agar tidak terjadi layout shift berlebihan.

### 4.2. Contoh wajib: halaman Profil Warga

Saat Warga membuka halaman Profil, tab default adalah **Dashboard**.

Perilaku yang diharapkan:

1. Render shell profil, navigasi/tab, dan struktur dashboard terlebih dahulu.
2. Hanya ambil data yang dibutuhkan Dashboard pada kunjungan awal.
3. Begitu data inti Dashboard tersedia, tampilkan Dashboard. Jangan menunggu data dari semua tab Profil.
4. Widget dashboard yang independen boleh memiliki loading boundary masing-masing. Contoh: ringkasan akun, ringkasan peminjaman, status ajuan/antrean, dan notifikasi terbaru.
5. Query untuk tab Riwayat Peminjaman, Antrean, Ajuan, Ulasan, Bookmark, Pengaturan Profil, atau tab lain tidak boleh dijalankan semuanya saat Dashboard pertama kali dibuka kecuali ada dependensi nyata.
6. Data tab lain dimuat ketika tab tersebut pertama kali dibuka, lalu gunakan cache/state yang aman untuk navigasi berikutnya.
7. Ketika Warga berpindah tab, tampilkan shell tab dan loading state tab itu tanpa mengosongkan seluruh halaman profil.
8. Data sensitif tetap diambil dan divalidasi di server berdasarkan sesi dan permission Warga.

Jangan menggunakan satu `Promise.all` global untuk mengambil seluruh data Profil jika akibatnya Dashboard menunggu semua tab.

### 4.3. Berlaku untuk seluruh halaman bertab

Pola serupa diterapkan pada semua halaman BILIK yang memiliki tab, panel, subtab, atau section yang tidak selalu terlihat:

- Ambil data awal hanya untuk tab aktif.
- Data tab yang tidak aktif dimuat saat dibutuhkan.
- Jangan menjalankan query mahal untuk panel yang belum dibuka.
- Pertahankan data tab yang sudah dimuat bila aman dan relevan.
- Tentukan kapan data perlu di-refresh saat pengguna kembali ke tab.
- Jangan mengorbankan konsistensi transaksi hanya demi mempertahankan cache client.

---

## 5. Matriks perilaku berdasarkan area aplikasi

Audit route aktual terlebih dahulu. Gunakan matriks berikut sebagai standar perilaku, bukan instruksi untuk membuat route baru atau mengubah path tanpa kebutuhan.

### 5.1. Public Storefront

**Beranda**
- Header dan shell tampil segera.
- Hero dan kategori menggunakan data seperlunya.
- Urutan section: Jelajahi Kategori → Pilihan untuk Anda → Lainnya.
- Section Buku Terkini dihapus.
- Lainnya memuat batch awal maksimal 48, kemudian tombol Muat Lebih Banyak.
- Footer tidak menunggu semua batch katalog.

**Katalog**
- Shell dan kontrol pencarian/filter tampil lebih dahulu.
- Data buku diambil melalui query server dengan filter dan limit.
- Batch berikutnya diambil melalui pagination.
- Tidak ada pengambilan seluruh katalog ke browser.

**Kategori**
- Detail kategori dan kontrol filter dirender tanpa menunggu seluruh katalog.
- Hasil kategori dimuat secara paginasi dari database.

**Pencarian**
- Search state berasal dari URL/query parameter yang tervalidasi.
- Hasil diproses di server/database.
- Perubahan keyword mereset cursor.
- State loading dan empty state jelas.

**Detail Buku**
- Informasi inti buku ditampilkan lebih dahulu.
- Relasi yang penting diambil dengan select/include terukur.
- Review dan rekomendasi dapat dimuat terpisah apabila independen.
- Rekomendasi dibatasi, bukan mengambil seluruh katalog.
- Ketersediaan fisik harus memiliki strategi freshness yang lebih ketat daripada metadata buku yang jarang berubah.

**Layanan & Ketentuan dan halaman informasi publik**
- Static/pre-rendered apabila kontennya stabil dan tidak personal.
- Gunakan layout standalone sesuai spesifikasi: tanpa header/footer storefront, dengan tombol kembali ke halaman publik di pojok kiri atas.
- Konten tidak perlu menunggu query katalog atau data pengguna.

### 5.2. Area Authentication

- Render form dan struktur halaman tanpa menunggu query data yang tidak dibutuhkan.
- Validasi autentikasi tetap di server.
- Jangan cache respons personal atau sesi lintas pengguna.
- Tampilkan error state dekat form yang relevan.
- Jangan menjalankan query dashboard atau data perpustakaan sebelum autentikasi berhasil.

### 5.3. Area Warga

**Dashboard Profil**
- Dashboard adalah tab default.
- Ambil data dashboard saja pada awal navigasi.
- Dashboard tampil segera setelah data intinya siap.
- Widget independen di-stream secara terpisah.
- Tab lain lazy/on-demand.

**Ajuan dan Antrean Buku**
- Tampilkan ringkasan status yang relevan.
- Daftar riwayat dipaginasi server.
- Perubahan status penting dapat diperbarui melalui mekanisme Realtime yang aman atau refetch.
- Jangan mengambil seluruh riwayat.

**Peminjaman dan Pengembalian**
- Tampilkan peminjaman aktif lebih dahulu jika menjadi informasi utama.
- Riwayat lampau menggunakan pagination.
- Detail transaksi hanya dimuat ketika dibuka.

**Notifikasi**
- Dropdown hanya memuat sejumlah kecil notifikasi terbaru.
- Halaman seluruh notifikasi menggunakan pagination.
- Unread count diperoleh secara efisien dan sesuai konteks.
- Perubahan status baca tetap persisten di database.

**Bookmark/Ulasan/aktivitas lain**
- Daftar dipaginasi bila dapat bertambah panjang.
- Data hanya dimuat saat tab terkait dibuka.

### 5.4. Area Admin dan Super Admin

**Dashboard**
- Tampilkan ringkasan prioritas terlebih dahulu.
- Setiap widget mengambil data agregat secara independen bila memungkinkan.
- Daftar aktivitas terbaru dibatasi, jangan mengambil seluruh log.

**Meja Sirkulasi**
- Render kerangka meja dan kontrol scan segera.
- Data transaksi yang dicari dimuat berdasarkan kartu anggota/barcode/konteks transaksi.
- Jangan memuat seluruh transaksi perpustakaan.
- Konfirmasi fisik tetap menjadi syarat transaksi.

**Anggota, koleksi, eksemplar, dan transaksi**
- Semua tabel besar harus menggunakan server-side filtering/sorting/pagination.
- Filter diterapkan dalam query database.
- Ukuran halaman disesuaikan dengan kepadatan tabel.
- Jangan memuat seluruh record untuk kebutuhan dropdown; gunakan pencarian terkontrol atau endpoint opsi yang terbatas.

**Notifikasi Admin**
- Dropdown hanya menampilkan item terbaru dalam jumlah terbatas.
- Halaman notifikasi lengkap dipaginasi.
- Realtime hanya memperbarui konteks Admin.

**Audit Log dan System & Security Logs**
- Gunakan cursor pagination untuk feed kronologis besar bila sesuai.
- Filter tanggal, aktor, jenis tindakan, entitas, dan hasil diproses di server.
- Jangan memuat seluruh log ke browser.

**Laporan**
- Summary dihitung dengan agregasi database.
- Detail tabel dipaginasi.
- Ekspor menggunakan query server yang terkontrol dan mempertimbangkan volume data.
- Jangan menghitung statistik seluruh transaksi di browser.

---

## 6. Freshness, cache, dan invalidasi

Pisahkan data berdasarkan seberapa cepat datanya berubah.

### 6.1. Metadata buku vs ketersediaan eksemplar

Jangan otomatis meng-cache seluruh objek buku dengan kebijakan yang sama.

Contoh pemisahan konseptual:

- Metadata buku: judul, penulis, penerbit, deskripsi, kategori, dan cover relatif stabil; dapat menggunakan cache yang sesuai.
- Rating/agregat ulasan: gunakan kebijakan cache sesuai frekuensi perubahan.
- Ketersediaan eksemplar: lebih dinamis; jangan membiarkan cache panjang menampilkan buku tersedia ketika seluruh eksemplar sudah dialokasikan/dipinjam.
- Status pribadi pengguna: jangan dimasukkan ke shared cache publik.

Ketika Admin mengubah buku, eksemplar, atau status sirkulasi, invalidasi data yang terdampak saja. Jangan selalu menghapus seluruh cache aplikasi.

### 6.2. Realtime bukan pengganti cache invalidation

Jika Realtime digunakan:

- Tentukan apakah event menjadi sinyal untuk refetch, patch state, atau invalidate cache.
- Pastikan server cache yang relevan ikut diperbarui setelah mutasi.
- Pastikan browser yang sedang tidak aktif dapat melakukan refetch saat kembali.
- Sediakan fallback reconnect/refetch.
- Jangan mengandalkan event sebagai satu-satunya sumber kebenaran.

### 6.3. Hindari cache yang salah sasaran

- Jangan cache data profil, sesi, notifikasi personal, atau transaksi pengguna secara lintas pengguna.
- Jangan cache respons Admin tanpa memperhitungkan permission dan konteks pengguna.
- Jangan menonaktifkan cache seluruh aplikasi secara global tanpa bukti kebutuhan.
- Jangan menerapkan API caching Next.js terbaru tanpa memeriksa versi, konfigurasi `next.config`, dan mode cache proyek yang sedang digunakan.

---

## 7. Database dan API — jangan mengirim data berlebihan

Untuk semua query yang mendukung halaman:

1. Audit query aktual sebelum mengubahnya.
2. Gunakan Prisma `select` untuk mengambil hanya kolom yang dibutuhkan.
3. Hindari `include` relasi besar tanpa kebutuhan UI.
4. Cegah N+1 query.
5. Jalankan query independen secara paralel jika aman.
6. Terapkan filter, sort, dan limit di database.
7. Periksa indeks berdasarkan pola query aktual.
8. Jangan menambahkan indeks secara massal tanpa `EXPLAIN`/analisis query.
9. Jangan mengirim field sensitif ke browser.
10. Validasi query parameter dan permission di server.

Untuk endpoint pagination, respons setidaknya harus memiliki informasi yang dibutuhkan UI, seperti:

- `items` untuk batch yang diminta.
- `nextCursor` atau penanda halaman selanjutnya.
- `hasMore` apabila mekanisme yang dipilih memerlukannya.

Sesuaikan bentuk response dengan konvensi API BILIK yang sudah ada. Jangan membuat standar response kedua tanpa alasan.

---

## 8. Loading, empty, error, dan aksesibilitas

Setiap section atau tab yang datanya diambil secara asynchronous harus mempunyai state yang sesuai.

- **Initial skeleton:** mengikuti dimensi dan struktur konten sebenarnya.
- **Append skeleton:** muncul di area tambahan ketika batch berikutnya dimuat; kartu lama tetap terlihat.
- **Empty state:** jelaskan bahwa tidak ada hasil dan berikan cara mengubah filter bila relevan.
- **Error state:** tampilkan pesan yang sesuai dan aksi coba lagi.
- **End state:** beri tahu bahwa seluruh hasil telah ditampilkan hanya bila memang berguna; jangan menampilkan tombol Muat Lebih Banyak palsu.
- **Accessibility:** tombol dapat digunakan keyboard, mempunyai label yang jelas, dan status loading diumumkan secara wajar.
- **Layout stability:** tetapkan rasio/ukuran media kartu agar gambar tidak menggeser layout ketika dimuat.

Jangan menggunakan spinner global untuk seluruh halaman jika hanya satu section yang sedang loading.

---

## 9. Optimasi gambar dan aset dalam konteks daftar bertahap

- Gunakan optimasi gambar Next.js yang sesuai versi dan konfigurasi proyek.
- Tetapkan `sizes` responsif sesuai jumlah kolom sebenarnya.
- Gambar cover di viewport awal diprioritaskan secara selektif.
- Gambar kartu di luar viewport menggunakan lazy loading.
- Jangan memberi prioritas tinggi kepada semua gambar.
- Gunakan dimensi/rasio cover yang konsisten.
- Tampilkan placeholder/fallback yang sesuai dengan identitas visual BILIK.
- Jangan meminta browser mengunduh gambar untuk seluruh katalog sebelum itemnya diperlukan.
- Audit file gambar besar dan formatnya sebelum konversi.
- Jangan mengonversi atau menghapus aset tanpa memastikan semua referensi dan kegunaannya.

---

## 10. Audit seluruh route dan buat matriks sebelum implementasi

Sebelum mengubah kode, inventarisasi seluruh `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, route handler, server action, dan komponen data-fetching.

Buat dokumen/matriks audit yang memuat:

| Field | Isi yang harus diperiksa |
|---|---|
| Route | Path aktual dari repository |
| Area | Public, Standalone, Authentication, Warga, Admin, Super Admin |
| Layout | Layout yang digunakan dan apakah shared |
| Initial shell | Komponen yang harus tampil segera |
| Initial data | Data minimum yang wajib untuk layar awal |
| Deferred data | Data yang ditunda sampai section/tab dibutuhkan |
| Rendering | Static, cached, dynamic, streaming, atau kombinasi sesuai kebutuhan |
| Pagination | None, cursor, offset, atau load-more |
| Cache/freshness | Data yang aman di-cache dan masa validitas yang tepat |
| Revalidation | Event/mutasi yang harus menginvalidasi data |
| Permission | Role dan kepemilikan data yang harus diverifikasi |
| Risk | Query besar, N+1, stale data, layout shift, atau request waterfall |

Jangan menebak route. Gunakan struktur repository aktual dan dokumentasi BILIK.

Setelah audit, tandai:

- Route yang sudah memenuhi standar.
- Route yang harus diperbaiki.
- Route yang memerlukan pagination.
- Route yang memerlukan streaming per section.
- Route yang membutuhkan on-demand tab loading.
- Route yang tidak perlu diubah.

Jangan melakukan refactor besar sebelum matriks dan dampak perubahan dipahami.

---

## 11. Acceptance criteria khusus

### Beranda Publik

- [ ] Header publik tampil tanpa menunggu seluruh query katalog.
- [ ] Shell halaman dan struktur footer tidak tertahan query buku yang lambat.
- [ ] Urutan section adalah Jelajahi Kategori → Pilihan untuk Anda → Lainnya.
- [ ] Section Buku Terkini sudah dihapus dari beranda beserta query khusus yang tidak lagi dipakai.
- [ ] Pilihan untuk Anda tidak mengklaim personalisasi yang tidak didukung data.
- [ ] Lainnya mengambil batch awal maksimal 48 buku.
- [ ] Desktop dapat menampilkan 6 kolom × 8 baris sesuai ruang dan desain.
- [ ] Tablet dan ponsel menggunakan grid responsif.
- [ ] Tombol Muat Lebih Banyak berada tepat setelah grid dan sebelum footer.
- [ ] Klik tombol menambahkan batch baru tanpa mengganti batch lama.
- [ ] Tidak ada duplikasi kartu antar-batch.
- [ ] Tombol hilang/berubah ketika tidak ada batch berikutnya.
- [ ] Error batch berikutnya tidak menghilangkan kartu yang sudah tampil.

### Katalog dan kategori

- [ ] Search/filter/sort dilakukan di server/database.
- [ ] Pagination tidak dibatasi pada sejumlah record awal yang hardcoded.
- [ ] Cursor ter-reset ketika query/filter/sort berubah.
- [ ] Pagination tidak menyebabkan duplicate atau missing item pada urutan normal.
- [ ] Query mengambil kolom yang diperlukan saja.

### Profil Warga

- [ ] Dashboard menjadi tab default.
- [ ] Dashboard hanya menunggu data yang benar-benar diperlukan untuk dashboard.
- [ ] Data tab lain tidak diambil secara global ketika Dashboard pertama dibuka, kecuali ada dependensi yang terbukti.
- [ ] Dashboard tampil segera setelah data intinya siap.
- [ ] Widget independen memiliki loading boundary sendiri jika diperlukan.
- [ ] Ketika tab lain dibuka, hanya data tab tersebut yang dimuat.
- [ ] Tidak ada data personal yang tercampur antar pengguna.

### Halaman Admin/Super Admin

- [ ] Tabel besar menggunakan pagination server.
- [ ] Search/filter/sort tidak dilakukan hanya di browser atas dataset terbatas.
- [ ] Log dan transaksi tidak dimuat seluruhnya.
- [ ] Dashboard menggunakan ringkasan agregat dan daftar terbaru terbatas.
- [ ] Laporan memakai agregasi database dan detail terkontrol.

### Performa dan stabilitas

- [ ] Tidak ada satu query lambat yang menahan seluruh halaman tanpa alasan.
- [ ] Tidak ada request waterfall yang tidak perlu.
- [ ] Tidak ada loading global berlebihan.
- [ ] Tidak ada layout shift besar akibat skeleton/gambar.
- [ ] Tidak ada request pagination ganda.
- [ ] Tidak ada state usang yang menimpa hasil query lebih baru.
- [ ] Cache tidak membagikan data privat.
- [ ] Invalidasi setelah mutasi mencakup data yang terdampak.
- [ ] Build, typecheck, lint, dan test relevan berhasil.

---

## 12. Verifikasi dan pelaporan

Jangan menyatakan pagination atau progressive rendering sudah benar hanya karena tombol Muat Lebih Banyak terlihat.

Uji setidaknya:

1. Beranda pertama kali dibuka pada koneksi normal dan lambat.
2. Header terlihat sebelum query buku selesai.
3. Kategori dan section yang sudah siap tampil tanpa menunggu section lain.
4. Batch awal Lainnya maksimal 48 item.
5. Klik Muat Lebih Banyak berkali-kali hingga akhir data.
6. Tidak ada duplicate/missing item pada urutan hasil yang sama.
7. Filter/search berubah setelah beberapa batch dimuat.
8. Browser Back/Forward dan reload mempertahankan state URL yang seharusnya.
9. Profil Warga dibuka dan Dashboard tampil tanpa menunggu query tab lain.
10. Tab Profil lain dibuka satu per satu dan hanya data relevan yang dimuat.
11. Admin membuka tabel besar, filter, sort, dan pagination.
12. Ketersediaan eksemplar berubah setelah transaksi dan tampilan publik diperbarui sesuai freshness policy.
13. Pengguna berbeda tidak dapat membaca cache atau payload personal satu sama lain.
14. Koneksi putus dan pulih saat pagination/Realtime berlangsung.

Laporkan:

- Matriks seluruh route.
- Strategi rendering per route/section.
- Strategi pagination tiap daftar.
- Ukuran batch yang digunakan dan alasannya.
- Query serta indeks yang diubah.
- Kebijakan cache dan invalidasi.
- File yang diubah.
- Hasil pengujian.
- Metrik sebelum/sesudah bila tersedia.
- Masalah yang belum selesai.

Jangan membuat klaim angka performa tanpa pengukuran. Jika benchmark tidak dilakukan, katakan secara eksplisit.

---

## Instruksi akhir

Terapkan standar ini ke **setiap route dan halaman BILIK yang relevan**, bukan hanya beranda.

Gunakan pendekatan e-commerce modern untuk public storefront, tetapi sesuaikan dengan perilaku perpustakaan digital. Untuk halaman personal dan operasional, prioritaskan data yang relevan, permission, freshness, dan respons cepat.

**Urutan prioritas:**

1. Audit seluruh route dan data-fetching.
2. Perbaiki shell dan progressive rendering.
3. Terapkan pagination server-side pada daftar besar.
4. Benahi beranda sesuai urutan section dan batch 48 item.
5. Benahi Dashboard Profil agar tidak menunggu tab lain.
6. Terapkan pola yang sama pada seluruh halaman bertab dan tabel operasional.
7. Audit cache, invalidasi, query, indeks, dan gambar.
8. Verifikasi dengan test dan pengukuran, bukan asumsi.

Jangan mengubah desain, business logic, route, database schema, atau permission di luar kebutuhan yang terbukti. Pertahankan seluruh fitur yang sudah benar dan hindari regresi.
