import { metric } from "@vercel/functions";
import type { PrismaClient } from "@prisma/client";
import {
  sendNotification as kirimNotifikasiPush,
  setVapidDetails as aturKonfigurasiVapid,
} from "web-push";

type KlienNotifikasiPerangkat = Pick<
  PrismaClient,
  "notifikasi" | "notifikasiPerangkat"
>;

interface KonfigurasiVapid {
  kunci_publik: string;
  kunci_privat: string;
  subjek: string;
}

function ambilKonfigurasiVapid(): KonfigurasiVapid | null {
  const kunci_publik = process.env.VAPID_PUBLIC_KEY?.trim();
  const kunci_privat = process.env.VAPID_PRIVATE_KEY?.trim();
  const subjek = process.env.VAPID_SUBJECT?.trim();

  if (!kunci_publik || !kunci_privat || !subjek) return null;
  if (!subjek.startsWith("mailto:") && !subjek.startsWith("https://")) {
    return null;
  }

  return { kunci_publik, kunci_privat, subjek };
}

export function kunciPublikVapid(): string | null {
  return ambilKonfigurasiVapid()?.kunci_publik ?? null;
}

export function vapidSiap(): boolean {
  return ambilKonfigurasiVapid() !== null;
}

export function alamatEndpointPushValid(alamat: string): boolean {
  try {
    const url = new URL(alamat);
    if (
      url.protocol !== "https:" ||
      url.port !== "" ||
      url.username !== "" ||
      url.password !== ""
    ) {
      return false;
    }

    if (
      url.hostname === "fcm.googleapis.com" &&
      url.pathname.startsWith("/fcm/send/")
    ) {
      return true;
    }

    if (
      (url.hostname === "updates.push.services.mozilla.com" ||
        url.hostname === "push.services.mozilla.com") &&
      url.pathname.startsWith("/wpush/v2/")
    ) {
      return true;
    }

    return (
      url.hostname === "web.push.apple.com" ||
      url.hostname.endsWith(".push.apple.com")
    );
  } catch {
    return false;
  }
}

function ambilKodeStatus(error: unknown): number | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number"
  ) {
    return error.statusCode;
  }
  return null;
}

function jeda(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buatMuatanNotifikasiPerangkat(notifikasi: {
  id: string;
  judul: string;
  pesan: string;
  tautan: string | null;
}): string {
  const judul = notifikasi.judul.trim().slice(0, 80);
  const pesan = notifikasi.pesan.trim().slice(0, 180);

  return JSON.stringify({
    id: notifikasi.id,
    judul: judul || "Pembaruan BILIK",
    pesan: pesan || "Ada pembaruan baru di perpustakaan.",
    tautan:
      notifikasi.tautan?.startsWith("/") && !notifikasi.tautan.startsWith("//")
        ? notifikasi.tautan
        : "/notifikasi",
  });
}

export async function kirimNotifikasiPerangkat(
  klien: KlienNotifikasiPerangkat,
  notifikasi_id: string
): Promise<void> {
  const mulai = performance.now();
  let hasil:
    | "berhasil"
    | "sebagian_gagal"
    | "gagal"
    | "belum_dikonfigurasi"
    | "tidak_ditemukan"
    | "tanpa_perangkat" = "gagal";
  let jumlahTerkirim = 0;

  try {
    const konfigurasi = ambilKonfigurasiVapid();
    if (!konfigurasi) {
      hasil = "belum_dikonfigurasi";
      return;
    }

    const notifikasi = await klien.notifikasi.findUnique({
      where: { id: notifikasi_id },
      select: {
        id: true,
        pengguna_id: true,
        judul: true,
        pesan: true,
        tautan: true,
      },
    });
    if (!notifikasi) {
      hasil = "tidak_ditemukan";
      return;
    }

    const perangkat = await klien.notifikasiPerangkat.findMany({
      where: { pengguna_id: notifikasi.pengguna_id },
      select: {
        id: true,
        alamat_endpoint: true,
        kunci_p256dh: true,
        kunci_auth: true,
      },
    });
    if (perangkat.length === 0) {
      hasil = "tanpa_perangkat";
      return;
    }

    aturKonfigurasiVapid(
      konfigurasi.subjek,
      konfigurasi.kunci_publik,
      konfigurasi.kunci_privat
    );

    const muatan_notifikasi = buatMuatanNotifikasiPerangkat(notifikasi);

    const hasilPengiriman = await Promise.all(
      perangkat.map(async (item) => {
        const langganan = {
          endpoint: item.alamat_endpoint,
          keys: {
            p256dh: item.kunci_p256dh,
            auth: item.kunci_auth,
          },
        };

        for (let percobaan = 0; percobaan < 2; percobaan += 1) {
          try {
            await kirimNotifikasiPush(langganan, muatan_notifikasi, {
              TTL: 3600,
              urgency: "normal",
            });
            return "berhasil" as const;
          } catch (error) {
            const kodeStatus = ambilKodeStatus(error);
            if (kodeStatus === 404 || kodeStatus === 410) {
              await klien.notifikasiPerangkat.deleteMany({
                where: { id: item.id },
              });
              return "kedaluwarsa" as const;
            }

            if (
              percobaan === 0 &&
              (kodeStatus === 429 || (kodeStatus !== null && kodeStatus >= 500))
            ) {
              await jeda(250);
              continue;
            }

            console.error("Pengiriman notifikasi perangkat gagal.", {
              kode_status: kodeStatus,
            });
            return "gagal" as const;
          }
        }

        return "gagal" as const;
      })
    );

    jumlahTerkirim = hasilPengiriman.filter(
      (status) => status === "berhasil"
    ).length;
    hasil = hasilPengiriman.some((status) => status === "gagal")
      ? "sebagian_gagal"
      : "berhasil";
  } catch (error) {
    console.error("Pemrosesan notifikasi perangkat gagal.", {
      jenis_kesalahan:
        error instanceof Error ? error.name : "Kesalahan tidak dikenal",
    });
  } finally {
    metric("notifikasi.perangkat.dikirim", jumlahTerkirim, { hasil });
    metric(
      "notifikasi.perangkat.dikirim.durasi_ms",
      performance.now() - mulai,
      { hasil }
    );
  }
}
