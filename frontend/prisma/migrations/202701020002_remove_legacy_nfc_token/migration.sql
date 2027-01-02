DROP INDEX IF EXISTS "pengguna_token_nfc_key";

ALTER TABLE "pengguna"
DROP COLUMN IF EXISTS "token_nfc";
