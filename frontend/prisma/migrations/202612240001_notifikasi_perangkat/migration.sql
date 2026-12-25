CREATE TABLE "notifikasi_perangkat" (
    "id" TEXT NOT NULL,
    "pengguna_id" TEXT NOT NULL,
    "alamat_endpoint" TEXT NOT NULL,
    "kunci_p256dh" TEXT NOT NULL,
    "kunci_auth" TEXT NOT NULL,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diperbarui_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notifikasi_perangkat_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notifikasi_perangkat_alamat_endpoint_key"
    ON "notifikasi_perangkat"("alamat_endpoint");

CREATE INDEX "notifikasi_perangkat_pengguna_id_idx"
    ON "notifikasi_perangkat"("pengguna_id");

ALTER TABLE "notifikasi_perangkat"
    ADD CONSTRAINT "notifikasi_perangkat_pengguna_id_fkey"
    FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
