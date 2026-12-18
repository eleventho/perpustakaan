import { handleSchedule } from "@vercel/schedules";

export const POST = handleSchedule(async (metadata) => {
  const deploymentUrl = process.env.VERCEL_URL;
  const cronSecret = process.env.CRON_SECRET;
  if (!deploymentUrl || !cronSecret) {
    throw new Error("VERCEL_URL dan CRON_SECRET wajib tersedia untuk cron.");
  }

  const response = await fetch(
    `https://${deploymentUrl}/api/v1/cron/harian`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${cronSecret}` },
    }
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(
      `Cron pinjaman/denda gagal (schedule=${metadata.name}, status=${response.status}): ${detail.slice(0, 300)}`
    );
  }
});
