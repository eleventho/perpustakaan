-- Allow a borrower to submit again after an earlier extension request is rejected.
DROP INDEX IF EXISTS "ajuan_perpanjangan_pinjaman_id_key";

CREATE INDEX IF NOT EXISTS "AjuanPerpanjangan_pinjaman_id_status_created_at_idx"
ON "ajuan_perpanjangan" ("pinjaman_id", "status", "created_at" DESC);
