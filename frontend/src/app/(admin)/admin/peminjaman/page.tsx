"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookMarked, Check, X, Search } from "lucide-react";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import { cn } from "@/lib/utils";

interface PeminjamanRow {
  id: string;
  status: string;
  nama_peminjam: string;
  nomor_induk: string;
  kelas_atau_jabatan: string;
  judul_buku: string;
  kode_barcode: string;
  tanggal_pinjam: string;
  tanggal_jatuh_tempo: string;
  tanggal_kembali: string | null;
  denda_total: number;
}

interface AjuanPerpanjanganRow {
  id: string;
  pinjaman_id: string;
  nama_peminjam: string;
  nomor_induk: string;
  judul_buku: string;
  kode_barcode: string;
  durasi_hari_diminta: number;
  alasan: string;
  status: string;
}

function DaftarPeminjamanContent() {
  const searchParams = useSearchParams();
  const ajuanParam = searchParams.get("ajuan");
  const [pinjaman, setPinjaman] = React.useState<PeminjamanRow[]>([]);
  const [ajuan, setAjuan] = React.useState<AjuanPerpanjanganRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [isLoading, setIsLoading] = React.useState(true);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/admin/peminjaman", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setPinjaman(data.pinjaman || []);
        setAjuan(data.ajuan_perpanjangan || []);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/admin/peminjaman", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setPinjaman(data.pinjaman || []);
          setAjuan(data.ajuan_perpanjangan || []);
        }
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
    topics: ["pinjaman", "perpanjangan"],
    onSync: () => {
      loadData();
    },
  });

  const handleProsesAjuan = async (id: string, keputusan: "disetujui" | "ditolak") => {
    setFeedback(null);
    const prevAjuan = ajuan;
    // Optimistic UI: langsung keluarkan dari daftar menunggu
    setAjuan((curr) => curr.map((item) => (item.id === id ? { ...item, status: keputusan } : item)));

    const res = await fetch(`/api/v1/admin/perpanjangan/${id}/proses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keputusan }),
    });
    if (res.ok) {
      setFeedback({
        type: "success",
        message:
          keputusan === "disetujui"
            ? "Ajuan perpanjangan disetujui dan jatuh tempo diperbarui."
            : "Ajuan perpanjangan ditolak.",
      });
      await loadData();
    } else {
      setAjuan(prevAjuan);
      const err = await res.json().catch(() => ({}));
      setFeedback({ type: "error", message: err?.detail || "Gagal memproses ajuan perpanjangan." });
    }
  };

  const pendingAjuan = ajuan.filter((a) => a.status === "menunggu");

  const filtered = pinjaman.filter((p) => {
    if (statusFilter !== "semua" && p.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.nama_peminjam.toLowerCase().includes(q) ||
      p.nomor_induk.toLowerCase().includes(q) ||
      p.judul_buku.toLowerCase().includes(q) ||
      p.kode_barcode.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <BookMarked className="h-7 w-7 text-primary" />
          <span>Daftar Peminjaman</span>
        </h1>
      </div>

      {feedback && (
        <div
          className={cn(
            "rounded-xl border px-4 py-3 text-xs font-medium",
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          {feedback.message}
        </div>
      )}

      {pendingAjuan.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
          <h2 className="text-sm font-bold text-heading">
            Ajuan Perpanjangan Menunggu ({pendingAjuan.length})
          </h2>
          <div className="space-y-2">
            {pendingAjuan.map((a) => (
              <div
                key={a.id}
                className={cn(
                  "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border bg-card p-3 text-xs transition-all",
                  ajuanParam === a.id ? "border-primary ring-2 ring-primary/30 bg-primary-soft/20" : "border-border"
                )}
              >
                <div>
                  <div className="font-bold text-heading">
                    {a.nama_peminjam} ({a.nomor_induk}) · {a.judul_buku} ({a.kode_barcode})
                  </div>
                  <div className="text-muted-foreground mt-0.5">
                    Diminta: +{a.durasi_hari_diminta} hari · Alasan: {a.alasan}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    onClick={() => handleProsesAjuan(a.id, "disetujui")}
                    className="h-8 text-xs gap-1"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Setujui</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleProsesAjuan(a.id, "ditolak")}
                    className="h-8 text-xs text-destructive gap-1"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Tolak</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari peminjam, buku, atau barcode..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="terlambat">Terlambat</option>
            <option value="selesai">Selesai</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Peminjam</th>
                <th className="py-3 px-4">Buku &amp; Barcode</th>
                <th className="py-3 px-4">Tgl Pinjam</th>
                <th className="py-3 px-4">Jatuh Tempo</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted-foreground">
                    Tidak ada data peminjaman.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4">
                      <div className="font-bold text-heading">{p.nama_peminjam}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {p.nomor_induk} · {p.kelas_atau_jabatan}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-foreground">{p.judul_buku}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">{p.kode_barcode}</div>
                    </td>
                    <td className="py-3 px-4">
                      {new Date(p.tanggal_pinjam).toLocaleDateString("id-ID")}
                    </td>
                    <td className="py-3 px-4">
                      {new Date(p.tanggal_jatuh_tempo).toLocaleDateString("id-ID")}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={
                          p.status === "terlambat"
                            ? "destructive"
                            : p.status === "selesai"
                              ? "secondary"
                              : "outline"
                        }
                        className="capitalize text-[11px]"
                      >
                        {p.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function DaftarPeminjamanPage() {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 rounded-lg bg-muted animate-pulse" />
          <div className="h-64 rounded-xl bg-muted animate-pulse" />
        </div>
      }
    >
      <DaftarPeminjamanContent />
    </React.Suspense>
  );
}
