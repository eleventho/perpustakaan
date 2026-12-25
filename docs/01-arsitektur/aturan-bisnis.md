# Aturan Bisnis Final Sistem Perpustakaan Digital (BILIK)

**Status:** P1 — Sumber Kebenaran Mutlak (Acuan Baku Logika Bisnis, API, Database, & UI)  
**Terakhir diperbarui:** 16 Desember 2026

---

## 1. Aturan Kuota, Durasi, & Kelayakan Dasar

1. **Aturan Satu Buku per Warga (*Single-Item Rule*):**
   Setiap anggota (siswa, guru, staf, maupun petugas saat menggunakan mode Warga) maksimal hanya boleh memiliki **1 buku aktif** pada satu waktu, baik dalam bentuk:
   - 1 pinjaman fisik aktif (`aktif` atau `terlambat`), ATAU
   - 1 pengajuan peminjaman siap diambil (`siap_diambil`), ATAU
   - 1 posisi antrean FIFO (`menunggu`).
2. **Durasi Peminjaman Standar:**
   - Warga dapat mengajukan durasi peminjaman saat mengajukan buku atau masuk antrean. Pilihan awal adalah **7 hari kalender** dan permintaan warga dibatasi 1 sampai 14 hari.
   - Durasi yang dipilih adalah permintaan, bukan persetujuan otomatis. Saat serah terima, Admin dapat menyetujui durasi itu atau mengubahnya dalam rentang kebijakan 1 sampai 30 hari.
   - Tanggal jatuh tempo dihitung dari waktu serah terima memakai durasi yang disetujui Admin. Promosi antrean hanya memulai tenggat pengambilan, bukan masa pinjam.
3. **Tarif Denda Keterlambatan Pengembalian:**
   - **Rp500 / buku** dikenakan begitu waktu jatuh tempo terlewati, lalu bertambah Rp500 setiap 24 jam. Denda berhenti bertambah saat buku dikembalikan; hari libur tetap terhitung.
   - Pengajuan yang tidak diambil setelah melewati batas waktu pengambilan **TIDAK dikenakan denda uang**, melainkan dicatat sebagai pelanggaran dan dapat memicu pemblokiran.
4. **Prasyarat Mutlak Bebas Denda:**
   - Warga yang memiliki denda berstatus `belum_lunas` (**nominal > Rp0**, termasuk denda awal Rp500 saat jatuh tempo terlewati) **dilarang** mengajukan peminjaman baru, meminjam langsung di meja, atau masuk antrean FIFO sampai denda dikonfirmasi lunas oleh petugas.
   - Warga yang memiliki denda atau sedang diblokir **tetap dapat** melihat katalog dan mengelola **Favorit**.

---

## 2. Alokasi Eksemplar Fisik & Meja Sirkulasi

1. **Identitas Eksemplar Fisik Tunggal:**
   - Setiap unit fisik buku memiliki label barcode unik (`BK-xxxx`).
   - Pengajuan peminjaman online **selalu mengunci 1 eksemplar fisik spesifik**, bukan sekadar judul abstrak.
   - Status eksemplar: `tersedia`, `direservasi`, `dipinjam`, `rusak`, `hilang`.
2. **Dua Jalur Peminjaman di Meja Sirkulasi:**
   - **Jalur Klaim Pengajuan Online (`reservasi_online`):** Warga datang dalam batas 24 jam. Petugas melakukan **2 validasi wajib**: scan/identifikasi kartu anggota dan scan barcode buku fisik `BK-xxxx` yang dialokasikan.
   - **Jalur Peminjaman Langsung (`langsung_offline`):** Warga mengambil buku langsung di rak dan membawanya ke meja petugas. Petugas memindai kartu anggota + barcode buku. Jika warga layak dan buku berstatus `tersedia`, transaksi langsung disahkan tanpa syarat berbelit.
3. **Proteksi Tabrakan Eksemplar:**
   - Jika petugas memindai barcode eksemplar yang berstatus `direservasi` milik warga A untuk transaksi warga B, sistem **wajib menolak mutlak** transaksi tersebut dengan pesan:
     *"Eksemplar buku tidak dapat dipinjam. Buku ini sedang dialokasikan untuk pengajuan peminjaman warga lain. Silakan pilih eksemplar buku lain yang tersedia."*
   - Input kolom buku wajib tetap kosong dan alokasi milik warga A tetap aman.

---

## 3. Sistem Antrean Online (FIFO) & Promosi Otomatis

1. **Syarat Antrean:** Hanya terbuka jika seluruh eksemplar dari suatu judul tidak ada yang `tersedia` (semua `dipinjam`, `direservasi`, atau `rusak`).
2. **Kapasitas Antrean per Judul:**
   - Koleksi 1–5 eksemplar: maksimal **3 antrean**.
   - Koleksi 6–10+ eksemplar: maksimal **5 antrean**.
   - Jika penuh, aksi antrean dinonaktifkan dengan status **"Antrean Penuh"**.
3. **Promosi Otomatis Atomik:**
   - Ketika eksemplar layak dibebaskan atau eksemplar baru ditambahkan, sistem mengunci sirkulasi pada judul tersebut lalu memeriksa antrean dari waktu pembuatan dan `id`.
   - Kandidat FIFO terdepan yang layak berubah dari jenis `antre` menjadi `pengajuan`, statusnya menjadi `siap_diambil`, eksemplar menjadi `direservasi`, dan batas pengambilan dimulai. Pengguna dan Admin menerima notifikasi setelah transaksi tersimpan.
   - Nilai `durasi_hari` yang diminta warga tetap melekat pada reservasi saat dipromosikan. Admin melihat nilai tersebut sebagai durasi awal di meja sirkulasi dan dapat mengubahnya sebelum serah terima.
   - Kandidat yang tidak lagi layak dibatalkan dengan alasan, lalu sistem memeriksa kandidat berikutnya. Jika tidak ada kandidat layak, eksemplar berstatus `tersedia`.
   - Jika eksemplar dikembalikan atau dibatalkan dalam kondisi **`rusak`** atau **`hilang`**, status eksemplar langsung dikunci menjadi `rusak`/`hilang` dan **tidak memicu promosi antrean** pada unit tersebut. Sistem hanya mencari unit lain yang benar-benar `tersedia`; jika tidak ada, antrean tetap menunggu.
4. **Nomor Referensi Sirkulasi:**
   - `kode_antrean` (`ANT-...`) menjadi bukti tetap saat menunggu. Posisi `#1`, `#2`, dan seterusnya adalah posisi saat ini, bukan nomor transaksi, sehingga dapat berubah ketika antrean di depan dibatalkan atau dipromosikan.
   - `kode_reservasi` (`RSV-...`) dibuat saat anggota mengajukan atau mengantre dan tetap menjadi referensi pengajuan setelah antrean dipromosikan.
   - `kode_pinjaman` (`PNJ-...`) dibuat saat petugas mengonfirmasi serah terima. `reservasi_id` tetap menghubungkan pinjaman dengan pengajuan asal.
   - Kode memuat tanggal WIB dan akhiran unik, dilindungi indeks unik database. Kode baru memakai akhiran acak, sedangkan kode historis diturunkan secara stabil dari UUID. UUID internal tetap menjadi primary key dan tidak diganti oleh kode tampilan.

---

## 4. Pembatalan & Penolakan Pengajuan

1. **Pembatalan Dua Pihak (`batal`):**
   - **Oleh Warga (Pengaju):** Warga boleh membatalkan pengajuan atau antrean miliknya sendiri sebelum diproses petugas.
   - **Oleh Petugas (Admin):** Admin dapat membatalkan pengajuan sebelum serah terima dengan memilih alasan wajib (`rusak` atau `lainnya` + keterangan wajib).
2. **Penolakan oleh Petugas (`ditolak`):**
   - Petugas dapat menolak pengajuan peminjaman atau perpanjangan dengan menyertakan alasan penolakan yang ringkas dan tampil pada riwayat warga.

---

## 5. Perpanjangan Pinjaman Mandiri

1. **Kapan & Siapa:** Warga yang sedang memiliki pinjaman aktif dan **bebas denda** dapat mengajukan perpanjangan **kapan saja** melalui sistem dengan menyertakan **alasan wajib** dan jumlah hari yang diminta (misalnya karena jadwal kembali bertepatan dengan hari libur sekolah). Durasi bawaan adalah **7 hari** dan batas maksimum mengikuti kebijakan sistem (nilai awal kebijakan: **14 hari**).
2. **Boleh Diajukan Walau Ada Antrean:** Warga tetap diperbolehkan mengajukan permohonan perpanjangan meski terdapat antrean pada buku tersebut, karena sifatnya pengajuan yang diputuskan manual oleh petugas.
3. **Alur Persetujuan Petugas:**
   - Pengajuan mengirim notifikasi ke petugas (termasuk tautan langsung/deep-link dari email petugas menuju halaman konfirmasi).
   - Admin dapat **menyetujui sesuai ajuan**, **mengubah jumlah hari** melalui stepper (`-`/`+`), atau **menolak** dengan alasan.
   - Setelah dikonfirmasi, tanggal jatuh tempo dan *countdown* pinjaman warga langsung bertambah secara real-time.
4. **Batas Perpanjangan:** Satu pinjaman hanya dapat diperpanjang satu kali setelah pengajuan disetujui. Pengajuan baru diblokir oleh sistem setelah persetujuan; pengajuan yang ditolak tetap mengikuti batas percobaan dan jeda yang diatur dalam kebijakan sistem.

---

## 6. Kedaluwarsa Pengajuan & Pemblokiran

1. **Batas Pengambilan:** Pengajuan berstatus `siap_diambil` berlaku selama **24 jam**.
2. **Mekanisme Otomatis:** Server memeriksa dan memproses pengajuan yang kedaluwarsa di dalam transaksi sebelum aksi lain yang memakai warga atau buku terkait, seperti pengajuan baru, antrean, konfirmasi pinjam, pembatalan, dan pengembalian. Karena itu, keputusan transaksi tidak bergantung pada scheduler. Pemrosesan memakai transaksi idempoten dan mengirim pembaruan realtime setelah transaksi tersimpan. Scheduler Supabase menjadi rekonsiliasi cadangan ketika tidak ada aksi pengguna; tanpa scheduler atau worker, serverless tidak dapat menjalankan proses spontan saat sistem benar-benar idle. Jika pengajuan melewati 24 jam dan tidak diambil:
   - Status pengajuan otomatis berubah menjadi `kedaluwarsa`.
   - Eksemplar dilepaskan dan otomatis dipromosikan ke antrean `#1` (jika ada) atau kembali `tersedia`.
   - Tidak ada denda uang, tetapi warga mendapat catatan **Pengajuan Tidak Diambil**.
3. **Pengingat:** Warga menerima notifikasi *in-app* saat sisa waktu pengambilan masuk ke rentang 18, 12, dan 6 jam. Pengingat berhenti jika pengajuan dibatalkan, diambil, atau kedaluwarsa.
4. **Sanksi Blokir:**
   - **3 kali Pengajuan Tidak Diambil dalam 30 hari** $\rightarrow$ Akun dikenakan **Blokir Sementara selama 7 hari**.
   - **3 kali terkena Blokir Sementara** $\rightarrow$ Akun dikenakan **Blokir Permanen**, yang hanya dapat dibuka oleh **Admin / Admin Master**.

---

## 7. Denda, Pelunasan, & Koreksi

1. **Satu Denda Final per Pinjaman:** Setiap pinjaman hanya memiliki satu catatan denda. Scheduler Supabase dan proses pengembalian memperbarui catatan yang sama; denda tidak dibuat ganda.
   Backend mengenakan denda pertama saat waktu jatuh tempo terlewati, lalu menambah satu tarif setiap 24 jam. Profil warga dan daftar Admin menghitung denda berjalan dari pinjaman yang belum dikembalikan, sehingga nominalnya tidak menunggu scheduler. Perhitungan berhenti saat buku dikembalikan, dan nilai final disimpan pada transaksi pengembalian. Scheduler Supabase merekonsiliasi catatan serta mengirim pemberitahuan, tetapi bukan penentu kelayakan transaksi.
2. **Pelunasan Penuh (V1):** Denda hanya dapat dilunasi atau dibebaskan setelah pinjaman diselesaikan melalui pengembalian buku, termasuk konfirmasi petugas bila buku rusak atau hilang. Pembayaran dilakukan tunai/manual di meja petugas dan harus lunas penuh (`belum_lunas` $\rightarrow$ `lunas`); pembayaran sebagian belum didukung.
3. **Pembukaan Blokir Otomatis:** Begitu seluruh denda warga berstatus `lunas` atau `dibebaskan`, hambatan pinjam karena denda seketika terbuka.
4. **CRUD & Koreksi Massal:** Admin berwenang melakukan koreksi nominal atau pembebasan denda (termasuk memilih beberapa warga sekaligus / *batch*), dan setiap konfirmasi wajib menyertakan **catatan commit** ke dalam `log_audit`.

## 8. Klasifikasi Warga

1. Data identitas warga menyimpan `jabatan`, `kelas`, dan `jurusan` secara terpisah.
2. Nilai `jabatan` dibatasi menjadi `siswa`, `guru`, atau `staf`.
3. Jabatan `siswa` wajib memiliki nilai `kelas` dan `jurusan`.
4. Jabatan `guru` dan `staf` menyimpan `-` pada `kelas` dan `jurusan`; kedua kolom tidak dapat diubah pada formulir data warga.
5. Migrasi data roster lama menetapkan data yang sudah ada sebagai `siswa`, kelas `XII`, jurusan `SIJA`.

## 9. Stock Opname

1. Admin hanya dapat memulai sesi ketika tidak ada pinjaman berstatus `aktif` atau `terlambat`. Jika masih ada, backend menolak pembuatan sesi dan tidak membatalkan reservasi.
2. Jika pinjaman aktif berjumlah nol, backend membatalkan pengajuan berstatus `menunggu` atau `siap_diambil` serta antrean berstatus `menunggu` dalam transaksi yang sama dengan pembuatan sesi. Setiap warga terdampak menerima notifikasi berisi alasan dan informasi bahwa pengajuan atau antrean dapat dibuat kembali setelah sesi selesai.
3. Sesi menyimpan snapshot eksemplar, termasuk barcode, judul, penulis, sampul, lokasi rak, dan status awal. Pemindaian hanya memvalidasi eksemplar yang tercatat pada snapshot.
4. Status pemindaian `tersedia` atau `rusak` berasal dari respons backend. Barcode tidak valid dan duplikat ditolak tanpa mengubah hasil sesi. Eksemplar yang belum dipindai ditandai `hilang` saat sesi diselesaikan, tetapi perubahan inventaris menunggu konfirmasi Admin.
5. Backend menahan konfirmasi pinjam, pengajuan peminjaman, dan pendaftaran antrean selama sesi berstatus `berlangsung` atau `menunggu_konfirmasi`. Setelah sesi dibatalkan atau hasilnya dikonfirmasi, transaksi baru dapat diproses kembali.
6. Konfirmasi menerapkan hasil ke inventaris dalam satu transaksi dan mencatat audit. Pembatalan sesi tidak mengubah status inventaris.
7. Kode akses sesi untuk setiap sesi baru divalidasi di backend. Setelah admin membuka sesi aktif, server menerbitkan cookie `HttpOnly` yang terikat pada sesi login dan sesi opname. Cookie digunakan untuk detail dan pemindaian tanpa mengirim kode pada setiap scan. Menyelesaikan, mengonfirmasi, atau membatalkan sesi baru tetap meminta kode dan memvalidasinya di backend. Sesi historis tanpa hash kode akses tetap dapat digunakan oleh admin yang sudah login agar tidak terkunci setelah migrasi. Sesi yang sudah tidak aktif dapat dilihat tanpa kode.
8. Workspace Admin/Warga ditentukan oleh `konteks_peran_aktif` dan cakupan akses aktif yang disimpan pada baris sesi di basis data. Cakupan pada sesi server adalah sumber kebenaran; cookie bertanda tangan saja tidak menandakan sesi sedang dibuka dan tidak memberi akses. Kode diminta saat admin masuk ke sesi aktif dan saat menutup akses selama sesi masih aktif. Jika sesi sudah selesai atau dibatalkan, aksesnya dapat ditutup tanpa kode. Setelah akses ditutup, penanda server dan cookie dicabut, sehingga berpindah ke tab Admin lain, ke Warga, atau logout tidak meminta kode hanya karena ada sesi aktif lain di sistem. Membuka sesi aktif lagi tetap meminta kode. Kode yang salah atau tidak tersedia tidak mengubah konteks dan tidak menghapus login.
