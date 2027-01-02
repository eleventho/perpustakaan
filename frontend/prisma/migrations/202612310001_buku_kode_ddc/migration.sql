ALTER TABLE "buku"
ADD COLUMN IF NOT EXISTS "kode_ddc" TEXT;

CREATE INDEX IF NOT EXISTS "buku_kode_ddc_idx"
ON "buku"("kode_ddc");
