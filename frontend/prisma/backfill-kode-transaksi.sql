BEGIN;

UPDATE reservasi
SET
  kode_antrean = COALESCE(
    kode_antrean,
    CASE
      WHEN kode_reservasi LIKE 'ANT-%' THEN kode_reservasi
      ELSE 'ANT-' ||
        to_char(created_at + INTERVAL '7 hours', 'YYYYMMDD') || '-' ||
        substr(upper(replace(id::text, '-', '')), 1, 24)
    END
  ),
  kode_reservasi = CASE
    WHEN kode_reservasi LIKE 'ANT-%' THEN 'RSV-' ||
      to_char(created_at + INTERVAL '7 hours', 'YYYYMMDD') || '-' ||
      substr(upper(replace(id::text, '-', '')), 1, 24)
    ELSE kode_reservasi
  END,
  jenis = CASE WHEN status = 'siap_diambil' THEN 'pengajuan' ELSE jenis END
WHERE jenis = 'antre';

UPDATE pinjaman
SET kode_pinjaman = 'PNJ-' ||
  to_char(tanggal_pinjam + INTERVAL '7 hours', 'YYYYMMDD') || '-' ||
  substr(upper(replace(id::text, '-', '')), 1, 24)
WHERE kode_pinjaman IS NULL;

COMMIT;
