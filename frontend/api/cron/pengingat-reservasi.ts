import { handleSchedule } from "@vercel/schedules";
import { metric } from "@vercel/functions";
import { prosesPengingatPengajuan } from "../../src/server/pengingat-pengajuan";

export const POST = handleSchedule(async (metadata) => {
  const mulai = performance.now();
  let hasil: "berhasil" | "gagal" = "gagal";

  try {
    const ringkasan = await prosesPengingatPengajuan();
    hasil = "berhasil";
    metric("reservasi.pengingat.notifications", ringkasan.pengingat_terkirim, {
      channel: "in_app",
    });
    metric("reservasi.pengingat.expired", ringkasan.reservasi_kedaluwarsa, {
      outcome: "success",
    });
    metric("reservasi.pengingat.runs", 1, { outcome: "success" });
    console.info("Pengingat reservasi selesai", {
      schedule: metadata.name,
      execution_id: metadata.executionId,
      ...ringkasan,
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
