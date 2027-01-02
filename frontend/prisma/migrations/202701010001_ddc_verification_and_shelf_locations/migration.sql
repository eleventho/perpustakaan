CREATE TYPE "StatusVerifikasiDdc" AS ENUM ('belum_ditinjau', 'terverifikasi');

ALTER TABLE "buku"
ADD COLUMN "status_ddc" "StatusVerifikasiDdc" NOT NULL DEFAULT 'belum_ditinjau',
ADD COLUMN "sumber_kode_ddc" TEXT,
ADD COLUMN "ddc_diverifikasi_pada" TIMESTAMP(3);

CREATE TABLE "lokasi_rak" (
    "kode" TEXT NOT NULL,
    "zona" TEXT,
    "rentang_ddc" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lokasi_rak_pkey" PRIMARY KEY ("kode")
);

INSERT INTO "lokasi_rak" ("kode", "created_at", "updated_at")
SELECT DISTINCT "lokasi_rak", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "eksemplar"
ON CONFLICT ("kode") DO NOTHING;

INSERT INTO "lokasi_rak" ("kode", "created_at", "updated_at")
VALUES ('Belum ditentukan', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("kode") DO NOTHING;

CREATE INDEX "lokasi_rak_aktif_kode_idx" ON "lokasi_rak"("aktif", "kode");

ALTER TABLE "eksemplar"
ALTER COLUMN "lokasi_rak" SET DEFAULT 'Belum ditentukan';

ALTER TABLE "eksemplar"
ADD CONSTRAINT "eksemplar_lokasi_rak_fkey"
FOREIGN KEY ("lokasi_rak") REFERENCES "lokasi_rak"("kode")
ON DELETE RESTRICT ON UPDATE CASCADE;
