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
import { DialogDetailBaris } from "@/components/admin/dialog-detail-baris";
import { DialogPenolakanReservasi } from "@/components/admin/dialog-penolakan-reservasi";
import { Clock, Eye, MoreHorizontal, XCircle } from "lucide-react";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

interface ReservasiRow {
  id: string;
  kode_reservasi: string;
  kode_antrean: string | null;
  jenis: "antre" | "pengajuan";
  status: string;
  nama_peminjam: string;
  nomor_induk: string;
  keterangan_warga: string;
  judul_buku: string;
  kode_barcode: string | null;
  waktu_tenggat: string | null;
  alasan_batal: string | null;
  created_at: string;
}

interface TargetPenolakan {
  ids: string[];
  row: ReservasiRow | null;
}

const formatTanggal = (value: string | null) =>
  value ? new Date(value).toLocaleString("id-ID") : "Tidak ada";

const statusAntrean = (item: ReservasiRow) => {
  if (item.jenis === "pengajuan" && item.kode_antrean) return "Dipromosikan";
  if (item.jenis === "antre" && item.status === "menunggu") return "Aktif";
  return item.status.replaceAll("_", " ");
};

export default function ReservasiAdminPage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<ReservasiRow[]>([]);
  const [page, setPage] = React.useState(1);
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalItems, setTotalItems] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [detailTarget, setDetailTarget] = React.useState<ReservasiRow | null>(null);
  const [penolakanTarget, setPenolakanTarget] = React.useState<TargetPenolakan | null>(null);

  const loadData = React.useCallback(async (requestedPage: number) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        limit: "25",
        kategori: "antrean",
        status: statusFilter,
      });
      const res = await fetch(`/api/v1/admin/reservasi?${params}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Daftar antrean gagal dimuat.");
      const data = await res.json();
      setItems(Array.isArray(data.data) ? data.data : []);
      setTotalPages(Math.max(Number(data.pagination?.total_pages) || 1, 1));
      setTotalItems(Number(data.pagination?.total) || 0);
    } catch (error) {
      console.error("Gagal memuat daftar antrean:", error);
      setLoadError("Daftar antrean tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.");
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData(page);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData, page]);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["reservasi", "eksemplar"],
    onSync: () => {
      void loadData(page);
    },
  });

  const selectable = items.filter((item) => item.jenis === "antre" && item.status === "menunggu");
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

  const handleConfirmReject = async (alasan: string) => {
    const target = penolakanTarget;
    if (!target || target.ids.length === 0) return false;

    const berhasil: string[] = [];
    const gagal: string[] = [];
    for (const id of target.ids) {
      try {
        const res = await fetch(`/api/v1/admin/reservasi/${id}/batal-atau-tolak`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ditolak", alasan }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok) {
          berhasil.push(id);
        } else {
          gagal.push(id);
          console.error("Penolakan antrean ditolak server:", data?.detail || res.status);
        }
      } catch (error) {
        gagal.push(id);
        console.error("Penolakan antrean gagal terhubung:", error);
      }
    }

    await loadData(page);
    setSelectedIds(new Set());
    if (gagal.length > 0) {
      toast({
        message: `${berhasil.length} antrean ditolak, ${gagal.length} gagal. Periksa status antrean yang gagal.`,
        variant: "error",
      });
      return true;
    }

    toast({
      message: target.ids.length === 1 ? "Antrean berhasil ditolak." : `${berhasil.length} antrean berhasil ditolak.`,
      variant: "success",
    });
    return true;
  };

  const exportSelected = () => {
    const rows = items.filter((item) => selectedIds.has(item.id));
    const csv = [
      ["kode_antrean", "kode_reservasi", "warga", "nomor_induk", "buku", "status"].join(","),
      ...rows.map((item) =>
        [item.kode_antrean, item.kode_reservasi, item.nama_peminjam, item.nomor_induk, item.judul_buku, statusAntrean(item)]
          .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
          .join(",")
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "antrean-terpilih.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const detailFields = detailTarget
    ? [
        { label: "Kode antrean", value: detailTarget.kode_antrean || "Tidak ada" },
        { label: "Kode reservasi", value: detailTarget.kode_reservasi },
        { label: "Tahap", value: detailTarget.jenis === "pengajuan" ? "Dipromosikan dari antrean" : "Antrean buku" },
        { label: "Status saat ini", value: detailTarget.status.replaceAll("_", " ") },
        { label: "Warga", value: detailTarget.nama_peminjam },
        { label: "Nomor induk", value: detailTarget.nomor_induk },
        { label: "Keterangan warga", value: detailTarget.keterangan_warga },
        { label: "Judul buku", value: detailTarget.judul_buku },
        { label: "Barcode eksemplar", value: detailTarget.kode_barcode || "Belum dialokasikan" },
        { label: "Waktu antrean", value: formatTanggal(detailTarget.created_at) },
        { label: "Batas pengambilan", value: formatTanggal(detailTarget.waktu_tenggat) },
        { label: "Alasan penolakan atau pembatalan", value: detailTarget.alasan_batal || "Tidak ada" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <Clock aria-hidden="true" className="h-7 w-7 text-primary" />
          <span>Antrean Buku</span>
        </h1>
      </div>

      <div className="space-y-4 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1.5 sm:w-64">
            <label htmlFor="filter-status-antrean" className="text-xs font-medium text-foreground">
              Status antrean
            </label>
            <select
              id="filter-status-antrean"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
                setSelectedIds(new Set());
              }}
              className="min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="semua">Semua</option>
              <option value="aktif">Aktif</option>
              <option value="dipromosikan">Dipromosikan</option>
            </select>
          </div>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {totalItems.toLocaleString("id-ID")} data antrean
          </p>
        </div>

        <BulkActionToolbar
          count={selectedIds.size}
          noun="antrean"
          onExport={exportSelected}
          onClear={() => setSelectedIds(new Set())}
        >
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPenolakanTarget({ ids: [...selectedIds], row: null })}
            className="min-h-11 text-destructive"
          >
            <XCircle aria-hidden="true" className="mr-1.5 h-4 w-4" />
            Tolak terpilih
          </Button>
        </BulkActionToolbar>

        <div
          role="region"
          aria-label="Tabel antrean buku"
          tabIndex={0}
          aria-busy={isLoading}
          className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full border-collapse text-left text-xs">
            <caption className="sr-only">Antrean buku aktif dan riwayat antrean yang dipromosikan</caption>
            <thead className="border-b border-border bg-muted/60 font-semibold text-muted-foreground">
              <tr>
                <th className="w-12 px-2 py-3">
                  <label className="inline-flex min-h-11 min-w-11 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Pilih semua antrean aktif yang ditampilkan"
                      className="h-4 w-4"
                    />
                  </label>
                </th>
                <th className="px-4 py-3">Kode antrean</th>
                <th className="px-4 py-3">Warga</th>
                <th className="px-4 py-3">Buku &amp; barcode</th>
                <th className="px-4 py-3">Status antrean</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">Memuat antrean buku...</td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-destructive">{loadError}</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Tidak ada data untuk status antrean ini.
                  </td>
                </tr>
              ) : items.map((item) => {
                const dapatDitolak = item.jenis === "antre" && item.status === "menunggu";
                const sudahDipromosikan = item.jenis === "pengajuan" && Boolean(item.kode_antrean);
                return (
                  <tr key={item.id} className="hover:bg-muted/40">
                    <td className="px-2 py-2">
                      {dapatDitolak && (
                        <label className="inline-flex min-h-11 min-w-11 items-center justify-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(item.id)}
                            onChange={() => toggleSelected(item.id)}
                            aria-label={`Pilih antrean ${item.kode_antrean || item.kode_reservasi}`}
                            className="h-4 w-4"
                          />
                        </label>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">
                      {item.kode_antrean || item.kode_reservasi}
                      {sudahDipromosikan && (
                        <div className="mt-1 font-sans text-[11px] font-normal text-muted-foreground">
                          Pengajuan: {item.kode_reservasi}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-heading">{item.nama_peminjam}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {item.nomor_induk} · {item.keterangan_warga}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{item.judul_buku}</div>
                      {item.kode_barcode && (
                        <div className="font-mono text-[11px] text-muted-foreground">{item.kode_barcode}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={item.status === "ditolak" ? "destructive" : "outline"} className="capitalize text-[11px]">
                        {statusAntrean(item)}
                      </Badge>
                      {sudahDipromosikan && (
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          Status pengajuan: {item.status.replaceAll("_", " ")}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Aksi antrean ${item.kode_antrean || item.kode_reservasi}`}
                            className="h-11 w-11"
                          >
                            <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setDetailTarget(item)}>
                            <Eye aria-hidden="true" className="mr-2 h-4 w-4" />
                            Lihat detail
                          </DropdownMenuItem>
                          {dapatDitolak && (
                            <DropdownMenuItem
                              onSelect={() => setPenolakanTarget({ ids: [item.id], row: item })}
                              className="text-destructive focus:text-destructive"
                            >
                              <XCircle aria-hidden="true" className="mr-2 h-4 w-4" />
                              Tolak antrean
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PaginationControls
          page={page}
          totalPages={totalPages}
          total={totalItems}
          limit={25}
          itemCount={items.length}
          label="Halaman antrean buku"
          onPageChange={(nextPage) => {
            setSelectedIds(new Set());
            setPage(nextPage);
          }}
        />
      </div>

      <DialogDetailBaris
        open={Boolean(detailTarget)}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        title="Detail antrean buku"
        description={detailTarget?.judul_buku}
        fields={detailFields}
      />
      <DialogPenolakanReservasi
        open={Boolean(penolakanTarget)}
        onOpenChange={(open) => {
          if (!open) setPenolakanTarget(null);
        }}
        jenis="antrean"
        jumlah={penolakanTarget?.ids.length ?? 0}
        namaWarga={penolakanTarget?.row?.nama_peminjam}
        judulBuku={penolakanTarget?.row?.judul_buku}
        kode={penolakanTarget?.row?.kode_antrean || undefined}
        onConfirm={handleConfirmReject}
      />
    </div>
  );
}
