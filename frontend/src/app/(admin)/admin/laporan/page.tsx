"use client";

import * as React from "react";
import { BarChart3 } from "lucide-react";

export default function LaporanPage() {
  const [kpi, setKpi] = React.useState<{
    total_judul: number;
    total_eksemplar: number;
    eksemplar_tersedia: number;
    pinjaman_aktif: number;
    pinjaman_terlambat: number;
    denda_belum_lunas_nominal: number;
  } | null>(null);

  React.useEffect(() => {
    fetch("/api/v1/admin/dashboard", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.kpi) setKpi(data.kpi);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <BarChart3 className="h-7 w-7 text-primary" />
          <span>Laporan &amp; Statistik</span>
        </h1>
      </div>

      {!kpi ? (
        <div className="py-12 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-border bg-card p-5 space-y-1">
            <span className="text-xs text-muted-foreground font-semibold">Total Koleksi</span>
            <div className="text-2xl font-bold text-heading">{kpi.total_judul} Judul</div>
            <div className="text-xs text-muted-foreground">
              {kpi.eksemplar_tersedia} / {kpi.total_eksemplar} eksemplar tersedia
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 space-y-1">
            <span className="text-xs text-muted-foreground font-semibold">Sirkulasi Berjalan</span>
            <div className="text-2xl font-bold text-heading">{kpi.pinjaman_aktif} Pinjaman</div>
            <div className="text-xs text-muted-foreground">
              {kpi.pinjaman_terlambat} terlambat
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 space-y-1">
            <span className="text-xs text-muted-foreground font-semibold">Denda Aktif</span>
            <div className="text-2xl font-bold text-destructive">
              Rp {kpi.denda_belum_lunas_nominal.toLocaleString("id-ID")}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
