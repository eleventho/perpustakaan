-- Gabungkan denda duplikat sebelum constraint satu denda per pinjaman diterapkan.
WITH agg AS (
  SELECT
    pinjaman_id,
    MAX(jumlah_hari_terlambat) AS jumlah_hari_terlambat,
    MAX(nominal) AS nominal,
    BOOL_OR(status::text = 'belum_lunas') AS memiliki_belum_lunas,
    BOOL_OR(status::text = 'lunas') AS memiliki_lunas,
    MAX(dilunasi_pada) AS dilunasi_pada
  FROM denda
  GROUP BY pinjaman_id
),
keeper AS (
  SELECT DISTINCT ON (pinjaman_id) id, pinjaman_id
  FROM denda
  ORDER BY pinjaman_id, created_at DESC, id DESC
)
UPDATE denda AS d
SET
  jumlah_hari_terlambat = agg.jumlah_hari_terlambat,
  nominal = agg.nominal,
  status = CASE
    WHEN agg.memiliki_belum_lunas THEN 'belum_lunas'::"StatusDenda"
    WHEN agg.memiliki_lunas THEN 'lunas'::"StatusDenda"
    ELSE 'dibebaskan'::"StatusDenda"
  END,
  dilunasi_pada = CASE
    WHEN agg.memiliki_belum_lunas THEN NULL
    ELSE agg.dilunasi_pada
  END
FROM agg
JOIN keeper ON keeper.pinjaman_id = agg.pinjaman_id
WHERE d.id = keeper.id;

WITH keeper AS (
  SELECT DISTINCT ON (pinjaman_id) id
  FROM denda
  ORDER BY pinjaman_id, created_at DESC, id DESC
)
DELETE FROM denda AS d
WHERE EXISTS (
  SELECT 1
  FROM denda AS kandidat
  WHERE kandidat.pinjaman_id = d.pinjaman_id
    AND kandidat.id <> d.id
)
AND d.id NOT IN (SELECT id FROM keeper);

CREATE UNIQUE INDEX IF NOT EXISTS "denda_pinjaman_id_key"
ON denda(pinjaman_id);
