# Ringkasan Audit Keamanan BILIK

Tanggal pemeriksaan: 25 Desember 2026

## Temuan

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟠 HIGH | [route.ts](../../frontend/src/app/api/v1/admin/pengguna/route.ts), `frontend/src/app/(admin)/admin/pengguna/page.tsx` | 304; 499 | Reset massal menetapkan satu kredensial bersama dan UI reset individual mengisinya sebagai nilai awal. Risiko pengambilalihan akun ini diterima sementara oleh pemilik untuk pengujian dan belum dimitigasi. | 9/10 |
| 2 | 🟠 HIGH | [seed.ts](../../frontend/prisma/seed.ts) | 10, 54-61, 101-117 | Jika `INITIAL_ACCOUNT_PASSWORD` tidak disetel, seed dapat membuat akun Admin Master dengan kata sandi tetap. Jika seed berjalan sebelum akun itu ada pada basis data yang dapat dijangkau, pihak yang mengetahui nilai bawaan dapat masuk dan menggantinya. | 8/10 |
| 3 | 🟡 MEDIUM | [route.ts](../../frontend/src/app/api/v1/cron/harian/route.ts), [cron-auth.ts](../../frontend/src/server/cron-auth.ts) | 278-279; 5-15 | GET menjalankan proses mutasi harian, sementara autentikasi menerima sesi Admin Master. Navigasi lintas situs saat Admin Master login dapat memicu pembaruan pinjaman, denda, dan notifikasi. | 9/10 |
| 4 | 🟡 MEDIUM | [route.ts](../../frontend/src/app/api/v1/auth/masuk/route.ts) | 14-46 | Tidak ditemukan pembatasan percobaan login di aplikasi. Jika deployment juga tidak membatasi permintaan, penyerang dapat mencoba kata sandi berulang kali pada nomor induk yang diketahui. Proteksi di lapisan deployment belum diverifikasi. | 8/10 |

## Rekomendasi

1. Gagalkan proses seed jika kata sandi awal tidak diberikan secara eksplisit. Batasi pembuatan akun Admin Master ke proses bootstrap yang terkendali.
2. Jangan izinkan GET menjalankan mutasi. Pisahkan autentikasi scheduler berbasis secret bearer dari aksi manual melalui browser. Jika aksi manual diperlukan, validasi `Origin` dan gunakan perlindungan CSRF.
3. Terapkan rate limit terdistribusi untuk login berdasarkan akun dan sumber permintaan, dengan jeda progresif.
4. Ganti reset dengan kredensial bersama melalui alur reset berbasis email terverifikasi setelah tersedia domain pengirim yang DNS-nya dapat dikelola. Untuk sementara, risiko ini tetap diterima atas permintaan pemilik.

## Perbaikan yang sudah ada di working tree

Open redirect pada login dibatasi ke tujuan lokal oleh [tujuan-pengalihan.ts](../../frontend/src/lib/tujuan-pengalihan.ts), dengan pengujian di [tujuan-pengalihan.test.ts](../../frontend/src/lib/__tests__/tujuan-pengalihan.test.ts). Perubahan ini ada di working tree saat pemeriksaan; commit dan deployment-nya tidak diverifikasi.

## Cakupan dan batasan

Pemeriksaan mencakup handler API, autentikasi dan otorisasi, sesi, operasi basis data dan query raw, upload foto, push/realtime, serta alur data pengguna yang terkait. Query raw yang ditinjau menggunakan tagged template. Tidak ditemukan SQL injection terkonfirmasi pada query yang diperiksa atau sink HTML mentah seperti `dangerouslySetInnerHTML` dan `innerHTML`.

Pemeriksaan ini tidak memverifikasi nilai environment, basis data produksi, pengaturan firewall atau header di dashboard, maupun advisori dependensi eksternal. Hasil ini bukan jaminan bahwa seluruh kode dan konfigurasi bebas kerentanan.
