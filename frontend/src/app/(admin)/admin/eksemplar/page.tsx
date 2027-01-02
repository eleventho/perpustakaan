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
import { PaginationControls } from "@/components/admin/pagination-controls";
import { Boxes, MoreHorizontal, Search } from "lucide-react";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

interface EksemplarRow {
  id: string;
  kode_barcode: string;
  lokasi_rak: string;
  status: string;
  judul_buku: string;
  nomor_panggil: string;
}

interface RackOption {
  kode: string;
  zona: string | null;
  rentang_ddc: string | null;
  aktif: boolean;
}

export default function EksemplarPage() {
  const [items, setItems] = React.useState<EksemplarRow[]>([]);
  const [rackOptions, setRackOptions] = React.useState<RackOption[]>([]);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalItems, setTotalItems] = React.useState(0);
  const [summary, setSummary] = React.useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [isBulkUpdating, setIsBulkUpdating] = React.useState(false);

  const loadEksemplar = React.useCallback(async (
    requestedPage: number,
    requestedSearch: string,
    requestedStatus: string
  ) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        limit: "50",
        status: requestedStatus,
      });
      if (requestedSearch.trim()) params.set("q", requestedSearch.trim());
      const res = await fetch(`/api/v1/admin/eksemplar?${params}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Respons daftar eksemplar gagal dimuat.");
      const data = await res.json();
      setItems(Array.isArray(data.data) ? data.data : []);
      setRackOptions(Array.isArray(data.lokasi_rak) ? data.lokasi_rak : []);
      setTotalPages(Math.max(Number(data.pagination?.total_pages) || 1, 1));
      setTotalItems(Number(data.pagination?.total) || 0);
      setSummary(data.ringkasan || {});
    } catch (error) {
      console.error("Gagal memuat daftar eksemplar:", error);
      setLoadError("Daftar eksemplar tidak dapat dimuat. Coba muat ulang.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadEksemplar(page, search, statusFilter);
    }, search.trim() ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadEksemplar, page, search, statusFilter]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSelectedIds(new Set()), 0);
    return () => window.clearTimeout(timer);
  }, [page, search, statusFilter]);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["eksemplar", "pinjaman", "reservasi"],
    onSync: () => {
      void loadEksemplar(page, search, statusFilter);
    },
  });

  const handleStatusChange = async (id: string, nextStatus: "tersedia" | "rusak" | "hilang") => {
    if (updatingId !== null) return;
    setUpdatingId(id);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/admin/eksemplar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", message: data?.detail || "Gagal mengubah kondisi eksemplar." });
        return;
      }
      await loadEksemplar(page, search, statusFilter);
      setFeedback({ type: "success", message: "Kondisi fisik eksemplar berhasil diperbarui." });
    } catch {
      setFeedback({ type: "error", message: "Terjadi kesalahan jaringan saat memperbarui kondisi." });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleLocationChange = async (item: EksemplarRow, nextLocation: string) => {
    if (updatingId !== null || nextLocation === item.lokasi_rak) return;
    setUpdatingId(item.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/admin/eksemplar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, lokasi_rak: nextLocation }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", message: data?.detail || "Gagal mengubah lokasi rak." });
        return;
      }
      await loadEksemplar(page, search, statusFilter);
      setFeedback({ type: "success", message: `Lokasi ${item.kode_barcode} berhasil diperbarui.` });
    } catch {
      setFeedback({ type: "error", message: "Terjadi kesalahan jaringan saat memperbarui lokasi rak." });
    } finally {
      setUpdatingId(null);
    }
  };

  const filtered = items;

  const totalAvailable = summary.tersedia ?? 0;
  const totalLoaned = summary.dipinjam ?? 0;
  const totalPhysical = Object.values(summary).reduce((total, count) => total + count, 0);
  const selectableFilteredIds = filtered
    .filter((item) => ["tersedia", "rusak", "hilang"].includes(item.status))
    .map((item) => item.id);
  const allFilteredSelected =
    selectableFilteredIds.length > 0 &&
    selectableFilteredIds.every((id) => selectedIds.has(id));

  const toggleSelected = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allFilteredSelected) selectableFilteredIds.forEach((id) => next.delete(id));
      else selectableFilteredIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const handleBulkStatus = async (status: "tersedia" | "rusak" | "hilang") => {
    if (isBulkUpdating || selectedIds.size === 0) return;
    const selectedCount = selectedIds.size;
    setIsBulkUpdating(true);
    setFeedback(null);
    let failed = 0;
    try {
      for (const id of selectedIds) {
        try {
          const res = await fetch("/api/v1/admin/eksemplar", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, status }),
          });
          if (!res.ok) failed += 1;
        } catch (error) {
          console.error(`Gagal memperbarui status eksemplar ${id}:`, error);
          failed += 1;
        }
      }
      await loadEksemplar(page, search, statusFilter);
      setSelectedIds(new Set());
      setFeedback({
        type: failed ? "error" : "success",
        message: failed
          ? `${failed} dari ${selectedCount} eksemplar gagal diperbarui.`
          : `Kondisi ${selectedCount} eksemplar berhasil diperbarui.`,
      });
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const exportSelected = () => {
    const rows = items.filter((item) => selectedIds.has(item.id));
    const csv = [
      ["QR Code", "judul", "lokasi", "status"].join(","),
      ...rows.map((item) =>
        [item.kode_barcode, item.judul_buku, item.lokasi_rak, item.status]
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(",")
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "eksemplar-terpilih.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <Boxes className="h-7 w-7 text-primary" />
          <span>Eksemplar Fisik</span>
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Eksemplar
          </span>
          <div className="text-2xl font-extrabold text-heading">{totalPhysical}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tersedia
          </span>
          <div className="text-2xl font-extrabold text-emerald-600">{totalAvailable}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Sedang Dipinjam
          </span>
          <div className="text-2xl font-extrabold text-primary">{totalLoaned}</div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={
              feedback.type === "success"
                ? "rounded-lg border border-success-fg/30 bg-success-bg px-3 py-2 text-xs text-success-fg"
                : "rounded-lg border border-destructive/30 bg-danger-bg px-3 py-2 text-xs text-danger-fg"
            }
          >
            {feedback.message}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem] sm:items-end">
          <label htmlFor="admin-copy-search" className="space-y-1.5 text-xs font-medium text-foreground">
            <span>Cari eksemplar</span>
            <span className="relative block">
              <Search aria-hidden="true" className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                id="admin-copy-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="QR Code, judul buku, atau rak"
                className="min-h-11 w-full rounded-lg border border-border bg-background py-2 pl-9 pr-4 text-xs"
              />
            </span>
          </label>
          <label htmlFor="admin-copy-status" className="space-y-1.5 text-xs font-medium text-foreground">
            <span>Status</span>
            <select
              id="admin-copy-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-xs"
            >
              <option value="semua">Semua status</option>
              <option value="tersedia">Tersedia</option>
              <option value="direservasi">Direservasi</option>
              <option value="dipinjam">Dipinjam</option>
              <option value="rusak">Rusak</option>
              <option value="hilang">Hilang</option>
            </select>
          </label>
        </div>

        <BulkActionToolbar
          count={selectedIds.size}
          noun="eksemplar"
          onExport={exportSelected}
          onClear={() => setSelectedIds(new Set())}
        >
          <Button type="button" size="sm" variant="outline" disabled={isBulkUpdating} onClick={() => handleBulkStatus("tersedia")} className="min-h-11">
            Jadikan Tersedia
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={isBulkUpdating} onClick={() => handleBulkStatus("rusak")} className="min-h-11">
            Tandai Rusak
          </Button>
        </BulkActionToolbar>
        <div
          role="region"
          aria-label="Daftar eksemplar fisik"
          tabIndex={0}
          className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <table className="w-full text-left text-xs border-collapse">
            <caption className="sr-only">Daftar eksemplar fisik</caption>
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th scope="col" className="w-12 py-3 px-2">
                  <label className="flex min-h-11 min-w-11 items-center justify-center">
                    <input type="checkbox" checked={allFilteredSelected} onChange={toggleAll} aria-label="Pilih semua eksemplar yang ditampilkan" className="h-4 w-4" />
                  </label>
                </th>
                <th scope="col" className="py-3 px-4">QR Code</th>
                <th scope="col" className="py-3 px-4">Judul Buku</th>
                <th scope="col" className="py-3 px-4">Lokasi Rak</th>
                <th scope="col" className="py-3 px-4">Status</th>
                <th scope="col" className="py-3 px-4 text-right">Ubah Kondisi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-destructive">
                    {loadError}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Tidak ada eksemplar yang cocok.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const canEditCondition =
                    item.status === "tersedia" ||
                    item.status === "rusak" ||
                    item.status === "hilang";
                  return (
                    <tr key={item.id} className="hover:bg-muted/40">
                      <td className="py-3 px-2">
                        {canEditCondition ? (
                          <label className="flex min-h-11 min-w-11 items-center justify-center">
                            <input type="checkbox" checked={selectedIds.has(item.id)} onChange={() => toggleSelected(item.id)} aria-label={`Pilih eksemplar ${item.kode_barcode}`} className="h-4 w-4" />
                          </label>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        {item.kode_barcode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-heading">{item.judul_buku}</td>
                      <td className="py-3 px-4">
                        {item.status === "tersedia" || item.status === "rusak" ? (
                          <select
                            aria-label={`Ubah lokasi rak ${item.kode_barcode}`}
                            aria-busy={updatingId === item.id}
                            value={item.lokasi_rak}
                            disabled={updatingId !== null || rackOptions.length === 0}
                            onChange={(event) => void handleLocationChange(item, event.target.value)}
                            className="min-h-11 max-w-56 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground disabled:opacity-50"
                          >
                            {rackOptions
                              .filter((rack) => rack.aktif || rack.kode === item.lokasi_rak)
                              .map((rack) => (
                                <option key={rack.kode} value={rack.kode}>
                                  {rack.kode}
                                  {rack.zona ? ` · ${rack.zona}` : ""}
                                  {rack.rentang_ddc ? ` · DDC ${rack.rentang_ddc}` : ""}
                                  {!rack.aktif ? " · nonaktif" : ""}
                                </option>
                              ))}
                          </select>
                        ) : (
                          <span className="text-muted-foreground">{item.lokasi_rak}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="capitalize text-[11px]">
                          {item.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canEditCondition ? (
                          <div className="flex items-center justify-end gap-2">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="ghost" size="icon" aria-label={`Aksi eksemplar ${item.kode_barcode}`} className="h-11 w-11">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => handleStatusChange(item.id, "tersedia")}>Jadikan tersedia</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => handleStatusChange(item.id, "rusak")}>Tandai rusak</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => handleStatusChange(item.id, "hilang")}>Tandai hilang</DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                            <select
                              aria-label={`Ubah kondisi ${item.kode_barcode}`}
                              aria-busy={updatingId === item.id}
                              value={item.status}
                              disabled={updatingId !== null}
                              onChange={(e) =>
                                handleStatusChange(
                                  item.id,
                                  e.target.value as "tersedia" | "rusak" | "hilang"
                                )
                              }
                              className="min-h-11 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground disabled:opacity-50"
                            >
                              <option value="tersedia">Normal / Tersedia</option>
                              <option value="rusak">Rusak</option>
                              <option value="hilang">Hilang</option>
                            </select>
                            {updatingId === item.id && (
                              <span role="status" className="text-[11px] text-muted-foreground">
                                Menyimpan...
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            Dalam sirkulasi
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationControls
          page={page}
          totalPages={totalPages}
          total={totalItems}
          limit={50}
          itemCount={items.length}
          label="Halaman daftar eksemplar"
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
