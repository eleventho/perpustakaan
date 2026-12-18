"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BulkActionToolbar } from "@/components/admin/bulk-action-toolbar";
import { BookMarked, MoreHorizontal, Search } from "lucide-react";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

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

function DaftarPeminjamanContent() {
  const [pinjaman, setPinjaman] = React.useState<PeminjamanRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalPinjaman, setTotalPinjaman] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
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
      setTotalPinjaman(Number(data.pagination?.total) || 0);
      setTotalPages(halamanTotal);
      if (page > halamanTotal) setPage(halamanTotal);
    } catch (error) {
      if (controller.signal.aborted) return;
      setPinjaman([]);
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

  const allSelected = pinjaman.length > 0 && pinjaman.every((item) => selectedIds.has(item.id));
  const toggleSelected = (id: string) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelectedIds((current) => {
    const next = new Set(current);
    if (allSelected) pinjaman.forEach((item) => next.delete(item.id));
    else pinjaman.forEach((item) => next.add(item.id));
    return next;
  });
  const exportSelected = () => {
    const rows = pinjaman.filter((item) => selectedIds.has(item.id));
    const csv = [["peminjam", "nomor_induk", "buku", "barcode", "status"].join(","), ...rows.map((item) =>
      [item.nama_peminjam, item.nomor_induk, item.judul_buku, item.kode_barcode, item.status]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")
    )].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "peminjaman-terpilih.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <BookMarked className="h-7 w-7 text-primary" />
          <span>Daftar Peminjaman</span>
        </h1>
      </div>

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

        <BulkActionToolbar count={selectedIds.size} noun="peminjaman" onExport={exportSelected} onClear={() => setSelectedIds(new Set())} />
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
                <th className="w-10 py-3 px-4"><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Pilih semua peminjaman yang ditampilkan" className="h-4 w-4" /></th>
                <th className="py-3 px-4">Peminjam</th>
                <th className="py-3 px-4">Buku &amp; Barcode</th>
                <th className="py-3 px-4">Tgl Pinjam</th>
                <th className="py-3 px-4">Jatuh Tempo</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : pinjaman.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    {search.trim() || statusFilter !== "semua"
                      ? "Tidak ada peminjaman yang sesuai dengan pencarian ini."
                      : "Belum ada data peminjaman."}
                  </td>
                </tr>
              ) : (
                pinjaman.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4"><input type="checkbox" checked={selectedIds.has(p.id)} onChange={() => toggleSelected(p.id)} aria-label={`Pilih peminjaman ${p.nama_peminjam}`} className="h-4 w-4" /></td>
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
                    <td className="py-3 px-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Aksi peminjaman ${p.nama_peminjam}`} className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => toggleSelected(p.id)}>Pilih peminjaman</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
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
