ALTER TABLE "kebijakan_sistem"
ADD COLUMN IF NOT EXISTS "maks_durasi_perpanjangan_hari" INTEGER NOT NULL DEFAULT 14,
ADD COLUMN IF NOT EXISTS "jendela_pelanggaran_hari" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN IF NOT EXISTS "batas_pengajuan_tidak_diambil" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN IF NOT EXISTS "durasi_blokir_sementara_hari" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN IF NOT EXISTS "blokir_permanen_setelah" INTEGER NOT NULL DEFAULT 3;
