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
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalPinjaman, setTotalPinjaman] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(null);
  const [pendingAction, setPendingAction] = React.useState<{
    id: string;
    keputusan: "disetujui" | "ditolak";
  } | null>(null);
  const requestControllerRef = React.useRef<AbortController | null>(null);

  const loadData = React.useCallback(async () => {
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "25",
        q: search.trim(),
        status: statusFilter,
      });
      const res = await fetch(`/api/v1/admin/peminjaman?${params}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error("Peminjaman gagal dimuat.");
      }
      const data = await res.json();
      const halamanTotal = Math.max(Number(data.pagination?.total_pages) || 1, 1);
      setPinjaman(Array.isArray(data.pinjaman) ? data.pinjaman : []);
      setAjuan(Array.isArray(data.ajuan_perpanjangan) ? data.ajuan_perpanjangan : []);
      setTotalPinjaman(Number(data.pagination?.total) || 0);
      setTotalPages(halamanTotal);
      if (page > halamanTotal) setPage(halamanTotal);
    } catch (error) {
      if (controller.signal.aborted) return;
      setPinjaman([]);
      setAjuan([]);
      setTotalPinjaman(0);
      setLoadError(
        error instanceof Error ? error.message : "Peminjaman gagal dimuat."
      );
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, [page, search, statusFilter]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, search.trim() ? 300 : 0);

    return () => {
      window.clearTimeout(timer);
      requestControllerRef.current?.abort();
    };
  }, [loadData, search]);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["pinjaman", "perpanjangan"],
    onSync: () => {
      loadData();
    },
  });

  const handleProsesAjuan = async (id: string, keputusan: "disetujui" | "ditolak") => {
    if (pendingAction) return;
    setFeedback(null);
    setPendingAction({ id, keputusan });
    try {
      const res = await fetch(`/api/v1/admin/perpanjangan/${id}/proses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keputusan }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setFeedback({ type: "error", message: err?.detail || "Gagal memproses ajuan perpanjangan." });
        return;
      }

      setAjuan((curr) => curr.map((item) => (item.id === id ? { ...item, status: keputusan } : item)));
      setFeedback({
        type: "success",
        message:
          keputusan === "disetujui"
            ? "Ajuan perpanjangan disetujui dan jatuh tempo diperbarui."
            : "Ajuan perpanjangan ditolak.",
      });
      await loadData();
    } catch (error) {
      console.error("Pemrosesan ajuan perpanjangan gagal:", error);
      setFeedback({ type: "error", message: "Gagal terhubung ke server saat memproses ajuan perpanjangan." });
    } finally {
      setPendingAction(null);
    }
  };

  const pendingAjuan = ajuan.filter((a) => a.status === "menunggu");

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
              ? "border-success-fg/30 bg-success-bg text-success-fg"
              : "border-destructive/30 bg-danger-bg text-danger-fg"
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
                    disabled={pendingAction !== null}
                    loading={pendingAction?.id === a.id && pendingAction.keputusan === "disetujui"}
                    loadingText="Menyetujui..."
                    className="h-8 text-xs gap-1"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Setujui</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleProsesAjuan(a.id, "ditolak")}
                    disabled={pendingAction !== null}
                    loading={pendingAction?.id === a.id && pendingAction.keputusan === "ditolak"}
                    loadingText="Menolak..."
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
            <Search aria-hidden="true" className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              id="cari-peminjaman"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari peminjam, buku, atau barcode..."
              className="min-h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <label htmlFor="cari-peminjaman" className="sr-only">
              Cari peminjam, buku, atau barcode
            </label>
          </div>
          <div className="flex flex-col gap-1.5 sm:w-52">
            <label htmlFor="filter-status-peminjaman" className="text-xs font-medium text-foreground">
              Status peminjaman
            </label>
            <select
              id="filter-status-peminjaman"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="semua">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="terlambat">Terlambat</option>
              <option value="selesai">Selesai</option>
            </select>
          </div>
        </div>

        {loadError && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {loadError}
          </p>
        )}

        <div
          role="region"
          aria-label="Tabel daftar peminjaman"
          tabIndex={0}
          aria-busy={isLoading}
          className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full text-left text-xs border-collapse">
            <caption className="sr-only">Daftar peminjaman warga</caption>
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
              ) : pinjaman.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted-foreground">
                    {search.trim() || statusFilter !== "semua"
                      ? "Tidak ada peminjaman yang sesuai dengan pencarian ini."
                      : "Belum ada data peminjaman."}
                  </td>
                </tr>
              ) : (
                pinjaman.map((p) => (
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

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {totalPinjaman.toLocaleString("id-ID")} peminjaman
          </p>
          <nav aria-label="Halaman daftar peminjaman" className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isLoading || page <= 1}
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              className="min-h-11 min-w-11"
            >
              Sebelumnya
            </Button>
            <span className="min-w-28 text-center text-sm text-muted-foreground" aria-live="polite">
              Halaman {page} dari {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={isLoading || page >= totalPages}
              onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
              className="min-h-11 min-w-11"
            >
              Berikutnya
            </Button>
          </nav>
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
