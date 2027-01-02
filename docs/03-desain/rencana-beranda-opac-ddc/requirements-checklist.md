# Requirements Quality Checklist

## Requirement ID Coverage

- [x] Semua kebutuhan memakai format REQ-XXX.
- [x] Setiap ID unik dan berurutan.
- [x] Semua kebutuhan dipetakan ke item implementasi di `plan.md`.

## Testability

- [x] Setiap kebutuhan dapat diverifikasi secara mandiri.
- [x] Skenario penerimaan menggunakan Given-When-Then.
- [x] Batas daftar, periode popularitas, dan fallback dijelaskan.

## Completeness

- [x] Scope Baseline membedakan lingkup dan pengecualian.
- [x] Skenario pengguna diprioritaskan.
- [x] Urutan bagian beranda, Kelas DDC Terlaris, Buku Terbaru, OPAC, DDC, admin katalog, footer, dan kartu sosial tercakup.
- [x] Kriteria sukses dapat diverifikasi.

## Constitution Alignment

- [x] Mengikuti `AGENTS.md` sebagai sumber prinsip proyek yang tersedia.
- [x] Mempertahankan kontrak API, pagination cursor, standar Bahasa Indonesia, desain responsif, dan aksesibilitas.
- [x] Tidak mengarang tautan sosial atau memetakan DDC secara otomatis.

## Keputusan yang Perlu Dikonfirmasi Sebelum Implementasi

- [ ] Setujui atau ubah batas 10 buku populer dan 24 buku Lainnya.
- [ ] Setujui periode 90 hari serta fallback jumlah pinjaman sepanjang waktu.
- [x] Format sosial dipilih: kartu pratinjau, tanpa embed feed langsung.
- [ ] Sediakan URL resmi posting/profil serta aset pratinjau sosial SMK TI BAZMA.
- [x] Footer tidak mempromosikan aplikasi seluler; BILIK hanya PWA.
- [x] Arah slogan footer mengikuti “Energi masa depan Indonesia, jago IT pinter ngaji”; penataan headline/subline tidak mengubah kata-katanya.
- [ ] Setujui atau ubah batas 6 kategori terlaris, 8 buku terbaru, dan minimum 3 ulasan untuk klaim rating tertinggi.
- [ ] Tinjau hasil pemetaan kode DDC dari `nomor_panggil` lama sebelum data di-backfill.
