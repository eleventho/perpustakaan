ALTER TABLE "pengguna"
ADD COLUMN "token_nfc" TEXT;

CREATE UNIQUE INDEX "pengguna_token_nfc_key"
ON "pengguna"("token_nfc");
