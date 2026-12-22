ALTER TABLE "opname_sesi"
    ADD COLUMN IF NOT EXISTS "kode_akses_hash" TEXT,
    ADD COLUMN IF NOT EXISTS "dimulai_pada" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "diselesaikan_pada" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "dikonfirmasi_oleh_id" TEXT,
    ADD COLUMN IF NOT EXISTS "dikonfirmasi_pada" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "dibatalkan_oleh_id" TEXT,
    ADD COLUMN IF NOT EXISTS "dibatalkan_pada" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "alasan_batal" TEXT;

UPDATE "opname_sesi"
SET "dimulai_pada" = "dibuat_pada"
WHERE "dimulai_pada" IS NULL;

ALTER TABLE "opname_sesi"
    ALTER COLUMN "dimulai_pada" SET DEFAULT CURRENT_TIMESTAMP,
    ALTER COLUMN "dimulai_pada" SET NOT NULL,
    ALTER COLUMN "status" SET DEFAULT 'berlangsung';

ALTER TABLE "opname_detail"
    ADD COLUMN IF NOT EXISTS "kode_barcode_snapshot" TEXT,
    ADD COLUMN IF NOT EXISTS "buku_id_snapshot" TEXT,
    ADD COLUMN IF NOT EXISTS "judul_buku_snapshot" TEXT,
    ADD COLUMN IF NOT EXISTS "penulis_buku_snapshot" TEXT,
    ADD COLUMN IF NOT EXISTS "cover_url_snapshot" TEXT,
    ADD COLUMN IF NOT EXISTS "lokasi_rak_snapshot" TEXT,
    ADD COLUMN IF NOT EXISTS "dipindai_oleh_id" TEXT;

UPDATE "opname_detail" AS detail
SET
    "kode_barcode_snapshot" = eksemplar."kode_barcode",
    "buku_id_snapshot" = buku."id",
    "judul_buku_snapshot" = buku."judul",
    "penulis_buku_snapshot" = buku."penulis",
    "cover_url_snapshot" = COALESCE(buku."cover_url", ''),
    "lokasi_rak_snapshot" = eksemplar."lokasi_rak"
FROM "eksemplar" AS eksemplar
JOIN "buku" AS buku ON buku."id" = eksemplar."buku_id"
WHERE eksemplar."id" = detail."eksemplar_id"
  AND (
      detail."kode_barcode_snapshot" IS NULL
      OR detail."kode_barcode_snapshot" = ''
      OR detail."buku_id_snapshot" IS NULL
      OR detail."buku_id_snapshot" = ''
      OR detail."judul_buku_snapshot" IS NULL
      OR detail."judul_buku_snapshot" = ''
      OR detail."penulis_buku_snapshot" IS NULL
      OR detail."penulis_buku_snapshot" = ''
      OR detail."cover_url_snapshot" IS NULL
      OR detail."cover_url_snapshot" = ''
      OR detail."lokasi_rak_snapshot" IS NULL
      OR detail."lokasi_rak_snapshot" = 'Rak A1'
  );

ALTER TABLE "opname_detail"
    ALTER COLUMN "kode_barcode_snapshot" SET DEFAULT '',
    ALTER COLUMN "kode_barcode_snapshot" SET NOT NULL,
    ALTER COLUMN "buku_id_snapshot" SET DEFAULT '',
    ALTER COLUMN "buku_id_snapshot" SET NOT NULL,
    ALTER COLUMN "judul_buku_snapshot" SET DEFAULT '',
    ALTER COLUMN "judul_buku_snapshot" SET NOT NULL,
    ALTER COLUMN "penulis_buku_snapshot" SET DEFAULT '',
    ALTER COLUMN "penulis_buku_snapshot" SET NOT NULL,
    ALTER COLUMN "cover_url_snapshot" SET DEFAULT '',
    ALTER COLUMN "cover_url_snapshot" SET NOT NULL,
    ALTER COLUMN "lokasi_rak_snapshot" SET DEFAULT 'Rak A1',
    ALTER COLUMN "lokasi_rak_snapshot" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "opname_sesi_status_dibuat_pada_idx"
    ON "opname_sesi"("status", "dibuat_pada" DESC);
CREATE INDEX IF NOT EXISTS "opname_detail_sesi_id_sudah_dipindai_idx"
    ON "opname_detail"("sesi_id", "sudah_dipindai");
CREATE INDEX IF NOT EXISTS "opname_detail_sesi_id_kode_barcode_snapshot_idx"
    ON "opname_detail"("sesi_id", "kode_barcode_snapshot");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'opname_sesi_dikonfirmasi_oleh_id_fkey'
    ) THEN
        ALTER TABLE "opname_sesi"
            ADD CONSTRAINT "opname_sesi_dikonfirmasi_oleh_id_fkey"
            FOREIGN KEY ("dikonfirmasi_oleh_id") REFERENCES "pengguna"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'opname_sesi_dibatalkan_oleh_id_fkey'
    ) THEN
        ALTER TABLE "opname_sesi"
            ADD CONSTRAINT "opname_sesi_dibatalkan_oleh_id_fkey"
            FOREIGN KEY ("dibatalkan_oleh_id") REFERENCES "pengguna"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'opname_detail_dipindai_oleh_id_fkey'
    ) THEN
        ALTER TABLE "opname_detail"
            ADD CONSTRAINT "opname_detail_dipindai_oleh_id_fkey"
            FOREIGN KEY ("dipindai_oleh_id") REFERENCES "pengguna"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
