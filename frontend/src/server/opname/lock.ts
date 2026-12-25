import type { Prisma } from "@prisma/client";

const KUNCI_TRANSAKSI_OPNAME = 70421001;

const STATUS_SESI_BELUM_TUNTAS = [
  "draf",
  "berjalan",
  "berlangsung",
  "menunggu_konfirmasi",
] as const;

export async function kunciTransaksiOpname(
  tx: Prisma.TransactionClient
): Promise<void> {
  await tx.$queryRaw<{ locked: boolean }[]>`
    SELECT pg_advisory_xact_lock(${KUNCI_TRANSAKSI_OPNAME}) IS NULL AS locked
  `;
}

export async function cariSesiOpnameBelumTuntas(
  tx: Prisma.TransactionClient
) {
  return tx.opnameSesi.findFirst({
    where: { status: { in: [...STATUS_SESI_BELUM_TUNTAS] } },
    select: { id: true, kode_sesi: true, judul: true },
  });
}
