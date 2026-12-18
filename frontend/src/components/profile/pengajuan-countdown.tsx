"use client";

import * as React from "react";
import { formatHitungMundur } from "@/lib/pengajuan-countdown";

interface PengajuanCountdownProps {
  reservasiId: string;
  waktuTenggat: string;
  onKedaluwarsa?: (reservasiId: string) => Promise<number | null> | number | null;
}

export function PengajuanCountdown({
  reservasiId,
  waktuTenggat,
  onKedaluwarsa,
}: PengajuanCountdownProps) {
  const [sisaWaktu, setSisaWaktu] = React.useState("00:00:00");

  React.useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let dibatalkan = false;
    let sedangMemproses = false;

    const prosesKedaluwarsa = async () => {
      if (!onKedaluwarsa || sedangMemproses) return;
      sedangMemproses = true;
      let ulangDalam: number | null = null;
      try {
        ulangDalam = await onKedaluwarsa(reservasiId);
      } catch (error) {
        console.error("Pemrosesan pengajuan kedaluwarsa gagal:", error);
      } finally {
        sedangMemproses = false;
      }

      if (ulangDalam !== null && !dibatalkan) {
        retryTimer = setTimeout(() => {
          void prosesKedaluwarsa();
        }, ulangDalam);
      }
    };

    const perbaruiHitungMundur = () => {
      const nilai = formatHitungMundur(waktuTenggat);
      setSisaWaktu(nilai);
      if (nilai === "00:00:00" && timer) {
        clearInterval(timer);
        timer = null;
      }
      if (nilai === "00:00:00") void prosesKedaluwarsa();
      return nilai;
    };

    if (perbaruiHitungMundur() !== "00:00:00") {
      timer = setInterval(perbaruiHitungMundur, 1000);
    }

    return () => {
      dibatalkan = true;
      if (timer) clearInterval(timer);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [reservasiId, waktuTenggat, onKedaluwarsa]);

  return (
    <p className="text-xs text-muted-foreground">
      Batas Pengambilan:{" "}
      <time dateTime={waktuTenggat} className="font-mono font-semibold tabular-nums text-destructive">
        {sisaWaktu}
      </time>
    </p>
  );
}
