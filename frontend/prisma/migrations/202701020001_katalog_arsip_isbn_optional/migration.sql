ALTER TABLE "buku"
  ALTER COLUMN "isbn" DROP NOT NULL,
  ADD COLUMN "archived_at" TIMESTAMP(3);

CREATE INDEX "buku_archived_at_idx" ON "buku"("archived_at");
