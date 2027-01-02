# BILIK — Perpustakaan Digital SMK TI BAZMA

Platform Perpustakaan Digital & Sirkulasi Terpadu untuk **SMK TI BAZMA** di bawah naungan **Yayasan BAZMA Pertamina** (Proyek TEFA — Software as a Service).

---

## Arsitektur & Aplikasi Utama

Seluruh sistem BILIK berjalan dalam satu aplikasi fullstack terpadu di direktori [`frontend/`](frontend/):

- **Frontend & API:** Next.js 16 (App Router, Turbopack), React 19, TypeScript (Strict), Tailwind CSS v4, Radix UI Primitives, Lucide Icons, Plus Jakarta Sans.
- **Basis Data & ORM:** PostgreSQL (Supabase / Docker) + Prisma ORM (`frontend/prisma/schema.prisma`).
- **Autentikasi & RBAC:** Cookie sesi `httpOnly` (`bilik_session`) tersimpan di tabel `sesi`, validasi password dengan `bcryptjs`, serta hak akses bertingkat (`warga`, `admin`, `admin_master`).
- **Spesifikasi API:** OpenAPI 3.0.3 (`docs/02-api/openapi.yaml`) + RFC 7807 Problem Details.

---

## Peran Pengguna

| Peran | Akses & Wewenang |
|---|---|
| **Warga** | Katalog & pencarian buku, favorit, rating/ulasan, pengajuan peminjaman (24 jam), antrean FIFO, perpanjangan mandiri, dan profil pribadi. |
| **Admin** | Operasional & manajemen perpustakaan: Meja Sirkulasi (identifikasi warga + scan QR Code fisik), validasi/penolakan pengajuan, pengembalian & denda otomatis, CRUD buku & eksemplar, Stock Opname, manajemen warga, pengaturan kebijakan, dan audit log. |
| **Admin Master** | Memiliki seluruh wewenang `admin` ditambah hak eksklusif untuk mengangkat atau mencabut peran `admin`. |

---

## Pusat Acuan Dokumentasi (`docs/`)

Indeks utama dokumentasi produk dan arsitektur berada di [`docs/README.md`](docs/README.md). `README` teknis yang terikat pada modul, `AGENTS.md`, dan panduan skill tetap berada dekat komponen atau tooling yang menggunakannya:

- **Konsolidasi Konsep:** [`docs/01-arsitektur/konsolidasi-bilik.md`](docs/01-arsitektur/konsolidasi-bilik.md)
- **Aturan Bisnis Final:** [`docs/01-arsitektur/aturan-bisnis.md`](docs/01-arsitektur/aturan-bisnis.md)
- **Spesifikasi Teknis Backend:** [`docs/01-arsitektur/spesifikasi-backend.md`](docs/01-arsitektur/spesifikasi-backend.md)
- **Standar Penamaan & Bahasa:** [`docs/01-arsitektur/penamaan-dan-bahasa.md`](docs/01-arsitektur/penamaan-dan-bahasa.md)
- **Standard Katalogisasi:** [`docs/00-konteks/00-standar-katalogisasi.md`](docs/00-konteks/00-standar-katalogisasi.md)
- **Arsitektur Katalog Buku:** [`docs/01-arsitektur/04-arsitektur-katalog-buku.md`](docs/01-arsitektur/04-arsitektur-katalog-buku.md)
- **Roadmap Standardisasi:** [`docs/05-laporan/2027-01-roadmap-standardisasi-katalog.md`](docs/05-laporan/2027-01-roadmap-standardisasi-katalog.md)
- **Design System Resmi:** [`docs/03-desain/00-design-system.md`](docs/03-desain/00-design-system.md)
- **Tata Kelola AI Agent:** [`AGENTS.md`](AGENTS.md) & [`frontend/AGENTS.md`](frontend/AGENTS.md)

---

## Perintah Pengembangan (`frontend/`)

```powershell
cd frontend
npm run dev          # Menjalankan aplikasi Next.js di localhost:3000
npm run typecheck    # Pemeriksaan tipe TypeScript
npm run lint         # Pemeriksaan ESLint
npm run test         # Menjalankan unit test (Vitest)
npm run build        # Build produksi Next.js
npm run db:generate  # Generate Prisma Client
npm run db:up        # Sinkronisasi schema Prisma ke PostgreSQL
```
