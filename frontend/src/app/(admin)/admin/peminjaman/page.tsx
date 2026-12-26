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
import { DialogDetailBaris } from "@/components/admin/dialog-detail-baris";
import { DialogPenolakanReservasi } from "@/components/admin/dialog-penolakan-reservasi";
import { PaginationControls } from "@/components/admin/pagination-controls";
import { useToast } from "@/components/ui/toast";
import { BookMarked, Eye, MoreHorizontal, Search, XCircle } from "lucide-react";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

interface PeminjamanRow {
  id: string;
  kode_pinjaman: string | null;
  status: string;
  jalur: string;
  nama_peminjam: string;
  nomor_induk: string;
  keterangan_warga: string;
  judul_buku: string;
  kode_barcode: string;
  tanggal_pinjam: string;
  tanggal_jatuh_tempo: string;
  tanggal_kembali: string | null;
  denda_total: number;
}

interface PengajuanRow {
  id: string;
  kode_reservasi: string;
  kode_antrean: string | null;
  jenis: "pengajuan";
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
  row: PengajuanRow | null;
}

type DetailTarget =
  | { jenis: "pinjaman"; row: PeminjamanRow }
  | { jenis: "pengajuan"; row: PengajuanRow }
  | null;

const formatTanggal = (value: string | null) =>
  value ? new Date(value).toLocaleString("id-ID") : "Tidak ada";

function DaftarPeminjamanContent() {
  const { toast } = useToast();
  const [pinjaman, setPinjaman] = React.useState<PeminjamanRow[]>([]);
  const [pengajuan, setPengajuan] = React.useState<PengajuanRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [pagePinjaman, setPagePinjaman] = React.useState(1);
  const [pagePengajuan, setPagePengajuan] = React.useState(1);
  const [totalPagesPinjaman, setTotalPagesPinjaman] = React.useState(1);
  const [totalPagesPengajuan, setTotalPagesPengajuan] = React.useState(1);
  const [totalPinjaman, setTotalPinjaman] = React.useState(0);
  const [totalPengajuan, setTotalPengajuan] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [selectedPengajuanIds, setSelectedPengajuanIds] = React.useState<Set<string>>(new Set());
  const [detailTarget, setDetailTarget] = React.useState<DetailTarget>(null);
  const [penolakanTarget, setPenolakanTarget] = React.useState<TargetPenolakan | null>(null);
  const requestControllerRef = React.useRef<AbortController | null>(null);

  const loadData = React.useCallback(async () => {
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    setIsLoading(true);
    setLoadError(null);

    try {
      const muatPinjaman = statusFilter !== "diajukan";
      const muatPengajuan = statusFilter === "semua" || statusFilter === "diajukan";
      const parameterPinjaman = new URLSearchParams({
        page: String(pagePinjaman),
        limit: "25",
        q: search.trim(),
        status: statusFilter,
      });
      const parameterPengajuan = new URLSearchParams({
        page: String(pagePengajuan),
        limit: "25",
        q: search.trim(),
        kategori: "pengajuan",
        status: "siap_diambil",
      });
      const [responsPinjaman, responsPengajuan] = await Promise.all([
        muatPinjaman
          ? fetch(`/api/v1/admin/peminjaman?${parameterPinjaman}`, {
              cache: "no-store",
              signal: controller.signal,
            })
          : Promise.resolve(null),
        muatPengajuan
          ? fetch(`/api/v1/admin/reservasi?${parameterPengajuan}`, {
              cache: "no-store",
              signal: controller.signal,
            })
          : Promise.resolve(null),
      ]);

      if (responsPinjaman && !responsPinjaman.ok) throw new Error("Daftar peminjaman gagal dimuat.");
      if (responsPengajuan && !responsPengajuan.ok) throw new Error("Daftar pengajuan gagal dimuat.");
      const [dataPinjaman, dataPengajuan] = await Promise.all([
        responsPinjaman ? responsPinjaman.json() : Promise.resolve(null),
        responsPengajuan ? responsPengajuan.json() : Promise.resolve(null),
      ]);
      if (controller.signal.aborted) return;

      const halamanPinjaman = Math.max(Number(dataPinjaman?.pagination?.total_pages) || 1, 1);
      const halamanPengajuan = Math.max(Number(dataPengajuan?.pagination?.total_pages) || 1, 1);
      setPinjaman(Array.isArray(dataPinjaman?.pinjaman) ? dataPinjaman.pinjaman : []);
      setTotalPinjaman(Number(dataPinjaman?.pagination?.total) || 0);
      setTotalPagesPinjaman(halamanPinjaman);
      setPengajuan(Array.isArray(dataPengajuan?.data) ? dataPengajuan.data : []);
      setTotalPengajuan(Number(dataPengajuan?.pagination?.total) || 0);
      setTotalPagesPengajuan(halamanPengajuan);
      if (pagePinjaman > halamanPinjaman) setPagePinjaman(halamanPinjaman);
      if (pagePengajuan > halamanPengajuan) setPagePengajuan(halamanPengajuan);
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("Gagal memuat daftar sirkulasi:", error);
      setPinjaman([]);
      setPengajuan([]);
      setTotalPinjaman(0);
      setTotalPengajuan(0);
      setLoadError(
        error instanceof Error ? error.message : "Daftar sirkulasi gagal dimuat."
      );
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, [pagePinjaman, pagePengajuan, search, statusFilter]);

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
    topics: ["pinjaman", "perpanjangan", "reservasi", "eksemplar"],
    onSync: () => {
      void loadData();
    },
  });

  const allSelected = pinjaman.length > 0 && pinjaman.every((item) => selectedIds.has(item.id));
  const allPengajuanSelected =
    pengajuan.length > 0 && pengajuan.every((item) => selectedPengajuanIds.has(item.id));
  const toggleSelected = (id: string) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const togglePengajuanSelected = (id: string) => setSelectedPengajuanIds((current) => {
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
  const toggleAllPengajuan = () => setSelectedPengajuanIds((current) => {
    const next = new Set(current);
    if (allPengajuanSelected) pengajuan.forEach((item) => next.delete(item.id));
    else pengajuan.forEach((item) => next.add(item.id));
    return next;
  });

  const eksporCsv = (rows: Array<Array<string | number | null>>, filename: string) => {
    const csv = rows.map((row) =>
      row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")
    ).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportSelected = () => {
    const rows = pinjaman.filter((item) => selectedIds.has(item.id));
    eksporCsv(
      [
        ["kode_pinjaman", "peminjam", "nomor_induk", "buku", "barcode", "status"],
        ...rows.map((item) => [
          item.kode_pinjaman,
          item.nama_peminjam,
          item.nomor_induk,
          item.judul_buku,
          item.kode_barcode,
          item.status,
        ]),
      ],
      "peminjaman-terpilih.csv"
    );
  };
  const exportSelectedPengajuan = () => {
    const rows = pengajuan.filter((item) => selectedPengajuanIds.has(item.id));
    eksporCsv(
      [
        ["kode_reservasi", "kode_antrean", "warga", "nomor_induk", "buku", "status"],
        ...rows.map((item) => [
          item.kode_reservasi,
          item.kode_antrean,
          item.nama_peminjam,
          item.nomor_induk,
          item.judul_buku,
          item.status,
        ]),
      ],
      "pengajuan-terpilih.csv"
    );
  };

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
          console.error("Penolakan pengajuan ditolak server:", data?.detail || res.status);
        }
      } catch (error) {
        gagal.push(id);
        console.error("Penolakan pengajuan gagal terhubung:", error);
      }
    }

    await loadData();
    setSelectedPengajuanIds(new Set());
    if (gagal.length > 0) {
      toast({
        message: `${berhasil.length} pengajuan ditolak, ${gagal.length} gagal. Periksa status pengajuan yang gagal.`,
        variant: "error",
      });
      return true;
    }

    toast({
      message: target.ids.length === 1 ? "Pengajuan berhasil ditolak." : `${berhasil.length} pengajuan berhasil ditolak.`,
      variant: "success",
    });
    return true;
  };

  const detailFields = detailTarget?.jenis === "pinjaman"
    ? [
        { label: "Kode peminjaman", value: detailTarget.row.kode_pinjaman || detailTarget.row.id },
        { label: "Status", value: detailTarget.row.status },
        { label: "Jalur peminjaman", value: detailTarget.row.jalur.replaceAll("_", " ") },
        { label: "Warga", value: detailTarget.row.nama_peminjam },
        { label: "Nomor induk", value: detailTarget.row.nomor_induk },
        { label: "Keterangan warga", value: detailTarget.row.keterangan_warga },
        { label: "Judul buku", value: detailTarget.row.judul_buku },
        { label: "Barcode eksemplar", value: detailTarget.row.kode_barcode },
        { label: "Tanggal pinjam", value: formatTanggal(detailTarget.row.tanggal_pinjam) },
        { label: "Jatuh tempo", value: formatTanggal(detailTarget.row.tanggal_jatuh_tempo) },
        { label: "Tanggal kembali", value: formatTanggal(detailTarget.row.tanggal_kembali) },
        { label: "Denda", value: `Rp${detailTarget.row.denda_total.toLocaleString("id-ID")}` },
      ]
    : detailTarget?.jenis === "pengajuan"
      ? [
          { label: "Kode reservasi", value: detailTarget.row.kode_reservasi },
          { label: "Kode antrean", value: detailTarget.row.kode_antrean || "Pengajuan langsung" },
          { label: "Status pengajuan", value: detailTarget.row.status.replaceAll("_", " ") },
          { label: "Warga", value: detailTarget.row.nama_peminjam },
          { label: "Nomor induk", value: detailTarget.row.nomor_induk },
          { label: "Keterangan warga", value: detailTarget.row.keterangan_warga },
          { label: "Judul buku", value: detailTarget.row.judul_buku },
          { label: "Barcode eksemplar", value: detailTarget.row.kode_barcode || "Belum dialokasikan" },
          { label: "Waktu pengajuan", value: formatTanggal(detailTarget.row.created_at) },
          { label: "Batas pengambilan", value: formatTanggal(detailTarget.row.waktu_tenggat) },
          { label: "Alasan penolakan atau pembatalan", value: detailTarget.row.alasan_batal || "Tidak ada" },
        ]
      : [];

  const tampilkanPengajuan = statusFilter === "semua" || statusFilter === "diajukan";
  const tampilkanPinjaman = statusFilter !== "diajukan";

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <BookMarked aria-hidden="true" className="h-7 w-7 text-primary" />
          <span>Peminjaman Buku</span>
        </h1>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search aria-hidden="true" className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <input
              id="cari-peminjaman"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPagePinjaman(1);
                setPagePengajuan(1);
                setSelectedIds(new Set());
                setSelectedPengajuanIds(new Set());
              }}
              placeholder="Cari peminjam, buku, atau barcode..."
              className="min-h-11 w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPagePinjaman(1);
                setPagePengajuan(1);
                setSelectedIds(new Set());
                setSelectedPengajuanIds(new Set());
              }}
              className="min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="semua">Semua</option>
              <option value="diajukan">Diajukan</option>
              <option value="aktif">Aktif</option>
              <option value="terlambat">Terlambat</option>
              <option value="selesai">Selesai</option>
            </select>
          </div>
        </div>

        {loadError && (
          <p role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {loadError} Muat ulang halaman untuk mencoba lagi.
          </p>
        )}

        {tampilkanPengajuan && (
          <section className="mt-6 space-y-3" aria-labelledby="judul-daftar-pengajuan">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <h2 id="judul-daftar-pengajuan" className="text-base font-semibold text-heading">
                Pengajuan Peminjaman
              </h2>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {totalPengajuan.toLocaleString("id-ID")} pengajuan siap diproses
              </p>
            </div>
            <BulkActionToolbar
              count={selectedPengajuanIds.size}
              noun="pengajuan"
              onExport={exportSelectedPengajuan}
              onClear={() => setSelectedPengajuanIds(new Set())}
            >
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPenolakanTarget({ ids: [...selectedPengajuanIds], row: null })}
                className="min-h-11 text-destructive"
              >
                <XCircle aria-hidden="true" className="mr-1.5 h-4 w-4" />
                Tolak terpilih
              </Button>
            </BulkActionToolbar>
            <div
              role="region"
              aria-label="Tabel pengajuan peminjaman"
              tabIndex={0}
              aria-busy={isLoading}
              className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <table className="w-full border-collapse text-left text-xs">
                <caption className="sr-only">Pengajuan peminjaman yang siap diproses</caption>
                <thead className="border-b border-border bg-muted/60 font-semibold text-muted-foreground">
                  <tr>
                    <th className="w-12 px-2 py-3">
                      <label className="inline-flex min-h-11 min-w-11 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={allPengajuanSelected}
                          onChange={toggleAllPengajuan}
                          aria-label="Pilih semua pengajuan yang ditampilkan"
                          className="h-4 w-4"
                        />
                      </label>
                    </th>
                    <th className="px-4 py-3">Warga</th>
                    <th className="px-4 py-3">Buku &amp; barcode</th>
                    <th className="px-4 py-3">Batas pengambilan</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoading ? (
                    <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">Memuat pengajuan peminjaman...</td></tr>
                  ) : loadError ? (
                    <tr><td colSpan={6} className="py-8 text-center text-destructive">{loadError}</td></tr>
                  ) : pengajuan.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-muted-foreground">
                        Tidak ada pengajuan peminjaman yang siap diproses.
                      </td>
                    </tr>
                  ) : pengajuan.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/40">
                      <td className="px-2 py-2">
                        <label className="inline-flex min-h-11 min-w-11 items-center justify-center">
                          <input
                            type="checkbox"
                            checked={selectedPengajuanIds.has(item.id)}
                            onChange={() => togglePengajuanSelected(item.id)}
                            aria-label={`Pilih pengajuan ${item.kode_reservasi}`}
                            className="h-4 w-4"
                          />
                        </label>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-heading">{item.nama_peminjam}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {item.nomor_induk} · {item.keterangan_warga}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">{item.judul_buku}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {item.kode_barcode || item.kode_reservasi}
                        </div>
                      </td>
                      <td className="px-4 py-3">{formatTanggal(item.waktu_tenggat)}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="text-[11px]">Diajukan</Badge>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Aksi pengajuan ${item.kode_reservasi}`}
                              className="h-11 w-11"
                            >
                              <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setDetailTarget({ jenis: "pengajuan", row: item })}>
                              <Eye aria-hidden="true" className="mr-2 h-4 w-4" />
                              Lihat detail
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => setPenolakanTarget({ ids: [item.id], row: item })}
                              className="text-destructive focus:text-destructive"
                            >
                              <XCircle aria-hidden="true" className="mr-2 h-4 w-4" />
                              Tolak pengajuan
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationControls
              page={pagePengajuan}
              totalPages={totalPagesPengajuan}
              total={totalPengajuan}
              limit={25}
              itemCount={pengajuan.length}
              label="Halaman pengajuan peminjaman"
              onPageChange={(nextPage) => {
                setSelectedPengajuanIds(new Set());
                setPagePengajuan(nextPage);
              }}
            />
          </section>
        )}

        {tampilkanPinjaman && (
          <section className="mt-6 space-y-3" aria-labelledby="judul-daftar-pinjaman">
            {tampilkanPengajuan && <div className="border-t border-border" />}
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <h2 id="judul-daftar-pinjaman" className="text-base font-semibold text-heading">
                Daftar Peminjaman
              </h2>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {totalPinjaman.toLocaleString("id-ID")} peminjaman
              </p>
            </div>
            <BulkActionToolbar
              count={selectedIds.size}
              noun="peminjaman"
              onExport={exportSelected}
              onClear={() => setSelectedIds(new Set())}
            />
            <div
              role="region"
              aria-label="Tabel daftar peminjaman"
              tabIndex={0}
              aria-busy={isLoading}
              className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <table className="w-full border-collapse text-left text-xs">
                <caption className="sr-only">Daftar peminjaman buku warga</caption>
                <thead className="border-b border-border bg-muted/60 font-semibold text-muted-foreground">
                  <tr>
                    <th className="w-12 px-2 py-3">
                      <label className="inline-flex min-h-11 min-w-11 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleAll}
                          aria-label="Pilih semua peminjaman yang ditampilkan"
                          className="h-4 w-4"
                        />
                      </label>
                    </th>
                    <th className="px-4 py-3">Peminjam</th>
                    <th className="px-4 py-3">Buku &amp; barcode</th>
                    <th className="px-4 py-3">Tgl pinjam</th>
                    <th className="px-4 py-3">Jatuh tempo</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoading ? (
                    <tr><td colSpan={7} className="py-8 text-center text-muted-foreground">Memuat daftar peminjaman...</td></tr>
                  ) : loadError ? (
                    <tr><td colSpan={7} className="py-8 text-center text-destructive">{loadError}</td></tr>
                  ) : pinjaman.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-muted-foreground">
                        {search.trim() || statusFilter !== "semua"
                          ? "Tidak ada peminjaman yang sesuai dengan filter ini."
                          : "Belum ada data peminjaman."}
                      </td>
                    </tr>
                  ) : pinjaman.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/40">
                      <td className="px-2 py-2">
                        <label className="inline-flex min-h-11 min-w-11 items-center justify-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(item.id)}
                            onChange={() => toggleSelected(item.id)}
                            aria-label={`Pilih peminjaman ${item.nama_peminjam}`}
                            className="h-4 w-4"
                          />
                        </label>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-heading">{item.nama_peminjam}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {item.nomor_induk} · {item.keterangan_warga}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">{item.judul_buku}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">{item.kode_barcode}</div>
                      </td>
                      <td className="px-4 py-3">{new Date(item.tanggal_pinjam).toLocaleDateString("id-ID")}</td>
                      <td className="px-4 py-3">{new Date(item.tanggal_jatuh_tempo).toLocaleDateString("id-ID")}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            item.status === "terlambat"
                              ? "destructive"
                              : item.status === "selesai"
                                ? "secondary"
                                : "outline"
                          }
                          className="capitalize text-[11px]"
                        >
                          {item.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Aksi peminjaman ${item.nama_peminjam}`}
                              className="h-11 w-11"
                            >
                              <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setDetailTarget({ jenis: "pinjaman", row: item })}>
                              <Eye aria-hidden="true" className="mr-2 h-4 w-4" />
                              Lihat detail
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationControls
              page={pagePinjaman}
              totalPages={totalPagesPinjaman}
              total={totalPinjaman}
              limit={25}
              itemCount={pinjaman.length}
              label="Halaman daftar peminjaman"
              onPageChange={(nextPage) => {
                setSelectedIds(new Set());
                setPagePinjaman(nextPage);
              }}
            />
          </section>
        )}
      </div>

      <DialogDetailBaris
        open={Boolean(detailTarget)}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
        title={detailTarget?.jenis === "pengajuan" ? "Detail pengajuan peminjaman" : "Detail peminjaman"}
        description={detailTarget?.row.judul_buku}
        fields={detailFields}
      />
      <DialogPenolakanReservasi
        open={Boolean(penolakanTarget)}
        onOpenChange={(open) => {
          if (!open) setPenolakanTarget(null);
        }}
        jenis="pengajuan"
        jumlah={penolakanTarget?.ids.length ?? 0}
        namaWarga={penolakanTarget?.row?.nama_peminjam}
        judulBuku={penolakanTarget?.row?.judul_buku}
        kode={penolakanTarget?.row?.kode_reservasi}
        onConfirm={handleConfirmReject}
      />
    </div>
  );
}

export default function DaftarPeminjamanPage() {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-9 w-56 animate-pulse rounded-lg bg-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <DaftarPeminjamanContent />
    </React.Suspense>
  );
}
