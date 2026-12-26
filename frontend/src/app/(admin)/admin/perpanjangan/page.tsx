"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { BulkActionToolbar } from "@/components/admin/bulk-action-toolbar";
import { PaginationControls } from "@/components/admin/pagination-controls";
import { CalendarPlus, MoreHorizontal, Search } from "lucide-react";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

interface PerpanjanganRow {
  id: string;
  nama_peminjam: string;
  nomor_induk: string;
  judul_buku: string;
  kode_barcode: string;
  durasi_hari_diminta: number;
  durasi_hari_disetujui: number | null;
  alasan: string;
  status: string;
  tanggal_jatuh_tempo: string;
  created_at: string;
}

export default function PengajuanPerpanjanganPage() {
  const searchParams = useSearchParams();
  const ajuanParam = searchParams.get("ajuan");
  const deepLinkAppliedRef = React.useRef(false);
  const [rows, setRows] = React.useState<PerpanjanganRow[]>([]);
  const [status, setStatus] = React.useState("menunggu");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalRows, setTotalRows] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [approveIds, setApproveIds] = React.useState<string[]>([]);
  const [approveDuration, setApproveDuration] = React.useState(1);
  const [detailRow, setDetailRow] = React.useState<PerpanjanganRow | null>(null);
  const [maksDurasi, setMaksDurasi] = React.useState(14);

  const loadData = React.useCallback(async (
    requestedPage: number,
    requestedSearch: string,
    requestedStatus: string,
    ajuanId?: string
  ): Promise<PerpanjanganRow[]> => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({
        status: requestedStatus,
        page: String(requestedPage),
        limit: "25",
      });
      if (requestedSearch.trim()) params.set("q", requestedSearch.trim());
      if (ajuanId) params.set("id", ajuanId);
      const [res, policyRes] = await Promise.all([
        fetch(`/api/v1/admin/perpanjangan?${params}`, { cache: "no-store" }),
        fetch("/api/v1/admin/pengaturan", { cache: "no-store" }),
      ]);
      if (!res.ok) throw new Error("Respons daftar perpanjangan gagal dimuat.");
      const data = await res.json();
      const loadedRows: PerpanjanganRow[] = Array.isArray(data.data) ? data.data : [];
      setRows(loadedRows);
      setTotalPages(Math.max(Number(data.pagination?.total_pages) || 1, 1));
      setTotalRows(Number(data.pagination?.total) || 0);
      if (policyRes.ok) {
        const policy = await policyRes.json();
        setMaksDurasi(policy?.data?.maks_durasi_perpanjangan_hari ?? 14);
      }
      return loadedRows;
    } catch (error) {
      console.error("Gagal memuat daftar perpanjangan:", error);
      setLoadError("Daftar perpanjangan tidak dapat dimuat. Coba muat ulang.");
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let dibatalkan = false;
    const timer = window.setTimeout(() => {
      const targetAjuanId =
        ajuanParam && !deepLinkAppliedRef.current ? ajuanParam : undefined;
      if (targetAjuanId) deepLinkAppliedRef.current = true;
      void loadData(page, search, status, targetAjuanId).then((loadedRows) => {
        if (dibatalkan || !targetAjuanId) return;
        const target = loadedRows.find((row) => row.id === targetAjuanId);
        if (!target) {
          setFeedback("Pengajuan perpanjangan dari notifikasi tidak ditemukan.");
          return;
        }
        if (target.status !== status) setStatus(target.status);
        if (target.status === "menunggu") {
          setApproveDuration(target.durasi_hari_diminta);
          setApproveIds([target.id]);
        } else {
          setDetailRow(target);
        }
      });
    }, search.trim() ? 250 : 0);
    return () => {
      dibatalkan = true;
      window.clearTimeout(timer);
    };
  }, [loadData, page, search, status, ajuanParam]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSelectedIds(new Set()), 0);
    return () => window.clearTimeout(timer);
  }, [page, search, status]);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["perpanjangan", "pinjaman"],
    onSync: () => void loadData(page, search, status),
  });

  const filtered = rows;
  const approveRow =
    approveIds.length === 1
      ? rows.find((row) => row.id === approveIds[0]) ?? null
      : null;
  const selectable = filtered.filter((row) => row.status === "menunggu");
  const allSelected = selectable.length > 0 && selectable.every((row) => selectedIds.has(row.id));

  const toggleSelected = (id: string) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelectedIds((current) => {
    const next = new Set(current);
    if (allSelected) selectable.forEach((row) => next.delete(row.id));
    else selectable.forEach((row) => next.add(row.id));
    return next;
  });

  const openApprove = (ids: string[]) => {
    const first = rows.find((row) => ids.includes(row.id));
    setApproveDuration(first?.durasi_hari_diminta || 1);
    setApproveIds(ids);
  };

  const processOne = async (id: string, keputusan: "disetujui" | "ditolak", durasi?: number) => {
    setIsSubmitting(true);
    setFeedback(null);
    const res = await fetch(`/api/v1/admin/perpanjangan/${id}/proses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        keputusan,
        ...(keputusan === "disetujui" ? { durasi_hari_disetujui: durasi } : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setFeedback(res.ok ? "Pengajuan berhasil diproses." : data?.detail || "Gagal memproses pengajuan.");
    setIsSubmitting(false);
    if (res.ok) await loadData(page, search, status);
  };

  const processBulk = async (keputusan: "disetujui" | "ditolak", durasi?: number) => {
    setIsSubmitting(true);
    setFeedback(null);
    const res = await fetch("/api/v1/admin/perpanjangan/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ids: [...selectedIds],
        keputusan,
        ...(keputusan === "disetujui" ? { durasi_hari_disetujui: durasi } : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setFeedback(res.ok ? `${data.diproses || 0} pengajuan berhasil diproses.` : data?.detail || "Gagal memproses pengajuan massal.");
    setIsSubmitting(false);
    setSelectedIds(new Set());
    if (res.ok) await loadData(page, search, status);
  };

  const confirmApprove = async () => {
    if (approveIds.length === 0) return;
    if (approveIds.length === 1) {
      await processOne(approveIds[0], "disetujui", approveDuration);
    } else {
      await processBulk("disetujui", approveDuration);
    }
    setApproveIds([]);
  };

  const exportSelected = () => {
    const selectedRows = rows.filter((row) => selectedIds.has(row.id));
    const csv = [["warga", "nomor_induk", "buku", "diminta", "status"].join(","), ...selectedRows.map((row) =>
      [row.nama_peminjam, row.nomor_induk, row.judul_buku, row.durasi_hari_diminta, row.status]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")
    )].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "perpanjangan-terpilih.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <CalendarPlus className="h-7 w-7 text-primary" />
          Pengajuan Perpanjangan
        </h1>
      </div>

      {feedback && (
        <div role="status" className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
          {feedback}
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Cari warga, buku, atau barcode..." aria-label="Cari warga, buku, atau barcode" className="min-h-11 w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-xs" />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="status-perpanjangan" className="text-xs font-medium">Status</label>
            <select id="status-perpanjangan" value={status} onChange={(event) => { setIsLoading(true); setStatus(event.target.value); setPage(1); }} className="min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-xs">
              <option value="menunggu">Menunggu</option>
              <option value="disetujui">Disetujui</option>
              <option value="ditolak">Ditolak</option>
            </select>
          </div>
        </div>

        <BulkActionToolbar count={selectedIds.size} noun="pengajuan" onExport={exportSelected} onClear={() => setSelectedIds(new Set())}>
          {status === "menunggu" && (
            <>
              <Button type="button" size="sm" className="h-8" disabled={isSubmitting} onClick={() => openApprove([...selectedIds])}>Setujui Terpilih</Button>
              <Button type="button" size="sm" variant="outline" className="h-8 text-destructive" disabled={isSubmitting} onClick={() => void processBulk("ditolak")}>Tolak Terpilih</Button>
            </>
          )}
        </BulkActionToolbar>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-border bg-muted/60 font-semibold text-muted-foreground">
              <tr>
                <th className="w-10 px-4 py-3"><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Pilih semua pengajuan yang ditampilkan" className="h-4 w-4" /></th>
                <th className="px-4 py-3">Warga</th>
                <th className="px-4 py-3">Buku</th>
                <th className="px-4 py-3">Jatuh Tempo</th>
                <th className="px-4 py-3">Durasi</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={7} className="py-8 text-center text-muted-foreground">Memuat data...</td></tr>
              ) : loadError ? (
                <tr><td colSpan={7} className="py-8 text-center text-destructive">{loadError}</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-muted-foreground">Tidak ada pengajuan perpanjangan.</td></tr>
              ) : filtered.map((row) => (
                <tr key={row.id} className="hover:bg-muted/40">
                  <td className="px-4 py-3">{row.status === "menunggu" ? <input type="checkbox" checked={selectedIds.has(row.id)} onChange={() => toggleSelected(row.id)} aria-label={`Pilih pengajuan ${row.nama_peminjam}`} className="h-4 w-4" /> : null}</td>
                  <td className="px-4 py-3"><div className="font-bold">{row.nama_peminjam}</div><div className="text-[11px] text-muted-foreground">{row.nomor_induk}</div></td>
                  <td className="px-4 py-3"><div className="font-semibold">{row.judul_buku}</div><div className="text-[11px] font-mono text-muted-foreground">{row.kode_barcode}</div></td>
                  <td className="px-4 py-3">{new Date(row.tanggal_jatuh_tempo).toLocaleDateString("id-ID")}</td>
                  <td className="px-4 py-3">{row.durasi_hari_disetujui ?? row.durasi_hari_diminta} hari</td>
                  <td className="px-4 py-3"><Badge variant="outline" className="text-[11px] capitalize">{row.status}</Badge></td>
                  <td className="px-4 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={`Aksi pengajuan ${row.nama_peminjam}`} className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setDetailRow(row)}>Detail</DropdownMenuItem>
                        {row.status === "menunggu" && (
                          <>
                            <DropdownMenuItem onSelect={() => openApprove([row.id])}>Setujui</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => void processOne(row.id, "ditolak")} className="text-destructive">Tolak</DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationControls
          page={page}
          totalPages={totalPages}
          total={totalRows}
          limit={25}
          itemCount={rows.length}
          label="Halaman daftar pengajuan perpanjangan"
          onPageChange={setPage}
        />
      </div>

      <Dialog open={approveIds.length > 0} onOpenChange={(open) => { if (!open) setApproveIds([]); }}>
        <DialogContent showCloseButton>
          <DialogHeader><DialogTitle>Setujui Perpanjangan</DialogTitle></DialogHeader>
          <div className="space-y-2 py-2">
            {approveRow ? (
              <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                <p><strong>Warga:</strong> {approveRow.nama_peminjam} ({approveRow.nomor_induk})</p>
                <p><strong>Buku:</strong> {approveRow.judul_buku} ({approveRow.kode_barcode})</p>
                <p><strong>Durasi diminta:</strong> {approveRow.durasi_hari_diminta} hari</p>
                <p><strong>Alasan:</strong> {approveRow.alasan || "-"}</p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Durasi yang dipilih akan diterapkan ke semua pengajuan terpilih.
              </p>
            )}
            <label htmlFor="durasi-perpanjangan" className="text-sm font-medium">Durasi penambahan (hari)</label>
            <input id="durasi-perpanjangan" name="durasi_hari_disetujui" type="number" min={1} max={maksDurasi} step={1} value={approveDuration} onChange={(event) => setApproveDuration(Number(event.target.value))} className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            <p className="text-xs text-muted-foreground">Admin dapat menyetujui jumlah hari yang diminta atau menyesuaikannya.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setApproveIds([])}>Batal</Button>
            <Button type="button" disabled={isSubmitting || approveDuration < 1 || approveDuration > maksDurasi} onClick={() => void confirmApprove()} loading={isSubmitting} loadingText="Memproses...">Konfirmasi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailRow !== null} onOpenChange={(open) => { if (!open) setDetailRow(null); }}>
        <DialogContent showCloseButton>
          <DialogHeader><DialogTitle>Detail Pengajuan</DialogTitle></DialogHeader>
          {detailRow && (
            <div className="space-y-2 text-sm">
              <p><strong>Warga:</strong> {detailRow.nama_peminjam} ({detailRow.nomor_induk})</p>
              <p><strong>Buku:</strong> {detailRow.judul_buku} ({detailRow.kode_barcode})</p>
              <p><strong>Durasi diminta:</strong> {detailRow.durasi_hari_diminta} hari</p>
              <p><strong>Alasan:</strong> {detailRow.alasan || "-"}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
