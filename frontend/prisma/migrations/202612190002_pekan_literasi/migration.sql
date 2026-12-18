CREATE TYPE "StatusSesiLiterasi" AS ENUM ('aktif', 'selesai');
CREATE TYPE "StatusKehadiranLiterasi" AS ENUM ('tidak_hadir', 'hadir');
CREATE TYPE "MetodeInputLiterasi" AS ENUM ('kiosk', 'mandiri');
CREATE TYPE "AksiRiwayatLiterasi" AS ENUM ('input', 'ubah', 'hapus');

CREATE TABLE "sesi_literasi" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "pin_hash" TEXT NOT NULL,
    "status" "StatusSesiLiterasi" NOT NULL DEFAULT 'aktif',
    "dibuat_oleh_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "selesai_pada" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "sesi_literasi_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "peserta_literasi" (
    "id" TEXT NOT NULL,
    "sesi_id" TEXT NOT NULL,
    "pengguna_id" TEXT NOT NULL,
    "status" "StatusKehadiranLiterasi" NOT NULL DEFAULT 'tidak_hadir',
    "buku_id" TEXT,
    "judul_buku" TEXT,
    "penulis_buku" TEXT,
    "halaman_dari" INTEGER,
    "halaman_sampai" INTEGER,
    "metode" "MetodeInputLiterasi",
    "diinput_oleh_id" TEXT,
    "waktu_input" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "peserta_literasi_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "riwayat_literasi" (
    "id" TEXT NOT NULL,
    "peserta_id" TEXT NOT NULL,
    "diubah_oleh_id" TEXT NOT NULL,
    "aksi" "AksiRiwayatLiterasi" NOT NULL,
    "metode" "MetodeInputLiterasi",
    "data_sebelum" JSONB,
    "data_sesudah" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "riwayat_literasi_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sesi_literasi_slug_key" ON "sesi_literasi"("slug");
CREATE INDEX "sesi_literasi_status_created_at_idx" ON "sesi_literasi"("status", "created_at" DESC);
CREATE INDEX "sesi_literasi_deleted_at_created_at_idx" ON "sesi_literasi"("deleted_at", "created_at" DESC);
CREATE UNIQUE INDEX "peserta_literasi_sesi_id_pengguna_id_key" ON "peserta_literasi"("sesi_id", "pengguna_id");
CREATE INDEX "peserta_literasi_sesi_id_status_pengguna_id_idx" ON "peserta_literasi"("sesi_id", "status", "pengguna_id");
CREATE INDEX "peserta_literasi_pengguna_id_waktu_input_idx" ON "peserta_literasi"("pengguna_id", "waktu_input" DESC);
CREATE INDEX "riwayat_literasi_peserta_id_created_at_idx" ON "riwayat_literasi"("peserta_id", "created_at" DESC);

ALTER TABLE "sesi_literasi" ADD CONSTRAINT "sesi_literasi_dibuat_oleh_id_fkey"
FOREIGN KEY ("dibuat_oleh_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "peserta_literasi" ADD CONSTRAINT "peserta_literasi_sesi_id_fkey"
FOREIGN KEY ("sesi_id") REFERENCES "sesi_literasi"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "peserta_literasi" ADD CONSTRAINT "peserta_literasi_pengguna_id_fkey"
FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "peserta_literasi" ADD CONSTRAINT "peserta_literasi_buku_id_fkey"
FOREIGN KEY ("buku_id") REFERENCES "buku"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "peserta_literasi" ADD CONSTRAINT "peserta_literasi_diinput_oleh_id_fkey"
FOREIGN KEY ("diinput_oleh_id") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "riwayat_literasi" ADD CONSTRAINT "riwayat_literasi_peserta_id_fkey"
FOREIGN KEY ("peserta_id") REFERENCES "peserta_literasi"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "riwayat_literasi" ADD CONSTRAINT "riwayat_literasi_diubah_oleh_id_fkey"
FOREIGN KEY ("diubah_oleh_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
