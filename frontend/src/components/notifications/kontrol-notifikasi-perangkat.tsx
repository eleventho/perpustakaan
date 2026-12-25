"use client";

import { Bell, BellOff, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNotifikasiPerangkat } from "@/lib/notifikasi-perangkat-context";

export function KontrolNotifikasiPerangkat() {
  const {
    status,
    pesan,
    sedangMemproses,
    bukaDialog,
    matikan,
  } = useNotifikasiPerangkat();
  const aktif = status === "aktif";

  return (
    <section
      aria-labelledby="notifikasi-perangkat-title"
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          {aktif ? (
            <BellRing aria-hidden="true" className="h-4 w-4" />
          ) : (
            <Bell aria-hidden="true" className="h-4 w-4" />
          )}
        </span>
        <div className="min-w-0 space-y-0.5">
          <h2
            id="notifikasi-perangkat-title"
            className="text-sm font-semibold text-heading"
          >
            Notifikasi perangkat
          </h2>
          <p aria-live="polite" className="text-xs leading-relaxed text-muted-foreground">
            {pesan}
          </p>
        </div>
      </div>
      <Button
        type="button"
        size="sm"
        variant={aktif ? "outline" : "secondary"}
        disabled={sedangMemproses || status === "memeriksa" || status === "belum_masuk"}
        loading={sedangMemproses}
        loadingText={aktif ? "Mematikan..." : "Mengaktifkan..."}
        onClick={() => {
          if (aktif) void matikan();
          else bukaDialog();
        }}
        className="min-h-11 shrink-0 gap-2"
      >
        {aktif ? (
          <BellOff aria-hidden="true" className="h-4 w-4" />
        ) : (
          <BellRing aria-hidden="true" className="h-4 w-4" />
        )}
        {aktif ? "Matikan di perangkat ini" : "Atur notifikasi"}
      </Button>
    </section>
  );
}
