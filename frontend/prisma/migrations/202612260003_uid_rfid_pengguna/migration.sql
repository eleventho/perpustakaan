ALTER TABLE "pengguna"
ADD COLUMN "uid_rfid" TEXT;

CREATE UNIQUE INDEX "pengguna_uid_rfid_key"
ON "pengguna"("uid_rfid");
