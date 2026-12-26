"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BulkActionToolbar } from "@/components/admin/bulk-action-toolbar";
import { PaginationControls } from "@/components/admin/pagination-controls";
import {
  AlertTriangle,
  CheckCircle2,
  MoreHorizontal,
  RefreshCw,
} from "lucide-react";

interface DendaRow {
  id: string;
  nama_peminjam: string;
  nomor_induk: string;
  keterangan_warga: string;
  judul_buku: string;
  kode_barcode: string;
  jumlah_hari_terlambat: number;
  nominal: number;
  status: string;
  created_at: string;
}

interface DendaBerjalanRow {
  pinjaman_id: string;
  nama_peminjam: string;
  nomor_induk: string;
  keterangan_warga: string;
  judul_buku: string;
  kode_barcode: string;
  jumlah_hari_terlambat: number;
  nominal: number;
  tanggal_jatuh_tempo: string;
}

const formatTanggal = (tanggal: string) =>
  new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(new Date(tanggal));

type FilterStatusDenda = "semua" | "belum_lunas" | "lunas" | "dibebaskan";

export default function DendaAdminPage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<DendaRow[]>([]);
  const [dendaBerjalan, setDendaBerjalan] = React.useState<DendaBerjalanRow[]>([]);
  const [dendaPage, setDendaPage] = React.useState(1);
  const [dendaTotalPages, setDendaTotalPages] = React.useState(1);
  const [dendaTotal, setDendaTotal] = React.useState(0);
  const [filterStatus, setFilterStatus] =
    React.useState<FilterStatusDenda>("semua");
  const [berjalanPage, setBerjalanPage] = React.useState(1);
  const [berjalanTotalPages, setBerjalanTotalPages] = React.useState(1);
  const [berjalanTotal, setBerjalanTotal] = React.useState(0);
  const [totalBelumLunas, setTotalBelumLunas] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [pendingAction, setPendingAction] = React.useState<{
    id: string;
    status: "lunas" | "dibebaskan";
  } | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [isBulkUpdating, setIsBulkUpdating] = React.useState(false);

  const loadData = React.useCallback(async (
    requestedDendaPage: number,
    requestedBerjalanPage: number,
    requestedStatus: FilterStatusDenda
  ) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({
        denda_page: String(requestedDendaPage),
        denda_limit: "25",
        berjalan_page: String(requestedBerjalanPage),
        berjalan_limit: "25",
        denda_status: requestedStatus,
      });
      const res = await fetch(`/api/v1/admin/denda?${params}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (
        !res.ok ||
        !Array.isArray(data?.data) ||
        !Array.isArray(data?.denda_berjalan) ||
        !data?.pagination
      ) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Gagal memuat data denda."
        );
      }
      setItems(data.data);
      setDendaBerjalan(data.denda_berjalan);
      setDendaTotalPages(Math.max(Number(data.pagination.denda?.total_pages) || 1, 1));
      setDendaTotal(Number(data.pagination.denda?.total) || 0);
      setBerjalanTotalPages(Math.max(Number(data.pagination.denda_berjalan?.total_pages) || 1, 1));
      setBerjalanTotal(Number(data.pagination.denda_berjalan?.total) || 0);
      setTotalBelumLunas(Number(data.ringkasan?.total_belum_lunas) || 0);
      setLoadError(null);
    } catch (error) {
      console.error("Pemuatan data denda admin gagal:", error);
      setItems([]);
      setDendaBerjalan([]);
      setLoadError(
        error instanceof Error ? error.message : "Gagal memuat data denda."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData(dendaPage, berjalanPage, filterStatus);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [dendaPage, filterStatus, loadData, berjalanPage]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSelectedIds(new Set()), 0);
    return () => window.clearTimeout(timer);
  }, [dendaPage, filterStatus]);

  const handleSettle = async (id: string, status: "lunas" | "dibebaskan") => {
    if (pendingAction) return;
    setPendingAction({ id, status });
    try {
      const res = await fetch(`/api/v1/admin/denda/${id}/lunas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal memperbarui status denda.", variant: "error" });
        return;
      }
      await loadData(dendaPage, berjalanPage, filterStatus);
      toast({ message: status === "lunas" ? "Denda berhasil dilunasi." : "Denda berhasil dibebaskan.", variant: "success" });
    } catch (error) {
      console.error("Pembaruan denda gagal:", error);
      toast({ message: "Gagal terhubung ke server saat memperbarui denda.", variant: "error" });
    } finally {
      setPendingAction(null);
    }
  };

  const selectable = items.filter((item) => item.status === "belum_lunas");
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
  const handleBulkSettle = async (status: "lunas" | "dibebaskan") => {
    if (isBulkUpdating || selectedIds.size === 0) return;
    setIsBulkUpdating(true);
    let failed = 0;
    for (const id of selectedIds) {
      const res = await fetch(`/api/v1/admin/denda/${id}/lunas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) failed += 1;
    }
    await loadData(dendaPage, berjalanPage, filterStatus);
    setSelectedIds(new Set());
    toast({
      message: failed ? `${failed} denda gagal diproses.` : `Denda terpilih berhasil ${status === "lunas" ? "dilunasi" : "dibebaskan"}.`,
      variant: failed ? "error" : "success",
    });
    setIsBulkUpdating(false);
  };
  const exportSelected = () => {
    const rows = items.filter((item) => selectedIds.has(item.id));
    const csv = [["warga", "nomor_induk", "buku", "keterlambatan", "nominal", "status"].join(","), ...rows.map((item) =>
      [item.nama_peminjam, item.nomor_induk, item.judul_buku, item.jumlah_hari_terlambat, item.nominal, item.status]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")
    )].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "denda-terpilih.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <AlertTriangle className="h-7 w-7 text-destructive" />
          <span>Denda &amp; Pelanggaran</span>
        </h1>

        <div className="rounded-lg border border-border bg-card px-4 py-2 text-xs">
          <span className="text-muted-foreground">Total Belum Lunas: </span>
          {loadError ? (
            <span className="font-semibold text-destructive">Tidak tersedia</span>
          ) : (
            <span className="font-bold text-destructive">
              Rp {totalBelumLunas.toLocaleString("id-ID")}
            </span>
          )}
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-destructive">{loadError}</p>
          <Button
            type="button"
            variant="outline"
            disabled={isLoading}
            onClick={() => void loadData(dendaPage, berjalanPage, filterStatus)}
            className="min-h-11 gap-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Coba Lagi
          </Button>
        </div>
      )}

      {berjalanTotal > 0 && (
        <section
          aria-labelledby="denda-berjalan-heading"
          className="rounded-xl border border-border bg-card p-4"
        >
          <div className="border-b border-border pb-3">
            <h2
              id="denda-berjalan-heading"
              className="text-base font-semibold text-heading"
            >
              Denda berjalan
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Nominal dihitung selama pinjaman terlambat dan berhenti setelah buku dikembalikan.
            </p>
          </div>
          <ul className="divide-y divide-border">
            {dendaBerjalan.map((denda) => (
              <li
                key={denda.pinjaman_id}
                className="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-heading">
                    {denda.nama_peminjam}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {denda.nomor_induk} · {denda.keterangan_warga}
                  </p>
                  <p className="mt-1 break-words text-sm text-foreground">
                    {denda.judul_buku}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {denda.kode_barcode}
                  </p>
                </div>
                <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-muted-foreground">
                      {denda.jumlah_hari_terlambat} periode · Jatuh tempo{" "}
                      {formatTanggal(denda.tanggal_jatuh_tempo)}
                    </p>
                    <p className="mt-1 text-sm font-bold tabular-nums text-destructive">
                      Rp {denda.nominal.toLocaleString("id-ID")}
                    </p>
                  </div>
                  <Badge variant="outline">Berjalan</Badge>
                </div>
              </li>
            ))}
          </ul>
          <PaginationControls
            page={berjalanPage}
            totalPages={berjalanTotalPages}
            total={berjalanTotal}
            limit={25}
            itemCount={dendaBerjalan.length}
            label="Halaman daftar denda berjalan"
            onPageChange={setBerjalanPage}
          />
        </section>
      )}

      <div className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="text-base font-semibold text-heading">Riwayat denda</h2>
          <div className="w-full sm:w-56">
            <label
              htmlFor="filter-status-denda"
              className="mb-1.5 block text-xs font-semibold text-heading"
            >
              Status denda
            </label>
            <select
              id="filter-status-denda"
              value={filterStatus}
              onChange={(event) => {
                const value = event.target.value;
                if (
                  value === "semua" ||
                  value === "belum_lunas" ||
                  value === "lunas" ||
                  value === "dibebaskan"
                ) {
                  setFilterStatus(value);
                }
                setDendaPage(1);
                setSelectedIds(new Set());
              }}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="semua">Semua status</option>
              <option value="belum_lunas">Belum lunas</option>
              <option value="lunas">Lunas</option>
              <option value="dibebaskan">Dibebaskan</option>
            </select>
          </div>
        </div>
        <BulkActionToolbar count={selectedIds.size} noun="denda" onExport={exportSelected} onClear={() => setSelectedIds(new Set())}>
          <Button type="button" size="sm" variant="outline" disabled={isBulkUpdating} onClick={() => handleBulkSettle("lunas")} className="h-8">Tandai Lunaskan</Button>
          <Button type="button" size="sm" variant="outline" disabled={isBulkUpdating} onClick={() => handleBulkSettle("dibebaskan")} className="h-8">Bebaskan</Button>
        </BulkActionToolbar>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="w-10 py-3 px-4"><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Pilih semua denda yang belum lunas" className="h-4 w-4" /></th>
                <th className="py-3 px-4">Warga</th>
                <th className="py-3 px-4">Buku &amp; Barcode</th>
                <th className="py-3 px-4">Keterlambatan</th>
                <th className="py-3 px-4">Nominal</th>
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
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    Riwayat denda tidak dapat dimuat.
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    Belum ada riwayat denda yang tercatat.
                  </td>
                </tr>
              ) : (
                items.map((d) => (
                  <tr key={d.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4">
                      {d.status === "belum_lunas" ? (
                        <input type="checkbox" checked={selectedIds.has(d.id)} onChange={() => toggleSelected(d.id)} aria-label={`Pilih denda ${d.nama_peminjam}`} className="h-4 w-4" />
                      ) : null}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-heading">{d.nama_peminjam}</div>
                      <div className="text-[11px] text-muted-foreground">{d.nomor_induk}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{d.judul_buku}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">{d.kode_barcode}</div>
                    </td>
                    <td className="py-3 px-4">{d.jumlah_hari_terlambat} periode</td>
                    <td className="py-3 px-4 font-mono font-bold text-destructive">
                      Rp {d.nominal.toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={d.status === "belum_lunas" ? "destructive" : "outline"}
                        className="capitalize text-[11px]"
                      >
                        {d.status.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {d.status === "belum_lunas" && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button type="button" variant="ghost" size="icon" aria-label={`Aksi denda ${d.nama_peminjam}`} className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => handleSettle(d.id, "lunas")}>
                              <CheckCircle2 className="mr-2 h-4 w-4" />
                              Lunasi denda
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => handleSettle(d.id, "dibebaskan")}>
                              Bebaskan denda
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
          page={dendaPage}
          totalPages={dendaTotalPages}
          total={dendaTotal}
          limit={25}
          itemCount={items.length}
          label="Halaman riwayat denda"
          onPageChange={setDendaPage}
        />
      </div>
    </div>
  );
}
