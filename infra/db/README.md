# Infrastruktur Basis Data BILIK

Skema basis data utama dikelola secara terpusat oleh **Prisma ORM** di [`frontend/prisma/schema.prisma`](../../frontend/prisma/schema.prisma).

## Perintah Pengelolaan Database (dari folder `frontend/`)

```powershell
cd frontend
npm run db:generate   # Generate Prisma Client
npm run db:up         # Sinkronisasi schema ke PostgreSQL (Supabase / Docker)
npm run db:seed       # Menjalankan seed awal (memerlukan INITIAL_ACCOUNT_PASSWORD di env)
npm run db:studio     # Membuka Prisma Studio
```

## PostgreSQL Lokal (Opsional)

Gunakan [`infra/docker-compose.dev.yml`](../docker-compose.dev.yml) bila ingin menjalankan PostgreSQL lokal untuk pengembangan terisolasi.
