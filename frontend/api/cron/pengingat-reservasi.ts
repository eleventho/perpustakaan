import { handleSchedule } from "@vercel/schedules";
import { metric } from "@vercel/functions";

export const POST = handleSchedule(async (metadata) => {
  const mulai = performance.now();
  let hasil: "berhasil" | "gagal" = "gagal";

  try {
    const deploymentUrl = process.env.VERCEL_URL;
    const cronSecret = process.env.CRON_SECRET;
    if (!deploymentUrl || !cronSecret) {
      throw new Error("VERCEL_URL dan CRON_SECRET wajib tersedia untuk cron.");
    }

    const response = await fetch(
      `https://${deploymentUrl}/api/v1/cron/pengingat-reservasi`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${cronSecret}` },
      }
    );
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(
        `Cron pengingat reservasi gagal (status=${response.status}): ${detail.slice(0, 300)}`
      );
    }

    hasil = "berhasil";
    console.info("Pengingat reservasi selesai", {
      schedule: metadata.name,
      execution_id: metadata.executionId,
    });
  } catch (error) {
    metric("reservasi.pengingat.runs", 1, { outcome: "error" });
    throw error;
  } finally {
    metric("reservasi.pengingat.duration_ms", performance.now() - mulai, {
      outcome: hasil,
    });
  }
});
