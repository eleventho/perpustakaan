import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { after } from "next/server";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const prismaDasar =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

function jadwalkanNotifikasiPerangkat(notifikasi_ids: string[]) {
  if (notifikasi_ids.length === 0) return;

  try {
    after(async () => {
      const { kirimNotifikasiPerangkat } = await import(
        "./notifikasi-perangkat"
      );
      await Promise.all(
        notifikasi_ids.map((id) =>
          kirimNotifikasiPerangkat(prismaDasar, id)
        )
      );
    });
  } catch (error) {
    console.error("Gagal menjadwalkan pengiriman notifikasi perangkat.", error);
  }
}

const prismaDenganNotifikasiPerangkat = prismaDasar.$extends({
  query: {
    notifikasi: {
      async create({ args, query }) {
        const id = args.data.id ?? randomUUID();
        const notifikasi = await query({
          ...args,
          data: { ...args.data, id },
        });
        jadwalkanNotifikasiPerangkat([id]);
        return notifikasi;
      },
      async createMany({ args, query }) {
        const data = Array.isArray(args.data)
          ? args.data.map((item) => ({
              ...item,
              id: item.id ?? randomUUID(),
            }))
          : { ...args.data, id: args.data.id ?? randomUUID() };
        const ids = Array.isArray(data)
          ? data.map((item) => item.id)
          : [data.id];
        const hasil = await query({ ...args, data });
        jadwalkanNotifikasiPerangkat(ids);
        return hasil;
      },
    },
  },
});

// Keep the generated transaction-client types stable while using the query extension at runtime.
export const prisma: PrismaClient =
  prismaDenganNotifikasiPerangkat as PrismaClient;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prismaDasar;
}
