ALTER TABLE "pengguna"
ADD COLUMN IF NOT EXISTS "blokir_laporan_ulasan_hingga" TIMESTAMP(3);

ALTER TABLE "ulasan"
ADD COLUMN IF NOT EXISTS "dihapus_pada" TIMESTAMP(3);

ALTER TABLE "laporan_ulasan"
ADD COLUMN IF NOT EXISTS "ulasan_snapshot" JSONB;

UPDATE "laporan_ulasan" AS laporan
SET "ulasan_snapshot" = jsonb_build_object(
  'ulasan', jsonb_build_object(
    'id', ulasan."id",
    'rating', ulasan."rating",
    'komentar', ulasan."komentar",
    'created_at', ulasan."created_at"
  ),
  'pembuat', jsonb_build_object(
    'id', pembuat."id",
    'nama_lengkap', pembuat."nama_lengkap",
    'nomor_induk', pembuat."nomor_induk",
    'jabatan', pembuat."jabatan",
    'kelas', pembuat."kelas",
    'jurusan', pembuat."jurusan",
    'foto_url', pembuat."foto_url"
  ),
  'buku', jsonb_build_object(
    'id', buku."id",
    'slug', buku."slug",
    'judul', buku."judul",
    'penulis', buku."penulis",
    'isbn', buku."isbn",
    'nomor_panggil', buku."nomor_panggil",
    'cover_url', buku."cover_url"
  )
)
FROM "ulasan" AS ulasan
JOIN "pengguna" AS pembuat ON pembuat."id" = ulasan."pengguna_id"
JOIN "buku" AS buku ON buku."id" = ulasan."buku_id"
WHERE laporan."ulasan_id" = ulasan."id"
  AND laporan."ulasan_snapshot" IS NULL;

ALTER TABLE "laporan_ulasan"
ALTER COLUMN "ulasan_id" DROP NOT NULL;

ALTER TABLE "laporan_ulasan"
DROP CONSTRAINT IF EXISTS "laporan_ulasan_ulasan_id_fkey";

ALTER TABLE "laporan_ulasan"
ADD CONSTRAINT "laporan_ulasan_ulasan_id_fkey"
FOREIGN KEY ("ulasan_id") REFERENCES "ulasan"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
