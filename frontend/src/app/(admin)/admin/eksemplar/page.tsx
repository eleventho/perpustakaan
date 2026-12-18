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

export default function EksemplarPage() {
  const [items, setItems] = React.useState<EksemplarRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [isLoading, setIsLoading] = React.useState(true);
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [isBulkUpdating, setIsBulkUpdating] = React.useState(false);

  const loadEksemplar = React.useCallback(async () => {
    const res = await fetch("/api/v1/admin/eksemplar", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data?.data) setItems(data.data);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/admin/eksemplar", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.data) setItems(data.data);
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
    topics: ["eksemplar", "pinjaman", "reservasi"],
    onSync: () => {
      loadEksemplar();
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
      await loadEksemplar();
      setFeedback({ type: "success", message: "Kondisi fisik eksemplar berhasil diperbarui." });
    } catch {
      setFeedback({ type: "error", message: "Terjadi kesalahan jaringan saat memperbarui kondisi." });
    } finally {
      setUpdatingId(null);
    }
  };

  const filtered = items.filter((c) => {
    if (statusFilter !== "semua" && c.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.kode_barcode.toLowerCase().includes(q) ||
      c.judul_buku.toLowerCase().includes(q) ||
      c.lokasi_rak.toLowerCase().includes(q)
    );
  });

  const totalAvailable = items.filter((c) => c.status === "tersedia").length;
  const totalLoaned = items.filter((c) => c.status === "dipinjam").length;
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
    setIsBulkUpdating(true);
    setFeedback(null);
    let failed = 0;
    for (const id of selectedIds) {
      const res = await fetch("/api/v1/admin/eksemplar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) failed += 1;
    }
    await loadEksemplar();
    setSelectedIds(new Set());
    setFeedback({
      type: failed ? "error" : "success",
      message: failed
        ? `${failed} eksemplar gagal diperbarui.`
        : `Kondisi ${selectedIds.size} eksemplar berhasil diperbarui.`,
    });
    setIsBulkUpdating(false);
  };

  const exportSelected = () => {
    const rows = items.filter((item) => selectedIds.has(item.id));
    const csv = [
      ["barcode", "judul", "lokasi", "status"].join(","),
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
      <div className="border-b border-border pb-5">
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
          <div className="text-2xl font-extrabold text-heading">{items.length}</div>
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
            className={
              feedback.type === "success"
                ? "rounded-lg border border-success-fg/30 bg-success-bg px-3 py-2 text-xs text-success-fg"
                : "rounded-lg border border-destructive/30 bg-danger-bg px-3 py-2 text-xs text-danger-fg"
            }
          >
            {feedback.message}
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari barcode, judul buku, atau rak..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
          >
            <option value="semua">Semua Status</option>
            <option value="tersedia">Tersedia</option>
            <option value="direservasi">Direservasi</option>
            <option value="dipinjam">Dipinjam</option>
            <option value="rusak">Rusak</option>
            <option value="hilang">Hilang</option>
          </select>
        </div>

        <BulkActionToolbar
          count={selectedIds.size}
          noun="eksemplar"
          onExport={exportSelected}
          onClear={() => setSelectedIds(new Set())}
        >
          <Button type="button" size="sm" variant="outline" disabled={isBulkUpdating} onClick={() => handleBulkStatus("tersedia")} className="h-8">
            Jadikan Tersedia
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={isBulkUpdating} onClick={() => handleBulkStatus("rusak")} className="h-8">
            Tandai Rusak
          </Button>
        </BulkActionToolbar>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="w-10 py-3 px-4">
                  <input type="checkbox" checked={allFilteredSelected} onChange={toggleAll} aria-label="Pilih semua eksemplar yang ditampilkan" className="h-4 w-4" />
                </th>
                <th className="py-3 px-4">Barcode</th>
                <th className="py-3 px-4">Judul Buku</th>
                <th className="py-3 px-4">Lokasi Rak</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Ubah Kondisi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Memuat data...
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
                      <td className="py-3 px-4">
                        {canEditCondition ? (
                          <input type="checkbox" checked={selectedIds.has(item.id)} onChange={() => toggleSelected(item.id)} aria-label={`Pilih eksemplar ${item.kode_barcode}`} className="h-4 w-4" />
                        ) : null}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        {item.kode_barcode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-heading">{item.judul_buku}</td>
                      <td className="py-3 px-4 text-muted-foreground">{item.lokasi_rak}</td>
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
                                <Button type="button" variant="ghost" size="icon" aria-label={`Aksi eksemplar ${item.kode_barcode}`} className="h-8 w-8">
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
                              className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground disabled:opacity-50"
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
      </div>
    </div>
  );
}
