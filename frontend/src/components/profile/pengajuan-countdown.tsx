"use client";

import * as React from "react";
import { formatHitungMundur } from "@/lib/pengajuan-countdown";

interface PengajuanCountdownProps {
  waktuTenggat: string;
}

export function PengajuanCountdown({ waktuTenggat }: PengajuanCountdownProps) {
  const [sisaWaktu, setSisaWaktu] = React.useState("00:00:00");

  React.useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;

    const perbaruiHitungMundur = () => {
      const nilai = formatHitungMundur(waktuTenggat);
      setSisaWaktu(nilai);
      if (nilai === "00:00:00" && timer) {
        clearInterval(timer);
        timer = null;
      }
      return nilai;
    };

    if (perbaruiHitungMundur() !== "00:00:00") {
      timer = setInterval(perbaruiHitungMundur, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [waktuTenggat]);

  return (
    <p className="text-xs text-muted-foreground">
      Batas Pengambilan:{" "}
      <time dateTime={waktuTenggat} className="font-mono font-semibold tabular-nums text-destructive">
        {sisaWaktu}
      </time>
    </p>
  );
}
