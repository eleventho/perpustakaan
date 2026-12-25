-- Pertahankan satu pengajuan perpanjangan terbaru untuk setiap pinjaman.
-- Baris lama tidak perlu dipertahankan pada dataset dummy BILIK.
WITH keeper AS (
  SELECT DISTINCT ON (pinjaman_id) id
  FROM ajuan_perpanjangan
  ORDER BY pinjaman_id, created_at DESC, id DESC
)
DELETE FROM ajuan_perpanjangan AS a
WHERE a.id NOT IN (SELECT id FROM keeper);

CREATE UNIQUE INDEX IF NOT EXISTS "ajuan_perpanjangan_pinjaman_id_key"
ON ajuan_perpanjangan(pinjaman_id);
