# Peta Dampak Perubahan Katalog

## Ringkasan

Perubahan metadata katalog terutama berdampak pada pencarian, detail Buku, metadata admin, serta laporan koleksi. Dampak ke transaksi tetap terbatas **hanya jika** `Buku`/`Eksemplar` IDs, FIFO, dan kontrak input item dipertahankan.

Audit menemukan efek bisnis lintas batas yang harus dipahami: pengarsipan Buku hanya menolak pinjaman aktif, sedangkan sesi opname membatalkan semua reservasi/pengajuan aktif; scan opname tidak merekam lokasi temuan. Kebijakan ini dicatat sebagai batas integrasi, bukan pekerjaan UI atau perubahan alur pada rencana katalog.

| Fitur | Relasi yang berjalan sekarang | Dampak perubahan katalog | Batas aman V1 |
|---|---|---|---|
| Katalog/OPAC | `Buku`, kategori, DDC, `Eksemplar` | Tinggi pada metadata, filter, availability, DTO | Jangan ubah URL/JSON publik tanpa compatibility plan |
| Admin Buku | Metadata `Buku`, ISBN unik, DDC/source/status | Tinggi | Pastikan ID item berasal dari QR fisik; jangan menjadikan jumlah copy sebagai pengganti ID fisik |
| Eksemplar/lokasi | ID item unik, status, lokasi `LokasiRak` | Tinggi pada inventory | Pertahankan ID dan transaksi copy-oriented; rentang DDC rak belum ditegakkan |
| Reservasi/FIFO | Antrean per `Buku`, alokasi copy opsional | Rendah-menengah jika `buku_id` tetap | Jangan mengubah antrean menjadi antrean eksemplar tanpa kebijakan |
| Checkout/return | QR-carried item ID -> `Eksemplar` -> `Pinjaman` | Rendah jika ID tetap | Lookup saat ini case-insensitive sementara unique index case-sensitive; targetnya exact/case-sensitive |
| Denda | `Denda` -> `Pinjaman` -> `Eksemplar` -> `Buku` | Rendah | Jangan duplikasi ISBN/DDC ke transaksi denda |
| Stock opname | Snapshot item/status/lokasi sistem; scan kondisi | Tidak dirombak sebagai fitur/UI; resolver QR perlu regresi exact-match | Pertahankan UI, sesi, scan, snapshot, konfirmasi, dan kebijakan yang ada. Tidak ada popup Detail baru atau perubahan schema opname |
| Ulasan/favorit | Langsung ke `Buku` | Rendah | Tetap di tingkat judul/record katalog; tidak perlu `Eksemplar` |
| Literasi | `buku_id` opsional + judul/penulis snapshot | Rendah | Tidak mensyaratkan item fisik atau availability |
| Laporan/audit | Agregat relasi; `LogAudit` untuk perubahan | Menengah | Belum ada report khusus histori rak; audit lokasi tidak memuat alasan khusus |

## Dampak per route

### Catalog

File utama:

- `frontend/src/app/api/v1/admin/buku/route.ts`
- `frontend/src/app/api/v1/admin/buku/[id]/route.ts`
- `frontend/src/app/api/v1/buku/[slug]/route.ts`
- `frontend/src/app/api/v1/katalog/route.ts`
- `frontend/src/app/api/v1/katalog/kategori/route.ts`
- `frontend/src/server/catalog.ts`
- `frontend/src/lib/ddc.ts`
- `frontend/src/lib/ddc-review.ts`
- `frontend/src/types/library.ts`

### Inventory

File utama:

- `frontend/src/app/api/v1/admin/eksemplar/route.ts`
- `frontend/src/app/api/v1/admin/lokasi-rak/route.ts`
- `frontend/src/app/api/v1/admin/opname/**`
- `frontend/prisma/schema.prisma`

### Circulation

File utama:

- `frontend/src/app/api/v1/reservasi/pengajuan/route.ts`
- `frontend/src/app/api/v1/reservasi/antre/route.ts`
- `frontend/src/app/api/v1/admin/sirkulasi/konfirmasi-pinjam/route.ts`
- `frontend/src/app/api/v1/admin/sirkulasi/pengembalian/route.ts`
- `frontend/src/server/fifo.ts`
- `frontend/src/server/durasi-pinjaman.ts`
- `frontend/src/server/pengingat-pengajuan.ts`

Meja sirkulasi saat ini sudah memiliki pola yang baik:

- warga dipilih;
- nilai ID dari QR Code fisik atau reservasi dipilih;
- eligibility dicek;
- transaksi dibuat atomik;
- realtime dan audit dipublikasikan setelah commit.

Tidak perlu redesign meja sirkulasi untuk perubahan katalog. Namun, route pembuatan Buku masih membuat nilai ID `BK-*` sintetis untuk eksemplar awal; ini tidak membuktikan bahwa ID tersebut cocok dengan QR fisik. Input eksemplar manual sudah menerima nilai ID, tetapi belum menerapkan normalisasi/format yang sama dengan resolver transaksi.

### Stock opname

File utama:

- `frontend/src/server/opname/service.ts`
- `frontend/src/server/opname/repository.ts`
- `frontend/src/server/opname/lock.ts`
- `frontend/src/app/api/v1/admin/opname/**`

Perilaku aktual:

- sesi membuat snapshot semua eksemplar aktif dengan metadata/lokasi sistem;
- admin memindai ID item dan mencatat kondisi `tersedia` atau `rusak`;
- item yang belum dipindai menjadi `hilang` pada penyelesaian; hasil inventaris baru diterapkan setelah konfirmasi;
- nilai lokasi fisik saat scan tidak diminta/disimpan, sehingga salah penempatan rak tidak dapat direkonsiliasi melalui alur ini;
- sesi tidak dapat dimulai jika ada pinjaman aktif, dan akan membatalkan semua reservasi/pengajuan berstatus `menunggu` atau `siap_diambil`, melepas copy yang direservasi, serta mengirim notifikasi;
- scanning adalah validasi item, bukan pengkatalogan atau perubahan DDC.

**Batas scope:** stock opname sudah memiliki alur inventory tersendiri dan tidak menjadi target UI/fitur dalam perombakan katalog. Pertahankan tabel, menu aksi, sesi, snapshot, pemindaian QR, kondisi, konfirmasi, notifikasi, reservasi, serta schema yang berjalan sekarang. Resolver scan tetap mengikuti exact-match/case-sensitive; uji nilai yang sama persis berhasil dan variasi kapitalisasi/spasi ditolak. Jangan menambah popup Detail atau mengubah kebijakan opname.

## Gap lintas fitur yang harus ditutup sebelum cutover

- **ID fisik vs generator:** route create Buku, seed, dan import Top 100 membuat ID eksemplar. Kode generator seed/demo harus dibedakan dari sumber inventory produksi; route/import operasional harus menerima nilai ID yang sesuai label QR fisik.
- **Pencocokan casing:** database menegakkan keunikan nilai mentah, sementara checkout/pengembalian mencari tanpa membedakan kapitalisasi. Target telah ditetapkan exact/case-sensitive. Laporkan pasangan case-variant yang mungkin ambigu pada resolver lama; jangan normalisasi atau mengganti ID otomatis.
- **Lifecycle Buku:** kebijakan target telah ditetapkan: Arsip dapat dipulihkan, menghilangkan judul dari katalog warga tetapi tetap menampilkannya ke admin; batalkan reservasi aktif dengan alasan/notifikasi; tolak arsip bila ada pinjaman aktif. Hapus permanen adalah aksi terpisah; blokir bila ada relasi/riwayat yang perlu dipertahankan, tetapi Eksemplar tanpa riwayat dapat ikut dihapus, termasuk status rusak/hilang.
- **Stock opname dan lokasi:** opname saat ini memvalidasi keberadaan/kondisi terhadap snapshot, bukan lokasi fisik aktual. Tidak ada perubahan opname pada rencana katalog; pembenahan verifikasi rak adalah scope terpisah.
- **API contract:** OpenAPI hanya mendokumentasikan 59 path sedangkan ada 77 file Route Handler; beberapa path/example sirkulasi `staff`/`EXM-*` tidak cocok dengan route aktif. Sumber kontrak harus diperbaiki sebelum consumer memakai generated types.
- **Nama QR:** UI dapat menyebut QR Code, tetapi DB/API masih memakai `kode_barcode` untuk compatibility. Jangan rename field/route tanpa alias, versi/deprecation, inventaris consumer, dan contract test.

### Denda

File utama:

- `frontend/src/app/api/v1/admin/denda/route.ts`
- `frontend/src/app/api/v1/admin/denda/[id]/lunas/route.ts`
- `frontend/src/server/denda-keterlambatan.ts`

Denda tidak perlu menyimpan DDC atau nomor panggil.

### Ulasan

File utama:

- `frontend/src/app/api/v1/ulasan/route.ts`
- `frontend/src/app/api/v1/buku/[slug]/route.ts`
- `frontend/src/server/ulasan-snapshot.ts`

Ulasan tetap terkait judul/karya, bukan eksemplar.

### Literasi

File utama:

- `frontend/src/app/api/v1/admin/literasi/**`
- `frontend/src/app/api/v1/profil/literasi/**`

Literasi memakai catalog title ID dan snapshot terbatas. Aktivitas bacaan tidak membutuhkan copy fisik.
