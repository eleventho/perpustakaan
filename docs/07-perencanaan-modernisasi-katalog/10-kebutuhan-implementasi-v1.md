# Kebutuhan Implementasi Katalog V1

**Status:** diimplementasikan dan divalidasi pada V1; migration aditif diterapkan ke database uji yang dikonfirmasi

**Rencana:** [04-plan.md](04-plan.md)

**Model target:** [05-model-target.md](05-model-target.md)

**Cakupan UI:** [09-perbandingan-sebelum-sesudah.md](09-perbandingan-sebelum-sesudah.md)

Dokumen ini menjadi acuan perilaku untuk perubahan katalog V1. Jika dokumen historis lain memuat perilaku berbeda untuk fitur dalam scope ini, keputusan di sini dan rencana katalog 04 menjadi acuan. Perubahan ini tidak mengklaim sertifikasi MARC 21, RDA, DDC, atau ISBN.

## Batas V1

- Koleksi buku fisik; model `Buku` dan `Eksemplar` tetap dipakai.
- Perubahan memakai halaman yang sudah ada. Tidak ada halaman UI baru.
- Tidak ada QR baru, ID pengganti, e-book, model Karya/Manifestasi, atau redesign stock opname.
- Perubahan database menggunakan migration aditif. Database uji tidak di-reset; data lama diprofilkan sebelum perubahan yang memengaruhinya.
- Validasi tidak menyalakan localhost dan tidak menjalankan browser/UI test. Jalankan unit/route tests, typecheck, lint, dan validasi Prisma yang relevan.

## Persyaratan dan penerimaan

### REQ-001: Identitas Eksemplar mengikuti QR fisik

Nilai ID yang disimpan pada Eksemplar harus sama persis dengan nilai pada QR fisik. Pencarian bersifat case-sensitive dan tidak memangkas spasi atau mengubah kapitalisasi. ID duplikat persis ditolak. Pembuatan Buku tidak membuat Eksemplar atau ID sintetis. Pembuatan Eksemplar meminta ID dari QR yang sudah ada.

**Terima bila:** ID yang sama persis menemukan satu item; variasi kapitalisasi atau spasi tidak menunjuk item lain; create Buku hanya menyimpan metadata.

### REQ-002: ISBN opsional dan tervalidasi

ISBN boleh kosong/null bila terbitan memang tidak memilikinya. ISBN yang diisi pada create/edit baru harus lolos validasi ISBN-10 atau ISBN-13 termasuk check digit. Nilai yang sudah tersimpan tidak dikoreksi atau dihapus otomatis. Nilai non-null tetap unik.

**Terima bila:** form dan API menerima ISBN kosong; nilai ISBN valid diterima; nilai invalid ditolak; migration tidak menulis ulang nilai legacy.

### REQ-003: Arsip dapat dipulihkan

Arsip adalah status Buku yang dapat dipulihkan, bukan penghapusan Eksemplar. Judul Arsip tidak muncul pada pencarian/detail/pemesanan warga dan tetap terlihat admin. Arsip ditolak bila ada pinjaman aktif atau terlambat.

**Terima bila:** perubahan arsip dan efek reservasi dilakukan atomik; item fisik, pinjaman, serta riwayat tetap ada; judul Arsip tidak dapat dipesan warga.

### REQ-004: Reservasi dibatalkan saat arsip

Saat Buku diarsipkan, reservasi aktif berstatus `menunggu` atau `siap_diambil` dibatalkan dengan alasan yang dicatat. Item berstatus `direservasi` dilepaskan dengan aturan sirkulasi yang berlaku. Setiap pemohon menerima notifikasi berisi judul dan alasan. Pemulihan Buku tidak mengaktifkan reservasi lama.

**Terima bila:** setiap reservasi yang terdampak memiliki status/alasan konsisten dan notifikasi tercatat; reservasi lama tetap batal setelah pemulihan.

### REQ-005: Hapus permanen berbeda dari arsip

Hapus permanen adalah aksi terpisah dan tidak dapat dipulihkan. Tolak jika pinjaman, denda, reservasi, ulasan, favorit, literasi, opname, audit, atau relasi historis lain harus dipertahankan. Eksemplar tanpa relasi/riwayat yang harus dipertahankan boleh ikut dihapus, termasuk status `rusak` atau `hilang`. Jangan cascade-delete riwayat.

**Terima bila:** setiap blocker menghasilkan konflik yang jelas; Buku dengan riwayat tidak terhapus; penghapusan yang diizinkan tidak meninggalkan orphan.

### REQ-006: Filter katalog warga konsisten

Pencarian teks mencocokkan judul, penulis, atau ISBN. Kategori, penulis, DDC terverifikasi, dan ketersediaan merupakan filter terpisah yang digabung sebagai AND. Judul tanpa item tersedia tetap tampil kecuali warga memilih filter hanya tersedia. Filter dan pagination harus konsisten pada URL, SSR, API, dan load-more.

**Terima bila:** kombinasi filter memberikan hitungan dan urutan yang sama pada pemuatan awal dan berikutnya; DDC belum terverifikasi tidak dipakai sebagai filter publik.

### REQ-007: Urutan relevansi pencarian jujur

Dengan query, urutkan kecocokan judul tepat, awalan judul, kecocokan judul, penulis, lalu ISBN, dengan tie-break stabil. Tanpa query, urutan default adalah terbaru. Popularitas bukan opsi sort pencarian V1.

**Terima bila:** urutan query sesuai prioritas tersebut dan cursor tidak menggandakan atau melewatkan hasil pada nilai ranking yang sama.

### REQ-008: Terpopuler memakai pinjaman 90 hari dan stok tersedia

Hitung transaksi pinjaman nyata dalam 90 hari terakhir. Kandidat wajib punya sedikitnya satu Eksemplar aktif berstatus `tersedia` sebelum pemilihan Top 10. Tidak ada fallback lifetime jika periode kosong. Urutan seri memakai total pinjaman sepanjang masa, judul, lalu ID. Rating dan ulasan tidak memengaruhi ranking.

**Terima bila:** buku tanpa stok tidak menggunakan slot; kandidat eligible berikutnya mengisi Top 10; periode kosong tidak menampilkan hasil lifetime sebagai populer.

### REQ-009: Tanggung jawab halaman admin tetap terpisah

Katalog Buku mengelola metadata dan state Arsip; Eksemplar mengelola ID QR, kondisi, dan item fisik; Lokasi Rak mengelola master lokasi. Form Buku mengelompokkan Bibliografi dan Klasifikasi. Semua berada di halaman yang sudah ada; create Buku tidak membuat item.

**Terima bila:** perubahan metadata tidak membuat atau mengubah status/lokasi Eksemplar; admin dapat mengarsipkan, memulihkan, dan menuju daftar item dari halaman yang ada.

### REQ-010: Stock opname tidak dirombak

Jangan mengubah UI, alur sesi, snapshot, konfirmasi, atau kebijakan stock opname. Bila resolver ID bersama berubah, tambahkan regresi exact-match dan pastikan alur yang ada tetap kompatibel.

**Terima bila:** tidak ada perubahan perilaku stock opname selain penegakan pencocokan ID persis pada resolver bersama.

### REQ-011: Dampak lintas fitur dibatasi

Pertahankan relasi pinjaman ke Eksemplar, denda ke pinjaman, ulasan/favorit ke Buku, dan snapshot literasi. Pertahankan FIFO, aturan denda, moderasi ulasan, serta mekanisme notifikasi yang ada kecuali notifikasi pembatalan reservasi akibat arsip.

**Terima bila:** tes kontrak/regresi membuktikan perilaku fitur tersebut tetap utuh.

### REQ-012: Kontrak API dan dokumentasi mengikuti implementasi

Sinkronkan OpenAPI dan generated schema untuk route yang disentuh. Pertahankan nama field kompatibilitas `kode_barcode` kecuali ada migrasi kontrak terpisah yang disetujui.

**Terima bila:** kontrak request/response dan error sesuai route aktif, dan perubahan tidak memutus consumer lama.

## Hasil validasi V1

- 61 file test dan 211 tes lulus.
- Typecheck, ESLint, validasi Prisma, OpenAPI type generation, serta production build lulus.
- Migration ISBN nullable dan status arsip diterapkan sebagai perubahan schema aditif; data lama tidak di-reset atau ditulis ulang.
- Tidak ada browser, localhost, atau UI test.

## Panduan implementasi dan validasi

- Gunakan `AGENTS.md`, design system BILIK, komponen lokal, serta panduan modern-web yang relevan sebagai standar UI.
- Jangan menambah dependency UI bila primitive lokal/Radix sudah mencukupi.
- Tabel, dialog, dan form harus mendukung keyboard, label/error yang terhubung, focus state, dan target sentuh yang sesuai.
- Jalankan tes terarah sebelum tes luas. Jangan jalankan browser, localhost, atau UI test sesuai batas tugas.
- Jangan menghapus, mereset, atau mengoreksi data uji secara massal. Periksa migration dan profil data sebelum cutover.
- Setiap perubahan harus terlacak pada REQ, task, file, dan bukti validasinya dalam [04-plan.md](04-plan.md).
