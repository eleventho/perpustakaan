BEGIN;

ALTER TABLE "buku" ADD COLUMN "slug" TEXT;

DO $$
DECLARE
    baris_buku RECORD;
    slug_dasar TEXT;
    slug_baru TEXT;
    nomor INTEGER;
BEGIN
    FOR baris_buku IN
        SELECT "id", "judul"
        FROM "buku"
        ORDER BY "created_at", "id"
    LOOP
        slug_dasar := trim(
            both '-' from regexp_replace(
                lower(translate(
                    baris_buku."judul",
                    'àáâãäåèéêëìíîïòóôõöùúûüýÿçñ',
                    'aaaaaaeeeeiiiiooooouuuuyycn'
                )),
                '[^a-z0-9]+',
                '-',
                'g'
            )
        );
        IF slug_dasar IS NULL OR slug_dasar = '' THEN
            slug_dasar := 'buku';
        END IF;

        slug_baru := slug_dasar;
        nomor := 2;
        WHILE EXISTS (SELECT 1 FROM "buku" WHERE "slug" = slug_baru) LOOP
            slug_baru := slug_dasar || '-' || nomor::TEXT;
            nomor := nomor + 1;
        END LOOP;

        UPDATE "buku"
        SET "slug" = slug_baru
        WHERE "id" = baris_buku."id";
    END LOOP;
END $$;

ALTER TABLE "buku" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "buku_slug_key" ON "buku"("slug");

COMMIT;
