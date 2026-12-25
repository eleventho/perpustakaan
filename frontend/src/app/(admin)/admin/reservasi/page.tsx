"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaginationControls } from "@/components/admin/pagination-controls";
import { useToast } from "@/components/ui/toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BulkActionToolbar } from "@/components/admin/bulk-action-toolbar";
import { Clock, MoreHorizontal, XCircle } from "lucide-react";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

interface ReservasiRow {
  id: string;
  kode_reservasi: string;
  jenis: string;
  status: string;
  nama_peminjam: string;
  nomor_induk: string;
  judul_buku: string;
  kode_barcode: string | null;
  waktu_tenggat: string | null;
  created_at: string;
}

export default function ReservasiAdminPage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<ReservasiRow[]>([]);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalItems, setTotalItems] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [isBulkUpdating, setIsBulkUpdating] = React.useState(false);

  const loadData = React.useCallback(async (requestedPage: number) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(
        `/api/v1/admin/reservasi?page=${requestedPage}&limit=25`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error("Respons daftar pengajuan gagal dimuat.");
      const data = await res.json();
      setItems(Array.isArray(data.data) ? data.data : []);
      setTotalPages(Math.max(Number(data.pagination?.total_pages) || 1, 1));
      setTotalItems(Number(data.pagination?.total) || 0);
    } catch (error) {
      console.error("Gagal memuat daftar pengajuan:", error);
      setLoadError("Daftar pengajuan tidak dapat dimuat. Coba muat ulang.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData(page);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData, page]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSelectedIds(new Set()), 0);
    return () => window.clearTimeout(timer);
  }, [page]);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["reservasi", "eksemplar"],
    onSync: () => {
      void loadData(page);
    },
  });

  const handleTolak = async (id: string) => {
    if (pendingId) return;
    setPendingId(id);
    try {
      const res = await fetch(`/api/v1/admin/reservasi/${id}/batal-atau-tolak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ditolak", alasan: "Ditolak oleh admin di meja sirkulasi" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal menolak pengajuan.", variant: "error" });
        return;
      }
      await loadData(page);
    } catch (error) {
      console.error("Penolakan reservasi gagal:", error);
      toast({ message: "Gagal terhubung ke server saat menolak pengajuan.", variant: "error" });
    } finally {
      setPendingId(null);
    }
  };

  const selectable = items.filter((item) => ["menunggu", "siap_diambil"].includes(item.status));
  const allSelected = selectable.length > 0 && selectable.every((item) => selectedIds.has(item.id));
  const toggleSelected = (id: string) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelectedIds((current) => {
    const next = new Set(current);
    if (allSelected) selectable.forEach((item) => next.delete(item.id));
    else selectable.forEach((item) => next.add(item.id));
    return next;
  });
  const handleBulkTolak = async () => {
    if (isBulkUpdating || selectedIds.size === 0) return;
    setIsBulkUpdating(true);
    let failed = 0;
    for (const id of selectedIds) {
      const res = await fetch(`/api/v1/admin/reservasi/${id}/batal-atau-tolak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ditolak", alasan: "Ditolak massal oleh admin" }),
      });
      if (!res.ok) failed += 1;
    }
    await loadData(page);
    setSelectedIds(new Set());
    toast({
      message: failed ? `${failed} pengajuan gagal ditolak.` : "Pengajuan terpilih berhasil ditolak.",
      variant: failed ? "error" : "success",
    });
    setIsBulkUpdating(false);
  };
  const exportSelected = () => {
    const rows = items.filter((item) => selectedIds.has(item.id));
    const csv = [["kode", "warga", "nomor_induk", "buku", "status"].join(","), ...rows.map((item) =>
      [item.kode_reservasi, item.nama_peminjam, item.nomor_induk, item.judul_buku, item.status]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")
    )].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "reservasi-terpilih.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <Clock className="h-7 w-7 text-primary" />
          <span>Antrean Buku</span>
        </h1>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <BulkActionToolbar count={selectedIds.size} noun="pengajuan" onExport={exportSelected} onClear={() => setSelectedIds(new Set())}>
          <Button type="button" size="sm" variant="outline" disabled={isBulkUpdating} onClick={handleBulkTolak} className="h-8 text-destructive">
            Tolak Terpilih
          </Button>
        </BulkActionToolbar>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="w-10 py-3 px-4"><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Pilih semua pengajuan yang dapat ditolak" className="h-4 w-4" /></th>
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-4">Warga</th>
                <th className="py-3 px-4">Buku &amp; Barcode</th>
                <th className="py-3 px-4">Jenis</th>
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
              ) : loadError ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-destructive">
                    {loadError}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    Tidak ada data pengajuan atau antrean.
                  </td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4">
                      {["menunggu", "siap_diambil"].includes(r.status) ? (
                        <input type="checkbox" checked={selectedIds.has(r.id)} onChange={() => toggleSelected(r.id)} aria-label={`Pilih pengajuan ${r.kode_reservasi}`} className="h-4 w-4" />
                      ) : null}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold">{r.kode_reservasi}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-heading">{r.nama_peminjam}</div>
                      <div className="text-[11px] text-muted-foreground">{r.nomor_induk}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{r.judul_buku}</div>
                      {r.kode_barcode && (
                        <div className="text-[11px] font-mono text-muted-foreground">{r.kode_barcode}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 capitalize">{r.jenis}</td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="capitalize text-[11px]">
                        {r.status.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {["menunggu", "siap_diambil"].includes(r.status) && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button type="button" variant="ghost" size="icon" aria-label={`Aksi pengajuan ${r.kode_reservasi}`} className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => handleTolak(r.id)}>
                              <XCircle className="mr-2 h-4 w-4 text-destructive" />
                              Tolak pengajuan
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationControls
          page={page}
          totalPages={totalPages}
          total={totalItems}
          limit={25}
          itemCount={items.length}
          label="Halaman daftar pengajuan dan antrean"
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
