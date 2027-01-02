# Perbandingan Perilaku Katalog: Sebelum dan Target V1

Dokumen ini menerjemahkan audit kode menjadi batas perubahan yang dapat dieksekusi. **Sebelum** menjelaskan perilaku yang ditemukan di source; **Target V1** adalah rekomendasi desain, bukan klaim bahwa fitur tersebut sudah dibuat. Cakupan hanya katalog buku fisik, inventory item yang langsung terkait, pencarian warga, discovery beranda, dan alur administrasi katalog.

## Keputusan arah

- Pertahankan modular monolith Next.js/Prisma serta model `Buku` (record/judul katalog) dan `Eksemplar` (satu item fisik).
- Setiap item menyimpan nilai yang sudah dibawa QR fisik. Sistem tidak membuat gambar QR dan tidak mengganti QR ID dengan ISBN.
- Perbaiki pengalaman katalog warga dan ranking beranda tanpa menjadikan ketersediaan, ulasan, atau denda bagian dari identitas bibliografis Buku.
- Pertahankan tiga area admin yang sudah ada: Katalog Buku, Eksemplar, dan Lokasi Rak. Perjelas tanggung jawabnya; jangan gabungkan menjadi satu mega-form.
- Tidak ada e-book, migrasi ke model Karya/Manifestasi, microservice split, maupun perubahan UI/alur stock opname pada V1 ini.

## Cakupan UI V1: halaman yang diubah dan yang tidak ditambahkan

**Tidak ada halaman atau route UI baru yang direncanakan untuk V1.** Perombakan memakai halaman yang sudah ada; state Arsip menjadi tab/filter di halaman admin Katalog Buku, bukan halaman Arsip terpisah.

| Halaman yang sudah ada | Perubahan UI target |
|---|---|
| Pencarian warga (`/pencarian`) | Perjelas panel filter kategori, penulis, DDC terverifikasi, dan ketersediaan; tambah/sinkronkan kontrol DDC, URL filter, jumlah hasil, reset, empty state, dan pagination. Kategori dipilih di sini—tidak ada landing page kategori. |
| Beranda warga (`/`) | Pertahankan section Buku Terpopuler; ubah hasil berdasarkan pinjaman 90 hari dan ketersediaan sebelum Top 10. Tidak menambah halaman popularitas. |
| Detail Buku warga | Pertahankan halaman detail; tampilkan metadata katalog yang berguna untuk menemukan buku (kategori, DDC terverifikasi, nomor panggil, dan status ketersediaan) secara terpisah dan mudah dibedakan. |
| Katalog Buku admin (`/admin/buku`) | Rapikan tabel, filter/tab DDC dan kategori, serta form menjadi Bibliografi dan Klasifikasi. Tambahkan state/filter **Arsip**, aksi **Arsipkan/Pulihkan**, dan aksi **Hapus permanen** yang dibatasi. Konfirmasi arsip menjelaskan dampaknya dan alasan yang akan dikirim kepada pemohon. Semua tetap dalam halaman yang sama. |
| Eksemplar admin (`/admin/eksemplar`) | Pertahankan halaman; pembuatan item memasukkan/memindai nilai QR fisik persis. Tautan **Kelola eksemplar** dari Buku membuka halaman ini dengan filter judul. Tidak membuat atau mencetak QR. |
| Lokasi Rak admin (`/admin/lokasi-rak`) | Pertahankan halaman dan tanggung jawab master lokasi; tidak digabung ke form Buku/Eksemplar. |
| Stock opname admin | Tidak dirombak UI/alurnya. Hanya regression test resolver QR jika pencocokan exact diterapkan bersama. |

Perubahan form, tab, filter, dialog konfirmasi, dan status Arsip adalah state/komponen di halaman yang sudah ada—bukan halaman baru. Notifikasi pembatalan reservasi muncul melalui sistem notifikasi warga yang sudah ada.

## Hubungan data yang menjadi batas desain

```text
Buku (satu record katalog: judul, penulis, ISBN, kategori, DDC, nomor panggil)
  ├── Eksemplar (satu copy fisik: nilai ID pada QR, status, lokasi rak)
  │     └── Pinjaman -> Denda
  ├── Reservasi (permintaan/antrean pada tingkat judul)
  ├── Ulasan dan Favorit (tingkat Buku)
  └── Tautan Literasi opsional + snapshot informasi judul
```

ID QR mengidentifikasi **Eksemplar**, ISBN mengidentifikasi terbitan/record bibliografis, DDC mengklasifikasikan subjek, nomor panggil membantu penempatan/penemuan, dan lokasi rak menjelaskan tempat item disimpan. Keempat nilai itu tidak saling menggantikan. DDC dan nomor panggil tidak perlu disalin ke Pinjaman atau Denda.

## 1. Pengalaman pencarian katalog warga

| Area | Sebelum (berdasarkan source) | Target V1 |
|---|---|---|
| Pencarian teks | `q` mencocokkan judul, penulis, atau ISBN dengan `contains` yang tidak peka kapitalisasi. | Pertahankan tiga medan itu. Jika ada query, urutkan skor kecocokan: judul sama persis, judul diawali query, judul mengandung query, penulis sama/diawali/mengandung query, lalu ISBN sama/mengandung query. Terapkan skor di query database dengan tie-break stabil; jangan mengambil banyak baris lalu mengurutkan seluruh koleksi di memori. |
| Kategori | Filter kategori tersedia di UI dan backend; kategori dipilih berdasarkan slug atau nama. | Tidak perlu halaman khusus kategori. Sediakan filter kategori di halaman Pencarian; satu Buku memakai satu kategori utama yang ringkas. DDC, penulis, dan ketersediaan adalah filter terpisah; jangan membuat kategori gabungan untuk tiap irisan topik. |
| Penulis | UI menyediakan input penulis; API juga menerima filter penulis. | Pertahankan pencarian penulis terpisah. Gabungkan filter kategori, penulis, DDC, dan ketersediaan sebagai AND; kriteria teks `q` tetap OR antarmedan judul/penulis/ISBN. |
| Ketersediaan | Toggle “Hanya yang tersedia” memfilter Buku yang mempunyai Eksemplar aktif berstatus `tersedia`. Tanpa toggle, judul habis stok masih dapat ditemukan. | Pertahankan perilaku ini. Jangan menyembunyikan seluruh judul unavailable dari katalog: warga masih perlu mengetahui koleksi dan statusnya/opsi antrean. |
| DDC | API menerima `kelas_ddc` dan `kode_ddc` dan membatasi hasil ke DDC terverifikasi, tetapi kontrol tersebut belum ditampilkan di `CatalogExplorer`. | Tampilkan filter DDC publik yang sederhana dan tidak mengklaim klasifikasi penuh: kelas/rentang dan awalan kode yang memang didukung API. Hanya DDC berstatus terverifikasi boleh menjadi dasar filter. Sertakan nilai aktif di URL, hitungan filter, reset, empty state, dan pagination. |
| Urutan | Opsi `relevan`, `terbaru`, A–Z, Z–A ada di UI/API. Secara server, `relevan` saat ini jatuh ke urutan tanggal pembuatan terbaru; jadi label relevan belum mencerminkan skor kecocokan. | `Relevan` berarti peringkat kecocokan query di atas. Tanpa query, default menjadi Terbaru atau diberi label yang jujur. A–Z/Z–A tetap. Tidak perlu menambah filter rating atau pilihan popularitas di pencarian untuk memenuhi scope V1. |
| URL dan pagination | Filter utama disimpan sebagai query URL; hasil awal dirender server, batch selanjutnya memakai cursor dan API katalog. Filter DDC belum diikutsertakan komponen UI. | Pertahankan SSR, shareable URL, cursor, abort/dedup request, dan load-more. Tambahkan DDC ke builder/parser URL dan state desktop/mobile dengan aturan yang sama. |
| Rating/ulasan | Kartu mengembalikan agregat rating dan jumlah ulasan; filter rating tidak tersedia. | Tetap tampilkan rating sebagai informasi ulasan. Jangan menjadikannya filter atau skor relevansi/popularitas dalam proyek katalog ini. Moderasi dan penulisan ulasan tetap terpisah. |

### Urutan evaluasi filter yang direkomendasikan

1. Normalisasi dan validasi parameter query; tolak DDC yang tidak valid sesuai validator sekarang.
2. Cari judul yang cocok dengan query teks (judul **OR** penulis **OR** ISBN).
3. Terapkan setiap filter eksplisit sebagai irisan: kategori **AND** penulis **AND** DDC terverifikasi **AND** ketersediaan bila toggle aktif.
4. Urutkan hasil memakai pilihan pengguna; relevansi hanya memeringkat kecocokan teks dan tidak diam-diam menyembunyikan judul yang stoknya habis.
5. Hitung total dan pagination dari hasil filter yang sama; cursor harus memberi urutan stabil ketika ada judul dengan nilai sortir sama.

Filter rating, jumlah ulasan, status favorit, dan jumlah antrean bukan bagian dari penyaringan katalog V1. Agregatnya boleh tetap tampil di kartu selama akses dan cache tetap aman.

## 2. “Buku Terpopuler” di beranda

| Area | Sebelum (berdasarkan source) | Target V1 |
|---|---|---|
| Sumber popularitas | Join `Pinjaman -> Eksemplar -> Buku`; hitung pinjaman dalam jendela 90 hari kalender Asia/Jakarta dan total sepanjang masa. Reservasi bukan pinjaman. | Pertahankan sumber data dan jendela 90 hari agar perubahan terukur. Yang dihitung adalah transaksi checkout nyata berdasarkan `tanggal_pinjam`; status pembatalan/void, jika ada di model aktual, harus dikecualikan. Jangan menghitung reservasi/antrean. |
| Pilihan jendela | Jika ada satu saja judul dengan pinjaman recent, ranking memakai jumlah recent; jika tidak ada pinjaman recent, seluruh ranking fallback ke total sepanjang masa. | Jangan fallback diam-diam ke angka sepanjang masa. Bila tidak ada pinjaman pada periode 90 hari, section Terpopuler disembunyikan atau menampilkan empty state netral; jangan memberi label “populer” pada buku yang hanya ramai di masa lampau. |
| Stok | Ranking Top 10 dihitung sebelum kartu/availability dimuat. Habis stok tidak dikeluarkan dan tidak digantikan peringkat setelahnya. | Terapkan eligibility lebih dulu: judul wajib memiliki minimal satu Eksemplar aktif (`deleted_at` null) berstatus `tersedia`. Baru urutkan kandidat eligible dan ambil Top 10. Contoh: ranking mentah 1–3 habis, kandidat eligible urutan 4–13 mengisi slot yang tersisa. Jika hanya 6 judul eligible, tampilkan 6; jika tidak ada, sembunyikan section. |
| Tie-break | Setelah hitungan jendela, gunakan total pinjaman; kemudian rating rata-rata hanya bila minimal 3 ulasan; lalu judul. | Gunakan hitungan 90 hari menurun, total sepanjang masa menurun sebagai tie-break, lalu judul dan ID stabil. Hapus rating dari ranking agar “terpopuler” benar-benar berbasis peminjaman. |
| Hubungan ke section beranda lain | ID Top 10 dikecualikan dari “Buku Terbaru” dan “Lainnya”. “Buku Terbaru” tetap diurutkan terbaru dan tidak memfilter availability. | Pertahankan susunan tersebut. Hanya ID yang benar-benar tampil di Terpopuler yang dikecualikan; item habis stok yang tidak eligible tetap dapat muncul di Terbaru/Lainnya. Ini mencegah perubahan ranking menjadi filter global tersembunyi. |
| Ulasan unggulan | Saat ini review beranda diambil hanya untuk `popularBookIds`, lalu mensyaratkan rating minimal 4 dan komentar minimal 30 karakter. | Jangan gunakan rating/ulasan untuk ranking katalog. Karena eligibility Terpopuler berubah, lepaskan query review unggulan dari daftar ID populer supaya carousel ulasan tidak mendadak hilang hanya karena judul yang diulas sedang tidak tersedia. Pertahankan kriteria konten dan moderasi ulasan sebagai kebijakan ulasan tersendiri. |

**Definisi stok untuk section ini:** status `tersedia` adalah sinyal bahwa item bisa dipinjam sekarang. Item `dipinjam`, `direservasi`, `rusak`, `hilang`, atau terarsip tidak memenuhi eligibility. Filter ini khusus section Terpopuler—bukan aturan visibilitas umum katalog.

## 3. Area dan tab administrasi koleksi

### Navigasi tingkat halaman

Sidebar saat ini sudah memisahkan:

1. **Katalog Buku (`/admin/buku`)** — metadata satu judul/record, ISBN, DDC, kategori, sinopsis, cover, serta ringkasan jumlah eksemplar.
2. **Eksemplar (`/admin/eksemplar`)** — setiap item fisik, nilai ID QR tersimpan, status operasional, dan lokasi rak. Tersedia pencarian, filter status, update status/lokasi, dan export terpilih.
3. **Lokasi Rak (`/admin/lokasi-rak`)** — kode/zona/lokasi aktif dan teks rentang DDC; rentang DDC saat ini tidak menjalankan penempatan otomatis.

**Target:** pertahankan tiga halaman tersebut sebagai navigasi utama. Ini sudah memisahkan record bibliografis, unit inventory, dan master lokasi dengan masuk akal. Tautkan Buku ke daftar Eksemplar terkait (atau bawa filter `buku_id` ke halaman Eksemplar) agar staf bisa berpindah konteks tanpa mencampur tanggung jawab data.

### Katalog Buku: tab daftar dan form

**Sebelum:** daftar mencari judul/penulis/ISBN, memiliki filter status DDC, tabel dengan ISBN/DDC/kategori/total-tersedia, paginasi, ekspor, arsip, dan modal panjang tambah/edit. Modal menggabungkan bibliografi, DDC/nomor panggil, kategori, dan input “Eksemplar awal”; create route menghasilkan ID `BK-*` sintetis untuk jumlah tersebut.

**Target daftar Katalog Buku:**

- Quick tabs: **Semua**, **DDC belum ditinjau**, **DDC terverifikasi**. Tab adalah shortcut filter status DDC yang telah ada, bukan status baru.
- Search judul/penulis/ISBN dipertahankan. Tambahkan filter kategori dan filter inventory (misalnya ada item tersedia, hanya item habis, belum memiliki item) setelah query admin menghitung kondisi item secara akurat.
- Tabel mempertahankan identitas Buku dan menonjolkan: judul/penulis/penerbit/tahun, ISBN, kategori, kode/status DDC, nomor panggil, serta total item dan jumlah tersedia.
- Aksi per judul: lihat/edit metadata, buka Eksemplar terkait, dan arsipkan sesuai aturan reservasi yang disepakati. Jangan jadikan aksi katalog sebagai update status tiap copy.

**Target form Buku (dua tab/step, bukan satu form padat):**

| Tab | Isi | Batas data |
|---|---|---|
| **Bibliografi** | Judul, penulis, penerbit, tahun terbit, ISBN, kategori, sinopsis, cover | Informasi record/judul. ISBN bukan ID copy; validasi ISBN harus mengikuti keputusan format yang disetujui. |
| **Klasifikasi** | Kode DDC, status ditinjau/terverifikasi, sumber verifikasi, nomor panggil lokal | DDC hanya dianggap filter publik saat terverifikasi. Nomor panggil bukan kode DDC dan dapat mengikuti praktik lokal. |

Tidak ada tab Eksemplar yang membuat item lewat angka jumlah. Sesudah menyimpan Buku, CTA **Kelola eksemplar** membuka halaman Eksemplar yang difilter ke judul itu.

### Eksemplar dan nilai QR fisik

**Sebelum:** halaman Eksemplar sudah bekerja pada tingkat item; admin dapat mencari QR Code/judul/rak, memfilter status, memperbarui kondisi atau lokasi, dan ekspor. Endpoint tambah item menerima `buku_id`, nilai `kode_barcode` manual, dan lokasi rak aktif. Namun, create Buku dapat melewati alur tersebut dengan membuat nilai sintetis dari jumlah eksemplar awal.

**Target:** satu record Eksemplar hanya dibuat untuk satu label QR fisik yang memang tersedia. Admin memasukkan/memindai nilai pada label tersebut; aplikasi menyimpan/mencocokkan nilainya dan tidak membuat QR maupun kode pengganti. Tampilkan judul induk, nilai QR (label UI), status, lokasi, dan nomor panggil sebagai konteks. Normalisasi dan keunikan harus diputuskan bersama sebelum mengubah constraint DB.

### Lokasi Rak

Pertahankan halaman kode, zona, status aktif, dan rentang DDC yang ada. Rentang DDC adalah petunjuk/keterangan, bukan validasi lokasi, penempatan otomatis, atau bukti lokasi fisik. Perpindahan Eksemplar tetap aksi inventory yang terpisah dan tercatat.

## 4. Dampak fitur yang sengaja dibatasi

| Fitur | Perubahan yang diizinkan | Yang tidak diubah |
|---|---|---|
| Reservasi/FIFO | Arsip judul belum membatalkan reservasi aktif secara konsisten. | Saat arsip, batalkan semua reservasi `menunggu`/`siap_diambil` dengan alasan yang tersimpan dan notifikasi warga; lepaskan copy yang hanya berstatus `direservasi`. FIFO transaksi biasa tidak berubah. |
| Sirkulasi | Checkout/return mencari ID tanpa membedakan kapital, sedangkan DB menyimpan teks mentah dan opname melakukan normalisasi. | Semua resolver QR harus exact/case-sensitive. `BK-1001` hanya cocok dengan `BK-1001`; nilai berbeda ditolak/tidak ditemukan. Tidak ada perubahan nilai otomatis dan tidak ada redesign meja sirkulasi. |
| Denda | Pastikan relasi historis Pinjaman/Eksemplar tetap utuh. | Tidak menambah ISBN, DDC, rating, atau nomor panggil ke Denda; aturan keterlambatan tidak dirombak. |
| Ulasan/Favorit | Lepaskan review carousel dari daftar populer bila eligibility baru menimbulkan efek samping. | Skema, rating, penulisan/moderasi review, dan favorite tetap pada `Buku`; tidak ada filter rating katalog. |
| Pekan Literasi | Pastikan metadata Buku tetap dapat dibaca oleh tautan/snapshot yang sudah ada. | Tidak perlu mensyaratkan eksemplar atau stok untuk aktivitas literasi. |
| Stock opname | Regression test saja bila helper/kontrak QR item bersama berubah. | Tidak ada perubahan halaman, dropdown, popup, scan, snapshot, status, konfirmasi, kebijakan sesi, atau schema opname. |

## 5. Kontrak teknis dan batas migrasi

- API katalog publik mempertahankan path dan DTO; parameter DDC yang sudah tersedia diekspos melalui UI. Perubahan nama `kode_barcode` internal/API tidak termasuk syarat untuk mengganti label UI menjadi QR Code; rename field memerlukan alias/deprecation dan contract test tersendiri.
- Pencarian/relevansi, agregat ketersediaan, DDC terverifikasi, rating/ulasan, dan favorit harus tetap memakai satu definisi yang konsisten pada SSR, API, pagination, dan URL.
- Popularitas memerlukan query yang menggabungkan `Pinjaman -> Eksemplar -> Buku`, hitungan jendela 90 hari, dan eligibility stok pada judul sebelum Top 10. Tambahkan regression test kasus: kandidat ranking atas unavailable digantikan kandidat berikutnya, tidak ada fallback lifetime, tie-break stabil, dan rating tidak memengaruhi urutan.
- Perubahan form admin harus memisahkan penyimpanan Buku dari pembuatan Eksemplar. Penyimpanan item tetap memakai endpoint inventory yang meminta nilai QR fisik dan lokasi valid.
- Form ISBN mengizinkan kosong/null bila terbitan memang tidak punya ISBN; jika diisi, validasi ISBN-10/13 dan check digit. Jangan membuat ISBN placeholder.
- Tahap awal tidak memerlukan tabel/model baru. Jangan membuat `Karya`, `Manifestasi`, multi-assignment DDC, atau histori pergerakan hanya untuk mencapai tampilan/filter ini.
- Perubahan kode katalog perlu mempertahankan cache invalidation setelah perubahan metadata/availability. Karena jumlah tersedia memengaruhi Terpopuler, setiap perubahan status/arsip item yang memengaruhi availability harus terlihat pada hasil discovery yang diperbarui.
- **Arsip vs hapus:** Arsip adalah status Buku yang bisa dipulihkan; judul hilang dari pencarian dan pemesanan warga, tetapi tetap terlihat admin pada daftar Arsip. Gunakan hanya saat judul ditarik dari koleksi aktif/record tidak boleh dipakai, bukan karena stok sementara habis atau satu copy rusak. Pulihkan mengembalikan judul dan copy yang masih valid; reservasi lama tetap batal.
- Pengarsipan ditolak bila ada pinjaman aktif/terlambat. Saat arsip, batalkan reservasi aktif, catat alasan, kirim notifikasi, dan pertahankan relasi/riwayat. Hapus permanen menjadi aksi terpisah dan tak dapat dipulihkan; blokir bila ada relasi/riwayat yang harus dipertahankan. Eksemplar tanpa riwayat boleh ikut dihapus, termasuk jika statusnya rusak/hilang; jangan cascade-delete histori.

## 6. Kriteria penerimaan implementasi

1. Filter yang dipilih tercermin di URL, menghasilkan AND antarkriteria dan OR di antara medan pencarian teks, serta tetap benar saat pagination/load-more.
2. Filter kelas/kode DDC tidak mengembalikan record yang DDC-nya belum terverifikasi.
3. Label “Paling relevan” sesuai urutan kecocokan teks; bila tanpa query, label/default tidak menyesatkan.
4. Top 10 Terpopuler dihitung setelah kandidat tanpa item tersedia dikeluarkan. Kandidat berikutnya mengisi posisi yang tersedia; jumlah hasil boleh kurang dari sepuluh.
5. Popularitas memakai pinjaman 90 hari; tidak fallback seumur hidup saat window kosong; tie-break deterministik; ulasan/rating tidak mengubah ranking.
6. Buku yang stoknya habis tetap dapat dilihat di daftar umum ketika “Hanya yang tersedia” tidak dipilih.
7. Review unggulan tidak berubah hanya karena satu judul keluar dari eligibility Terpopuler.
8. Create Buku menyimpan metadata saja; tidak ada ID/item fisik sintetis. Create Eksemplar menerima nilai QR fisik unik.
9. Data item, status, dan lokasi tetap dikelola di Eksemplar; DDC dan nomor panggil berada pada metadata Buku; rentang DDC rak tidak dianggap auto-placement.
10. Tidak ada perubahan fitur/UI/schema stock opname. Jika resolver QR yang digunakan bersama berubah, regression test terbatas membuktikan QR yang valid tetap menunjuk item yang tepat.
11. Tidak ada perubahan model data besar atau klaim bahwa sistem telah tersertifikasi MARC 21/RDA/DDC.

## 7. Kesiapan dan keputusan sebelum implementasi

**Konsep katalog warga/admin sudah cukup spesifik untuk dipecah menjadi task implementasi tanpa mengubah model besar.** Kebijakan ID, arsip, ISBN tanpa nilai, dan popularitas kini ditetapkan; sebelum cutover data, tetap perlu:

1. Laporkan data ID yang hanya berbeda kapitalisasi/spasi, karena resolver lama dapat menganggapnya sama. Jangan otomatis mengubah atau menggabungkan ID; cocokkan dengan label fisik bila perlu.
2. Pastikan implementasi Arsip/Pulihkan/Hapus mengikuti status dan batas relasi/riwayat di atas, termasuk pembatalan reservasi dan notifikasi dalam transaksi. Status `rusak`/`hilang` tidak sendiri menghalangi Hapus; pinjaman aktif maupun riwayat/relasi yang perlu dipertahankan tetap memblokir penghapusan permanen.

Aturan ID V1: payload QR harus sama persis dengan ID tersimpan; jangan uppercase/trim otomatis. Aturan Arsip V1: dapat dipulihkan, tersembunyi dari warga tetapi terlihat admin; Hapus permanen berbeda, mempertahankan riwayat, dan dibatasi. Kategori hanya menjadi filter di halaman Pencarian; tidak ada halaman khusus kategori. ISBN boleh kosong jika memang tidak tersedia, dan tervalidasi jika diisi. Aturan Terpopuler yang disetujui: hitung pinjaman 90 hari, keluarkan judul tanpa item tersedia sebelum Top 10, tanpa fallback lifetime dan tanpa ranking rating. Judul unavailable tetap dapat ditemukan di pencarian umum; tiga halaman admin tetap terpisah. Profil data tetap diperlukan sebelum migration.

## Jejak source yang diaudit

- Katalog query/API dan hitungan agregat: [`catalog.ts`](../../frontend/src/server/catalog.ts), [`route.ts`](../../frontend/src/app/api/v1/katalog/route.ts).
- Pencarian warga dan state URL: [`catalog-explorer.tsx`](../../frontend/src/components/catalog/catalog-explorer.tsx), [`page.tsx`](../../frontend/src/app/(public)/pencarian/page.tsx).
- Section dan komposisi beranda: [`page.tsx`](../../frontend/src/app/(public)/page.tsx).
- Katalog Buku admin dan form: [`page.tsx`](../../frontend/src/app/(admin)/admin/buku/page.tsx), [`route.ts`](../../frontend/src/app/api/v1/admin/buku/route.ts).
- Navigasi area admin: [`admin-sidebar.tsx`](../../frontend/src/components/admin/admin-sidebar.tsx).
- Inventory item dan rak: [`page.tsx`](../../frontend/src/app/(admin)/admin/eksemplar/page.tsx), [`route.ts`](../../frontend/src/app/api/v1/admin/eksemplar/route.ts), [`route.ts`](../../frontend/src/app/api/v1/admin/lokasi-rak/route.ts).
- Entitas dan relasi persistence: [`schema.prisma`](../../frontend/prisma/schema.prisma).
