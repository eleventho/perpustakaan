CREATE TYPE "JabatanWarga" AS ENUM ('siswa', 'guru', 'staf');

ALTER TABLE "pengguna"
ADD COLUMN "jabatan" "JabatanWarga",
ADD COLUMN "kelas" TEXT,
ADD COLUMN "jurusan" TEXT;

UPDATE "pengguna"
SET "jabatan" = 'siswa',
    "kelas" = 'XII',
    "jurusan" = 'SIJA';

ALTER TABLE "pengguna"
ALTER COLUMN "jabatan" SET NOT NULL,
ALTER COLUMN "kelas" SET NOT NULL,
ALTER COLUMN "jurusan" SET NOT NULL,
DROP COLUMN "kelas_atau_jabatan";
