import { handleSchedule } from "@vercel/schedules";
import { NextRequest } from "next/server.js";
import { POST as prosesPinjamanDenda } from "../../src/app/api/v1/cron/harian/route.js";

export const POST = handleSchedule(async (metadata) => {
  const headers = new Headers();
  if (process.env.CRON_SECRET) {
    headers.set("authorization", `Bearer ${process.env.CRON_SECRET}`);
  }

  const response = await prosesPinjamanDenda(
    new NextRequest("http://bilik.internal/api/v1/cron/harian", {
      method: "POST",
      headers,
    })
  );

  if (!response.ok) {
    throw new Error(
      `Cron pinjaman/denda gagal (schedule=${metadata.name}, status=${response.status})`
    );
  }
});
