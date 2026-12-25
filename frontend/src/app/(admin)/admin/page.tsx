"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  ScanLine,
  Clock,
  AlertTriangle,
  ArrowRight,
  GitCommit,
  RefreshCw,
} from "lucide-react";

interface DashboardData {
  kpi: {
    total_judul: number;
    total_eksemplar: number;
    eksemplar_tersedia: number;
    pinjaman_aktif: number;
    pinjaman_terlambat: number;
    reservasi_aktif: number;
    denda_belum_lunas_count: number;
    denda_belum_lunas_nominal: number;
    total_warga: number;
  };
  recent_audits: Array<{
    id: string;
    kode_commit: string;
    aksi: string;
    pesan_commit: string;
    konteks_peran: string;
    pelaku: string;
    created_at: string;
  }>;
  buku_populer: Array<{
    id: string;
    judul: string;
    penulis: string;
    kategori_nama: string;
    total_dipinjam: number;
    tersedia: number;
  }>;
}

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  const loadDashboard = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/admin/dashboard", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/admin/dashboard", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) setData(json);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["reservasi", "pinjaman", "perpanjangan", "eksemplar", "denda"],
    onSync: () => {
      loadDashboard();
    },
  });

  const kpi = data?.kpi;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <LayoutDashboard className="h-7 w-7 text-primary" />
          <span>Dashboard Admin</span>
        </h1>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadDashboard}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </Button>
          <Button asChild size="sm" className="gap-1.5 text-xs font-semibold">
            <Link href="/admin/sirkulasi">
              <ScanLine className="h-3.5 w-3.5" />
              <span>Meja Sirkulasi</span>
            </Link>
          </Button>
        </div>
      </div>

      {isLoading || !kpi ? (
        <div className="py-16 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                <span>Koleksi Buku</span>
                <BookOpen className="h-4 w-4 text-primary" />
              </div>
              <div className="text-2xl font-extrabold text-heading">{kpi.total_judul} Judul</div>
              <p className="text-xs text-muted-foreground">
                {kpi.eksemplar_tersedia} / {kpi.total_eksemplar} eksemplar tersedia
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                <span>Peminjaman Aktif</span>
                <Clock className="h-4 w-4 text-primary" />
              </div>
              <div className="text-2xl font-extrabold text-heading">{kpi.pinjaman_aktif}</div>
              <p className="text-xs text-muted-foreground">
                {kpi.pinjaman_terlambat} terlambat · {kpi.reservasi_aktif} pengajuan aktif
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                <span>Denda Belum Lunas</span>
                <AlertTriangle className="h-4 w-4 text-destructive" />
              </div>
              <div className="text-2xl font-extrabold text-destructive">
                Rp {kpi.denda_belum_lunas_nominal.toLocaleString("id-ID")}
              </div>
              <p className="text-xs text-muted-foreground">
                {kpi.denda_belum_lunas_count} tagihan aktif
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                <span>Total Anggota</span>
                <Users className="h-4 w-4 text-primary" />
              </div>
              <div className="text-2xl font-extrabold text-heading">{kpi.total_warga}</div>
              <p className="text-xs text-muted-foreground">
                {user?.is_admin_master ? "Admin Master" : "Admin"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Aktivitas Audit Terbaru */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-heading flex items-center gap-2">
                  <GitCommit className="h-4 w-4 text-primary" />
                  <span>Aktivitas Sistem Terbaru</span>
                </h2>
                <Link
                  href="/admin/audit-log"
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  <span>Semua</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {data.recent_audits.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  Belum ada aktivitas tercatat.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {data.recent_audits.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {a.pesan_commit}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {a.pelaku} ·{" "}
                          {new Date(a.created_at).toLocaleString("id-ID", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <Badge variant="outline" className="font-mono text-[10px] shrink-0">
                        {a.kode_commit}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Koleksi Terpopuler */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-heading flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-primary" />
                  <span>Koleksi Buku</span>
                </h2>
                <Link
                  href="/admin/buku"
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  <span>Kelola</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              <div className="divide-y divide-border">
                {data.buku_populer.map((b) => (
                  <div key={b.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">{b.judul}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {b.penulis} · {b.kategori_nama}
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-[11px] shrink-0">
                      {b.tersedia} tersedia
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
