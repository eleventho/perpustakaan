CREATE TYPE "SesiKunjungan" AS ENUM ('pagi', 'siang');

ALTER TABLE "kunjungan_tamu"
    ADD COLUMN "tanggal_operasional" DATE,
    ADD COLUMN "sesi_kunjungan" "SesiKunjungan";

UPDATE "kunjungan_tamu"
SET
    "tanggal_operasional" = (
        ("waktu_kunjungan" AT TIME ZONE 'UTC')
        AT TIME ZONE 'Asia/Jakarta'
    )::date,
    "sesi_kunjungan" = CASE
        WHEN EXTRACT(
            HOUR FROM (
                ("waktu_kunjungan" AT TIME ZONE 'UTC')
                AT TIME ZONE 'Asia/Jakarta'
            )
        ) < 12 THEN 'pagi'::"SesiKunjungan"
        ELSE 'siang'::"SesiKunjungan"
    END;

ALTER TABLE "kunjungan_tamu"
    ALTER COLUMN "tanggal_operasional" SET NOT NULL,
    ALTER COLUMN "sesi_kunjungan" SET NOT NULL,
    ADD COLUMN "dibatalkan_pada" TIMESTAMP(3),
    ADD COLUMN "dibatalkan_oleh_id" TEXT;

CREATE INDEX "kunjungan_tamu_tanggal_operasional_idx"
    ON "kunjungan_tamu"("tanggal_operasional");

CREATE INDEX "kunjungan_tamu_pengguna_sesi_idx"
    ON "kunjungan_tamu"("pengguna_id", "tanggal_operasional", "sesi_kunjungan");

ALTER TABLE "kunjungan_tamu"
    ADD CONSTRAINT "kunjungan_tamu_dibatalkan_oleh_id_fkey"
    FOREIGN KEY ("dibatalkan_oleh_id") REFERENCES "pengguna"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "keanggotaan_warga" (
    "id" TEXT NOT NULL,
    "pengguna_id" TEXT NOT NULL,
    "mulai_berlaku_pada" TIMESTAMP(3) NOT NULL,
    "berakhir_pada" TIMESTAMP(3),

    CONSTRAINT "keanggotaan_warga_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "keanggotaan_warga_pengguna_masa_idx"
    ON "keanggotaan_warga"("pengguna_id", "mulai_berlaku_pada", "berakhir_pada");

ALTER TABLE "keanggotaan_warga"
    ADD CONSTRAINT "keanggotaan_warga_pengguna_id_fkey"
    FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "keanggotaan_warga" (
    "id",
    "pengguna_id",
    "mulai_berlaku_pada",
    "berakhir_pada"
)
SELECT
    gen_random_uuid()::text,
    "id",
    GREATEST("created_at", TIMESTAMP '2026-12-24 17:00:00'),
    NULL
FROM "pengguna"
WHERE 'warga'::"KodePeran" = ANY("peran")
  AND "deleted_at" IS NULL;

CREATE TABLE "agenda_operasional" (
    "id" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "judul" TEXT NOT NULL,
    "catatan" TEXT NOT NULL DEFAULT '',
    "dibuat_oleh_id" TEXT NOT NULL,
    "diubah_oleh_id" TEXT NOT NULL,
    "dihapus_oleh_id" TEXT,
    "dihapus_pada" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agenda_operasional_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "agenda_operasional_tanggal_hapus_idx"
    ON "agenda_operasional"("tanggal", "dihapus_pada");

ALTER TABLE "agenda_operasional"
    ADD CONSTRAINT "agenda_operasional_dibuat_oleh_id_fkey"
    FOREIGN KEY ("dibuat_oleh_id") REFERENCES "pengguna"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "agenda_operasional_diubah_oleh_id_fkey"
    FOREIGN KEY ("diubah_oleh_id") REFERENCES "pengguna"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "agenda_operasional_dihapus_oleh_id_fkey"
    FOREIGN KEY ("dihapus_oleh_id") REFERENCES "pengguna"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "hari_tanpa_kunjungan" (
    "tanggal" DATE NOT NULL,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hari_tanpa_kunjungan_pkey" PRIMARY KEY ("tanggal")
);

CREATE TABLE "progres_penanda_hari_tanpa_kunjungan" (
    "id" TEXT NOT NULL DEFAULT 'utama',
    "tanggal_terakhir_diproses" DATE NOT NULL,
    "diperbarui_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "progres_penanda_hari_tanpa_kunjungan_pkey" PRIMARY KEY ("id")
);

INSERT INTO "progres_penanda_hari_tanpa_kunjungan" (
    "id",
    "tanggal_terakhir_diproses",
    "diperbarui_pada"
) VALUES (
    'utama',
    DATE '2026-12-24',
    CURRENT_TIMESTAMP
);
