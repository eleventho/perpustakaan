# Perencanaan Modernisasi Katalog

Dokumen ini adalah paket audit dan rencana perbaikan katalog BILIK agar:

- tetap berfokus pada koleksi fisik dan sirkulasi sekolah;
- memakai MARC 21, RDA, DDC, dan ISBN sebagai referensi pemetaan sesuai perannya tanpa klaim compliance penuh;
- dapat dipertahankan sebagai modular monolith;
- V1 hanya untuk buku fisik; e-book/e-resource, serial, dan DRM tidak termasuk;
- menjaga dampak ke sirkulasi, denda, ulasan, literasi, dan stock opname dalam batas terverifikasi; stock opname tetap di luar perubahan UI/alur katalog;
- memperbaiki gap kode/kontrak sebelum mempertimbangkan perubahan skema.

**Status:** implementasi katalog fisik V1 selesai dan tervalidasi. Migration aditif ISBN nullable/arsip diterapkan ke database uji yang dikonfirmasi; migration model besar tetap tidak disetujui. Lihat [plan dan hasil validasi](04-plan.md) serta [hasil audit dan blocker](08-inventory-verifikasi.md).

## Dokumen paket

1. [Penelitian dan keputusan standar](01-research.md)
2. [Topologi monolith saat ini](02-topologi-saat-ini.md)
3. [Peta dampak seluruh fitur](03-peta-dampak.md)
4. [Plan implementasi dan requirement mapping](04-plan.md)
5. [Model target bertahap](05-model-target.md)
6. [Strategi migrasi dan cutover](06-migrasi-dan-cutover.md)
7. [Gate kualitas dan verifikasi](07-quality-gates.md)
8. [Inventory dan verifikasi cakupan](08-inventory-verifikasi.md)
9. [Perbandingan perilaku katalog sebelum dan sesudah](09-perbandingan-sebelum-sesudah.md)
10. [Kebutuhan implementasi V1](10-kebutuhan-implementasi-v1.md)

## Batas ruang lingkup

### Termasuk

- audit model aktif `Buku`, `Eksemplar`, DDC, ISBN, nomor panggil, lokasi, dan seluruh consumer katalog lintas fitur;
- integritas ID item dari QR fisik, sirkulasi, arsip, reservasi, serta kontrak API; stock opname hanya menjadi consumer yang harus tetap kompatibel bila kontrak ID bersama berubah;
- rencana perbaikan implementasi tanpa migration model sebagai jalur awal;
- model Karya/Manifestasi, authority, histori pergerakan, serta migration/backfill hanya sebagai opsi bersyarat;
- pemindaian QR Code fisik yang sudah ada sebagai media input ID eksemplar; aplikasi menyimpan nilainya seperti sekarang dan tidak membuat label QR;
- Next.js App Router, Route Handlers, Prisma, PostgreSQL, dan Supabase;
- MARC/Holdings export dan SRU/CQL hanya sebagai opsi masa depan setelah ada penerima/kontrak.

### Tidak termasuk pada tahap ini

- sistem DRM atau subscription content;
- repository e-book berbasis InvenioRDM;
- issuance serial tingkat jurnal dan majalah;
- microservices/FRBR penuh;
- engine search terdistribusi;
- sertifikasi compliance oleh badan standar;
- cloning struktur database atau source code Koha, SLiMS, atau Evergreen.
