import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Invariant denda satu per pinjaman", () => {
  it("mempunyai constraint unik pada Prisma dan SQL migrasi", () => {
    const schema = readFileSync(resolve(process.cwd(), "prisma/schema.prisma"), "utf8");
    const migration = readFileSync(
      resolve(
        process.cwd(),
        "prisma/migrations/202612170001_denda_satu_per_pinjaman/migration.sql"
      ),
      "utf8"
    );

    expect(schema).toMatch(/pinjaman_id\s+String\s+@unique/);
    expect(migration).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS "denda_pinjaman_id_key"/);
  });
});
