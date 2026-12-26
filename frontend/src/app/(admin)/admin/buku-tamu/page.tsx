"use client";

import * as React from "react";
import {
  UserCheck,
  ScanLine,
  Search,
  Users,
  CalendarDays,
  UserPlus,
  MoreHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BulkActionToolbar } from "@/components/admin/bulk-action-toolbar";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import { jamDanTanggalWib } from "@/lib/kalender-operasional";
import { cn } from "@/lib/utils";

interface KunjunganRow {
  id: string;
  metode: "kartu" | "manual";
  sesi_kunjungan: "pagi" | "siang";
  waktu_kunjungan: string;
  dibatalkan_pada: string | null;
  dibatalkan_oleh_nama: string | null;
  pengguna_id: string;
  nama_lengkap: string;
  nomor_induk: string;
  keterangan_warga: string;
  admin_nama: string;
}

interface MemberCandidate {
  id: string;
  nomor_induk: string;
  nama_lengkap: string;
  keterangan_warga: string;
  status_blokir: string;
}

export default function BukuTamuPage() {
  const scannerInputRef = React.useRef<HTMLInputElement | null>(null);
  const lastScanRef = React.useRef<{ code: string; at: number } | null>(null);
  const { toast } = useToast();

  const [scanInput, setScanInput] = React.useState("");
  const [isScanning, setIsScanning] = React.useState(false);

  const [manualQuery, setManualQuery] = React.useState("");
  const [selectedMember, setSelectedMember] = React.useState<MemberCandidate | null>(null);
  const [manualSearch, setManualSearch] = React.useState<{
    query: string;
    status: "loading" | "complete" | "error";
    results: MemberCandidate[];
  } | null>(null);
  const currentManualSearch =
    manualSearch?.query === manualQuery.trim() ? manualSearch : null;
  const manualResults = currentManualSearch?.results ?? [];
  const isSearchingMember = currentManualSearch?.status === "loading";
  const manualSearchComplete =
    currentManualSearch?.status === "complete" ||
    currentManualSearch?.status === "error";
  const manualSearchError = currentManualSearch?.status === "error";
  const [isSubmittingManual, setIsSubmittingManual] = React.useState(false);

  // History & summary state
  const [rows, setRows] = React.useState<KunjunganRow[]>([]);
  const [summary, setSummary] = React.useState({
    kunjungan_hari_ini: 0,
    pengunjung_unik_hari_ini: 0,
    total_periode: 0,
  });
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [historyQuery, setHistoryQuery] = React.useState("");
  const [dari, setDari] = React.useState("");
  const [sampai, setSampai] = React.useState("");
  const [historyStatus, setHistoryStatus] = React.useState<{
    key: string;
    status: "success" | "error";
  } | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [kunjunganUntukDibatalkan, setKunjunganUntukDibatalkan] =
    React.useState<KunjunganRow | null>(null);
  const [isCancellingVisit, setIsCancellingVisit] = React.useState(false);

  const historyKey = new URLSearchParams({
    page: String(page),
    limit: "25",
    ...(historyQuery.trim() ? { q: historyQuery.trim() } : {}),
    ...(dari ? { dari } : {}),
    ...(sampai ? { sampai } : {}),
  }).toString();
  const requestHistory = React.useCallback(
    async (key: string, signal?: AbortSignal) => {
      const res = await fetch(`/api/v1/admin/buku-tamu?${key}`, {
        cache: "no-store",
        signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    []
  );
  const loadHistory = React.useCallback(
    async (targetPage = page) => {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: "25",
      });
      if (historyQuery.trim()) params.set("q", historyQuery.trim());
      if (dari) params.set("dari", dari);
      if (sampai) params.set("sampai", sampai);

      const key = params.toString();
      try {
        const json = await requestHistory(key);
        setRows(Array.isArray(json.data) ? json.data : []);
        if (json.summary) setSummary(json.summary);
        setTotalPages(json.pagination?.total_pages ?? 1);
        setHistoryStatus({ key, status: "success" });
      } catch (error) {
        console.error("Pemuatan riwayat Buku Tamu gagal:", error);
        setHistoryStatus({ key, status: "error" });
        toast({ message: "Gagal memuat riwayat kunjungan.", variant: "error" });
      }
    },
    [page, historyQuery, dari, sampai, requestHistory, toast]
  );
  React.useEffect(() => {
    const controller = new AbortController();
    void requestHistory(historyKey, controller.signal)
      .then((json) => {
        if (controller.signal.aborted) return;
        setRows(Array.isArray(json.data) ? json.data : []);
        if (json.summary) setSummary(json.summary);
        setTotalPages(json.pagination?.total_pages ?? 1);
        setHistoryStatus({ key: historyKey, status: "success" });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Pemuatan riwayat Buku Tamu gagal:", error);
        setHistoryStatus({ key: historyKey, status: "error" });
        toast({ message: "Gagal memuat riwayat kunjungan.", variant: "error" });
      });
    return () => controller.abort();
  }, [historyKey, requestHistory, toast]);

  const currentHistoryStatus =
    historyStatus?.key === historyKey ? historyStatus.status : null;
  const isLoadingHistory = currentHistoryStatus === null;
  const historyError = currentHistoryStatus === "error";

  React.useEffect(() => {
    scannerInputRef.current?.focus();
  }, []);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["buku_tamu", "kalender_operasional"],
    onSync: () => {
      loadHistory(page);
    },
  });

  const handleCardScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = scanInput.trim();
    if (!code || isScanning) return;

    // Debounce frontend terhadap pantulan scanner identik (< 2.5 detik)
    const now = Date.now();
    if (
      lastScanRef.current &&
      lastScanRef.current.code.toLowerCase() === code.toLowerCase() &&
      now - lastScanRef.current.at < 2500
    ) {
      setScanInput("");
      scannerInputRef.current?.focus();
      return;
    }

    lastScanRef.current = { code, at: now };
    setIsScanning(true);

    try {
      const res = await fetch("/api/v1/admin/buku-tamu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metode: "kartu", identifier: code }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast({ message: json?.detail || "Kartu anggota tidak dikenali.", variant: "error" });
        return;
      }

      if (json.deduplicated) {
        toast({ message: json.message || "Pemindaian ganda diabaikan.", variant: "warning" });
      } else {
        toast({
          message: `Kunjungan ${json.data.nama_lengkap} (${json.data.nomor_induk}) berhasil dicatat.`,
          variant: "success",
        });
        await loadHistory(1);
        setPage(1);
      }
    } catch (error) {
      console.error("Pencatatan kunjungan melalui kartu gagal:", error);
      toast({ message: "Gagal terhubung ke server saat mencatat kunjungan.", variant: "error" });
    } finally {
      setScanInput("");
      setIsScanning(false);
      scannerInputRef.current?.focus();
    }
  };

  // Pencarian anggota terdaftar untuk Input Manual
  React.useEffect(() => {
    const q = manualQuery.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setManualSearch({ query: q, status: "loading", results: [] });
      try {
        const res = await fetch(
          `/api/v1/admin/buku-tamu?search_anggota=${encodeURIComponent(q)}`,
          { cache: "no-store" }
        );
        if (res.ok && !cancelled) {
          const json = await res.json();
          setManualSearch({
            query: q,
            status: "complete",
            results: Array.isArray(json.anggota) ? json.anggota : [],
          });
        } else if (!res.ok && !cancelled) {
          setManualSearch({ query: q, status: "error", results: [] });
          toast({ message: "Gagal mencari anggota.", variant: "error" });
        }
      } catch (error) {
        if (!cancelled) {
          setManualSearch({ query: q, status: "error", results: [] });
          console.error("Pencarian anggota Buku Tamu gagal:", error);
          toast({ message: "Gagal terhubung ke server saat mencari anggota.", variant: "error" });
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [manualQuery, toast]);

  const handleManualSubmit = async () => {
    if (!selectedMember || isSubmittingManual) return;
    setIsSubmittingManual(true);
    try {
      const res = await fetch("/api/v1/admin/buku-tamu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metode: "manual", pengguna_id: selectedMember.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: json?.detail || "Gagal mencatat kunjungan manual.", variant: "error" });
        return;
      }

      toast({
        message: json.deduplicated
          ? json.message
          : `Kunjungan ${selectedMember.nama_lengkap} (${selectedMember.nomor_induk}) berhasil dicatat.`,
        variant: json.deduplicated ? "warning" : "success",
      });
      setSelectedMember(null);
      setManualQuery("");
      await loadHistory(1);
      setPage(1);
    } catch (error) {
      console.error("Pencatatan kunjungan manual gagal:", error);
      toast({ message: "Gagal terhubung ke server saat mencatat kunjungan.", variant: "error" });
    } finally {
      setIsSubmittingManual(false);
    }
  };

  const handleCancelVisit = async () => {
    if (!kunjunganUntukDibatalkan || isCancellingVisit) return;
    setIsCancellingVisit(true);
    try {
      const res = await fetch(
        `/api/v1/admin/kalender-operasional/kunjungan/${kunjunganUntukDibatalkan.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "batalkan" }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.detail || "Gagal membatalkan catatan kunjungan.");
      }
      toast({ message: "Catatan kunjungan berhasil dibatalkan.", variant: "success" });
      setKunjunganUntukDibatalkan(null);
      await loadHistory(page);
    } catch (error) {
      console.error("Pembatalan kunjungan Buku Tamu gagal:", error);
      toast({
        message:
          error instanceof Error
            ? error.message
            : "Gagal membatalkan catatan kunjungan.",
        variant: "error",
      });
    } finally {
      setIsCancellingVisit(false);
    }
  };

  const allSelected = rows.length > 0 && rows.every((row) => selectedIds.has(row.id));
  const toggleSelected = (id: string) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelectedIds((current) => {
    const next = new Set(current);
    if (allSelected) rows.forEach((row) => next.delete(row.id));
    else rows.forEach((row) => next.add(row.id));
    return next;
  });
  const exportSelected = () => {
    const selectedRows = rows.filter((row) => selectedIds.has(row.id));
    const csv = [["anggota", "nomor_induk", "kelas", "waktu", "sesi", "metode", "status", "admin"].join(","), ...selectedRows.map((row) =>
      [row.nama_lengkap, row.nomor_induk, row.keterangan_warga, row.waktu_kunjungan, row.sesi_kunjungan, row.metode, row.dibatalkan_pada ? "dibatalkan" : "sah", row.admin_nama]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")
    )].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "kunjungan-terpilih.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <UserCheck className="h-7 w-7 text-primary" />
          <span>Buku Tamu Perpustakaan</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          Catat kunjungan anggota terdaftar melalui pemindaian kartu anggota atau pencarian manual.
        </p>
      </div>

      {/* A. Ringkasan Kunjungan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5 text-primary" />
            <span>Kunjungan Hari Ini</span>
          </div>
          <div className="text-2xl font-extrabold text-heading">
            {summary.kunjungan_hari_ini}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Users className="h-3.5 w-3.5 text-primary" />
            <span>Pengunjung Unik Hari Ini</span>
          </div>
          <div className="text-2xl font-extrabold text-primary">
            {summary.pengunjung_unik_hari_ini}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <UserCheck className="h-3.5 w-3.5 text-primary" />
            <span>Total Sesuai Filter</span>
          </div>
          <div className="text-2xl font-extrabold text-heading">
            {summary.total_periode}
          </div>
        </div>
      </div>

      <section
        aria-labelledby="pencatatan-kunjungan"
        className="rounded-xl border border-border bg-card p-4 sm:p-5"
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)] lg:gap-8">
          <div className="space-y-3">
            <div>
              <h2 id="pencatatan-kunjungan" className="text-base font-bold text-heading">
                Pencatatan Kunjungan
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Kunjungan tercatat otomatis setelah pembaca kartu mengirim Enter.
              </p>
            </div>
            <form
              onSubmit={handleCardScanSubmit}
              className="space-y-2"
              aria-labelledby="label-kartu-anggota"
            >
              <label
                id="label-kartu-anggota"
                htmlFor="scanner-kartu-anggota"
                className="block text-xs font-semibold text-heading"
              >
                Pindai kartu anggota atau masukkan nomor induk
              </label>
              <div className="relative">
                <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <input
                  ref={scannerInputRef}
                  id="scanner-kartu-anggota"
                  name="identifier"
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault();
                  }}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  disabled={isScanning}
                  aria-describedby="petunjuk-kartu-anggota"
                  placeholder="Pindai kartu atau ketik nomor induk"
                  className="min-h-12 w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2.5 text-base font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
              <p id="petunjuk-kartu-anggota" className="text-xs text-muted-foreground">
                Reader USB HID mengirim Enter setelah membaca kartu. Pastikan fokus berada di kolom ini.
              </p>
            </form>
          </div>

          <div className="space-y-3 border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-heading">Pencatatan Manual</h2>
            </div>
            <div className="relative">
              <label
                htmlFor="cari-anggota-manual"
                className="mb-1.5 block text-xs font-semibold text-heading"
              >
                Cari anggota terdaftar
              </label>
              <Search className="absolute left-3 top-[2.35rem] h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <input
                id="cari-anggota-manual"
                name="cari_anggota"
                type="search"
                value={manualQuery}
                onChange={(event) => {
                  setManualQuery(event.target.value);
                  setSelectedMember(null);
                }}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Cari nama atau nomor induk"
                className="min-h-12 w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2.5 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>

            {isSearchingMember && (
              <p role="status" className="text-xs text-muted-foreground">
                Mencari anggota terdaftar...
              </p>
            )}

            {manualSearchError && !isSearchingMember && (
              <p role="alert" className="text-xs text-danger-fg">
                Pencarian gagal. Coba lagi.
              </p>
            )}

            {manualSearchComplete && !manualSearchError && !selectedMember && manualResults.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Tidak ada anggota yang cocok.
              </p>
            )}

            {manualResults.length > 0 && !selectedMember && (
              <div className="divide-y divide-border rounded-lg border border-border max-h-60 overflow-y-auto">
                {manualResults.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMember(m)}
                    className="w-full flex min-h-12 items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                  >
                    <span>
                      <span className="block font-semibold text-heading">{m.nama_lengkap}</span>
                      <span className="text-muted-foreground">
                        {m.nomor_induk} · {m.keterangan_warga}
                      </span>
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      Pilih
                    </Badge>
                  </button>
                ))}
              </div>
            )}

            {selectedMember && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary-soft/30 p-3.5 text-xs">
                <div>
                  <div className="font-bold text-heading">{selectedMember.nama_lengkap}</div>
                  <div className="text-muted-foreground">
                    {selectedMember.nomor_induk} · {selectedMember.keterangan_warga}
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={handleManualSubmit}
                  disabled={isSubmittingManual}
                  className="min-h-11"
                >
                  {isSubmittingManual ? "Mencatat..." : "Catat Kunjungan"}
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* D. Riwayat Kunjungan (Server-Side Pagination) */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={historyQuery}
              onChange={(e) => {
                setHistoryQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, nomor induk, atau kelas..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label htmlFor="tamu-dari" className="block text-[11px] text-muted-foreground mb-1">
                Dari
              </label>
              <input
                id="tamu-dari"
                type="date"
                value={dari}
                onChange={(e) => {
                  setDari(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="tamu-sampai" className="block text-[11px] text-muted-foreground mb-1">
                Sampai
              </label>
              <input
                id="tamu-sampai"
                type="date"
                value={sampai}
                onChange={(e) => {
                  setSampai(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        </div>

        <BulkActionToolbar count={selectedIds.size} noun="kunjungan" onExport={exportSelected} onClear={() => setSelectedIds(new Set())} />
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="w-10 py-3 px-4"><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Pilih semua kunjungan yang ditampilkan" className="h-4 w-4" /></th>
                <th className="py-3 px-4">Anggota</th>
                <th className="py-3 px-4">Kelas / Jabatan</th>
                <th className="py-3 px-4">Waktu Kunjungan</th>
                <th className="py-3 px-4">Metode</th>
                <th className="py-3 px-4">Admin Pencatat</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoadingHistory ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    Memuat riwayat kunjungan...
                  </td>
                </tr>
              ) : historyError ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-danger-fg">
                    Riwayat kunjungan gagal dimuat. Coba ubah filter atau muat ulang halaman.
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    Belum ada catatan kunjungan untuk filter ini.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr
                    key={r.id}
                    className={cn(
                      "hover:bg-muted/40",
                      r.dibatalkan_pada && "bg-muted/30"
                    )}
                  >
                    <td className="py-3 px-4"><input type="checkbox" checked={selectedIds.has(r.id)} onChange={() => toggleSelected(r.id)} aria-label={`Pilih kunjungan ${r.nama_lengkap}`} className="h-4 w-4" /></td>
                    <td className="py-3 px-4">
                      <div
                        className={cn(
                          "font-semibold text-heading",
                          r.dibatalkan_pada && "line-through"
                        )}
                      >
                        {r.nama_lengkap}
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {r.nomor_induk}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">{r.keterangan_warga}</td>
                    <td className="py-3 px-4">
                      <div>{jamDanTanggalWib(new Date(r.waktu_kunjungan))}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="text-[10px]">
                          Sesi {r.sesi_kunjungan}
                        </Badge>
                        {r.dibatalkan_pada && (
                          <Badge variant="outline" className="text-[10px]">
                            Dibatalkan
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="capitalize text-[10px]">
                        {r.metode}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">{r.admin_nama}</td>
                    <td className="py-3 px-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Aksi kunjungan ${r.nama_lengkap}`} className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => toggleSelected(r.id)}>Pilih kunjungan</DropdownMenuItem>
                          {!r.dibatalkan_pada && (
                            <DropdownMenuItem
                              onSelect={() => setKunjunganUntukDibatalkan(r)}
                            >
                              Batalkan catatan
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
            <span>
              Halaman <strong className="text-heading">{page}</strong> dari{" "}
              <strong className="text-heading">{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Sebelumnya
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(kunjunganUntukDibatalkan)}
        onOpenChange={(open) => !open && setKunjunganUntukDibatalkan(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan catatan kunjungan?</DialogTitle>
            <DialogDescription>
              Catatan {kunjunganUntukDibatalkan?.nama_lengkap} tetap tersimpan
              sebagai riwayat pembatalan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setKunjunganUntukDibatalkan(null)}
              disabled={isCancellingVisit}
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              onClick={handleCancelVisit}
              disabled={isCancellingVisit}
            >
              {isCancellingVisit ? "Membatalkan..." : "Batalkan catatan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
