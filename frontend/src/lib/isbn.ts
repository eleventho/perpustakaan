import { z } from "zod";
import type { Prisma } from "@prisma/client";

export function normalizeIsbn(value: string): string | null {
  const isbn = value.replace(/[\s-]/g, "").toUpperCase();

  if (/^97[89]\d{10}$/.test(isbn)) {
    const sum = [...isbn.slice(0, 12)].reduce(
      (total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3),
      0
    );
    const checkDigit = (10 - (sum % 10)) % 10;
    return checkDigit === Number(isbn[12]) ? isbn : null;
  }

  if (/^\d{9}[\dX]$/.test(isbn)) {
    const sum = [...isbn].reduce(
      (total, character, index) =>
        total + (character === "X" ? 10 : Number(character)) * (10 - index),
      0
    );
    return sum % 11 === 0 ? isbn : null;
  }

  return null;
}

const isbnStringSchema = z.string().transform((value, context) => {
  const normalized = normalizeIsbn(value);
  if (!normalized) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "ISBN harus berupa ISBN-10 atau ISBN-13 dengan check digit yang valid.",
    });
    return z.NEVER;
  }
  return normalized;
});

export const isbnInputSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim() || null : value),
  z.union([isbnStringSchema, z.null()])
);

export const createIsbnInputSchema = z.preprocess(
  (value) => (value === undefined ? null : value),
  isbnInputSchema
);

type IsbnLookupClient = Pick<Prisma.TransactionClient, "$queryRaw">;

export async function isbnSudahDipakai(
  client: IsbnLookupClient,
  isbn: string,
  excludeBookId?: string
): Promise<boolean> {
  const rows = excludeBookId
    ? await client.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "buku"
        WHERE "isbn" IS NOT NULL
          AND regexp_replace(upper("isbn"), '[^0-9X]', '', 'g') = ${isbn}
          AND "id" <> ${excludeBookId}
        LIMIT 1
      `
    : await client.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "buku"
        WHERE "isbn" IS NOT NULL
          AND regexp_replace(upper("isbn"), '[^0-9X]', '', 'g') = ${isbn}
        LIMIT 1
      `;

  return rows.length > 0;
}
