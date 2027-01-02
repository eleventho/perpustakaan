# Topologi Monolith Saat Ini

## Ukuran

Baseline pada 1 Januari 2027:

- 53.568 LOC TypeScript/JavaScript pada scope `frontend`;
- 317 file TypeScript/TSX authored;
- 77 Route Handler `route.ts`;
- modul terdeteksi: `app`, `components`, `server`, `lib`, `types`, `i18n`;
- stack: Next.js 16, React 19, TypeScript 5.9, Prisma 6.19, PostgreSQL/Supabase.

## Grup domain

Pengelompokan berikut adalah **peta tanggung jawab**, bukan klaim bahwa setiap grup sudah menjadi modul runtime terpisah. Runtime aplikasi yang ditemukan terutama berupa Route Handler Next.js, Prisma, dan helper di `src/server`, `src/lib`, serta `src/types`.

| Group | Modul/logika utama | Sumber utama |
|---|---|---|
| G1 Catalog | metadata Buku, kategori, DDC, katalog, detail Buku | `src/app/api/v1/admin/buku/**`, `src/app/api/v1/buku/**`, `src/app/api/v1/katalog/**`, `src/server/catalog.ts` |
| G2 Inventory | Eksemplar, LokasiRak, ID item yang dibawa QR fisik, status item | `src/app/api/v1/admin/eksemplar/**`, `src/app/api/v1/admin/lokasi-rak/**`, `prisma/schema.prisma` |
| G3 Circulation | reservasi tingkat Buku, alokasi copy, FIFO, pinjaman, pengembalian | `src/app/api/v1/reservasi/**`, `src/app/api/v1/admin/sirkulasi/**`, `src/server/fifo.ts`, `src/server/pengingat-pengajuan.ts` |
| G4 Fine | denda, jatuh tempo, pelunasan | `src/app/api/v1/admin/denda/**`, `src/server/denda-keterlambatan.ts` |
| G5 Stock Opname | snapshot inventory, pemindaian ID item, temuan kondisi, konfirmasi status | `src/app/api/v1/admin/opname/**`, `src/server/opname/**`, `src/types/opname.ts` |
| G6 Community | ulasan, laporan ulasan, favorit | `src/app/api/v1/ulasan/**`, `src/app/api/v1/favorit/**`, `src/server/ulasan-snapshot.ts` |
| G7 Literacy | sesi literasi, peserta, buku bacaan | `src/app/api/v1/admin/literasi/**`, `src/app/api/v1/profil/literasi/**`, `src/app/(admin)/admin/literasi/**` |
| G8 Reporting/Audit | laporan, dashboard, audit log | `src/app/api/v1/admin/laporan/**`, `src/app/api/v1/admin/dashboard/**`, `src/server/audit.ts` |
| G9 Shared Foundation | auth, pengguna, notifikasi, realtime, cache | `src/server/auth.ts`, `src/server/realtime.ts`, `src/server/prisma.ts`, `src/lib/**` |

## Model data saat ini

```text
Pengguna
Buku
Kategori
LokasiRak
Eksemplar
Reservasi
Pinjaman
Denda
Ulasan
OpnameSesi
OpnameDetail
SesiLiterasi
PesertaLiterasi
LogAudit
```

Temuan penting:

- `Buku` adalah record katalog lokal yang menggabungkan metadata bibliografis; model Work/Expression/Manifestation eksplisit belum ada.
- `Eksemplar` sudah menjadi physical item.
- `Reservasi` mengacu langsung ke `Buku` dan dapat diikat ke `Eksemplar` ketika dialokasikan.
- `Pinjaman` memiliki relasi langsung ke `Eksemplar`.
- `Denda` memiliki relasi ke `Pinjaman`, yang sudah cukup kuat.
- `OpnameDetail` menyimpan snapshot item, judul, lokasi, dan status awal; scan memverifikasi ID item/kondisi, bukan lokasi fisik yang teramati.
- `PesertaLiterasi` memiliki `buku_id` optional dan snapshot judul/penulis.
- `Ulasan` terhubung ke `Buku`, sehingga dapat dipertahankan sebagai ulasan judul.
- `LokasiRak` sudah menjadi master data dengan foreign key eksemplar.
- `Eksemplar.status` adalah satu state operasional yang mencakup ketersediaan, status sirkulasi, dan kondisi seperti rusak/hilang; tidak ada pemisahan kolom fisik/sirkulasi.
- `LokasiRak.rentang_ddc` tidak digunakan sebagai aturan validasi atau auto-placement yang ditegakkan.

## Alur runtime yang ada

```text
Katalog publik -> server/catalog.ts -> Prisma (Buku/Kategori/Eksemplar) -> DTO
Admin Buku -> Route Handler -> Prisma Buku + Eksemplar -> audit/cache invalidation
Admin Eksemplar -> Route Handler -> Prisma Eksemplar/LokasiRak -> audit + FIFO/cache
Reservasi -> Route Handler -> Buku + (opsional) Eksemplar -> FIFO -> notifikasi/realtime
Checkout/return -> QR-carried item ID -> Eksemplar -> Pinjaman -> Denda -> audit/realtime
Stock opname -> snapshot semua Eksemplar -> scan item ID/kondisi -> konfirmasi status item
Ulasan/Favorit -> Buku
Literasi -> Buku opsional + snapshot judul/penulis
```

Tidak ditemukan pemanggilan Route Handler aktif ke implementasi SQL lama di `src/server/domain/sirkulasi.ts` atau `reservasi.ts`; modul reservasi lama masih dirujuk pengujian unit. Perlakukan sebagai legacy sampai penggunaan, kontrak, dan pengujiannya ditangani secara eksplisit.

## Critical slices

1. Catalog mutation versus availability mutation.
2. ID item (dibawa QR Code) versus ISBN bibliografis.
3. Physical location versus call number.
4. Stock system status versus physical finding.
5. Bibliographic snapshot versus live catalog metadata.
6. Reservation title-level versus allocated copy-level.
7. Fine value versus loan/due date facts.
8. Physical rack observed during opname versus rack stored in the system (currently not compared or captured).
