"use client";

import * as React from "react";
import {
  UserCheck,
  ScanLine,
  Search,
  CheckCircle2,
  AlertCircle,
  Users,
  CalendarDays,
  UserPlus,
  MoreHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BulkActionToolbar } from "@/components/admin/bulk-action-toolbar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import { cn } from "@/lib/utils";

interface KunjunganRow {
  id: string;
  metode: "kartu" | "manual";
  waktu_kunjungan: string;
  pengguna_id: string;
  nama_lengkap: string;
  nomor_induk: string;
  kelas_atau_jabatan: string;
  admin_nama: string;
}

interface MemberCandidate {
  id: string;
  nomor_induk: string;
  nama_lengkap: string;
  kelas_atau_jabatan: string;
  status_blokir: string;
}

export default function BukuTamuPage() {
  const scannerInputRef = React.useRef<HTMLInputElement | null>(null);
  const lastScanRef = React.useRef<{ code: string; at: number } | null>(null);

  const [scanInput, setScanInput] = React.useState("");
  const [isScanning, setIsScanning] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "warning" | "error";
    message: string;
    member?: {
      nama_lengkap: string;
      nomor_induk: string;
      kelas_atau_jabatan: string;
      waktu_kunjungan: string;
    };
  } | null>(null);

  // Manual input state
  const [manualQuery, setManualQuery] = React.useState("");
  const [manualResults, setManualResults] = React.useState<MemberCandidate[]>([]);
  const [selectedMember, setSelectedMember] = React.useState<MemberCandidate | null>(null);
  const [isSearchingMember, setIsSearchingMember] = React.useState(false);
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
  const [isLoadingHistory, setIsLoadingHistory] = React.useState(true);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());

  const loadHistory = React.useCallback(
    async (targetPage = page) => {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: "25",
      });
      if (historyQuery.trim()) params.set("q", historyQuery.trim());
      if (dari) params.set("dari", dari);
      if (sampai) params.set("sampai", sampai);

      const res = await fetch(`/api/v1/admin/buku-tamu?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setRows(Array.isArray(json.data) ? json.data : []);
        if (json.summary) setSummary(json.summary);
        setTotalPages(json.pagination?.total_pages ?? 1);
      }
    },
    [page, historyQuery, dari, sampai]
  );

  React.useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (historyQuery.trim()) params.set("q", historyQuery.trim());
    if (dari) params.set("dari", dari);
    if (sampai) params.set("sampai", sampai);

    fetch(`/api/v1/admin/buku-tamu?${params.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json) return;
        setRows(Array.isArray(json.data) ? json.data : []);
        if (json.summary) setSummary(json.summary);
        setTotalPages(json.pagination?.total_pages ?? 1);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, historyQuery, dari, sampai]);

  React.useEffect(() => {
    scannerInputRef.current?.focus();
  }, []);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["buku_tamu"],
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
    setFeedback(null);

    try {
      const res = await fetch("/api/v1/admin/buku-tamu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metode: "kartu", identifier: code }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: json?.detail || "Kartu anggota tidak dikenali.",
        });
        return;
      }

      if (json.deduplicated) {
        setFeedback({
          type: "warning",
          message: json.message || "Pemindaian ganda diabaikan.",
          member: json.data,
        });
      } else {
        setFeedback({
          type: "success",
          message: `Kunjungan ${json.data.nama_lengkap} (${json.data.nomor_induk}) berhasil dicatat.`,
          member: json.data,
        });
        await loadHistory(1);
        setPage(1);
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Gagal terhubung ke server saat mencatat kunjungan.",
      });
    } finally {
      setScanInput("");
      setIsScanning(false);
      scannerInputRef.current?.focus();
    }
  };

  // Pencarian anggota terdaftar untuk Input Manual
  React.useEffect(() => {
    const q = manualQuery.trim();
    if (q.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingMember(true);
      try {
        const res = await fetch(
          `/api/v1/admin/buku-tamu?search_anggota=${encodeURIComponent(q)}`,
          { cache: "no-store" }
        );
        if (res.ok && !cancelled) {
          const json = await res.json();
          setManualResults(Array.isArray(json.anggota) ? json.anggota : []);
        }
      } finally {
        if (!cancelled) setIsSearchingMember(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [manualQuery]);

  const handleManualSubmit = async () => {
    if (!selectedMember || isSubmittingManual) return;
    setIsSubmittingManual(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/admin/buku-tamu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metode: "manual", pengguna_id: selectedMember.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: json?.detail || "Gagal mencatat kunjungan manual.",
        });
        return;
      }

      setFeedback({
        type: json.deduplicated ? "warning" : "success",
        message: json.deduplicated
          ? json.message
          : `Kunjungan manual ${selectedMember.nama_lengkap} (${selectedMember.nomor_induk}) berhasil dicatat.`,
        member: json.data,
      });
      setSelectedMember(null);
      setManualQuery("");
      setManualResults([]);
      await loadHistory(1);
      setPage(1);
    } finally {
      setIsSubmittingManual(false);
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
    const csv = [["anggota", "nomor_induk", "kelas", "waktu", "metode", "admin"].join(","), ...selectedRows.map((row) =>
      [row.nama_lengkap, row.nomor_induk, row.kelas_atau_jabatan, row.waktu_kunjungan, row.metode, row.admin_nama]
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

      {/* Feedback Pencatatan */}
      {feedback && (
        <div
          role="status"
          className={cn(
            "flex items-start gap-3 rounded-xl border p-4 text-xs sm:text-sm",
            feedback.type === "success"
              ? "border-success-fg/30 bg-success-bg text-success-fg"
              : feedback.type === "warning"
                ? "border-warning-fg/30 bg-warning-bg text-warning-fg"
                : "border-destructive/30 bg-danger-bg text-danger-fg"
          )}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <p className="font-semibold">{feedback.message}</p>
            {feedback.member && (
              <p className="text-xs opacity-90">
                {feedback.member.kelas_atau_jabatan} · Tercatat pukul{" "}
                {new Date(feedback.member.waktu_kunjungan).toLocaleTimeString("id-ID")} WIB
              </p>
            )}
          </div>
        </div>
      )}

      {/* B & C. Area Pemindaian Kartu & Input Manual */}
      <Tabs defaultValue="kartu" className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <TabsList>
          <TabsTrigger value="kartu" className="gap-1.5">
            <ScanLine className="h-4 w-4" />
            <span>Pindai Kartu Anggota</span>
          </TabsTrigger>
          <TabsTrigger value="manual" className="gap-1.5">
            <UserPlus className="h-4 w-4" />
            <span>Input Manual</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="kartu" className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-medium text-success-fg">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Status: Siap memindai kartu anggota (NFC/RFID/Barcode NIS)</span>
          </div>
          <form onSubmit={handleCardScanSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <label htmlFor="scanner-kartu-anggota" className="sr-only">
              Nomor Kartu Anggota atau NIS
            </label>
            <div className="relative flex-1">
              <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                ref={scannerInputRef}
                id="scanner-kartu-anggota"
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Tap kartu anggota atau pindai nomor induk, lalu tekan Enter..."
                autoComplete="off"
                disabled={isScanning}
                className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <Button type="submit" disabled={isScanning || !scanInput.trim()} className="min-h-[44px]">
              {isScanning ? "Mencatat..." : "Catat Kunjungan"}
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="manual" className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="cari-anggota-manual" className="block text-xs font-semibold text-heading">
              Cari Anggota Terdaftar (Nama atau Nomor Induk)
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                id="cari-anggota-manual"
                type="text"
                value={manualQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setManualQuery(val);
                  setSelectedMember(null);
                  if (val.trim().length < 2) setManualResults([]);
                }}
                placeholder="Ketik minimal 2 huruf nama atau nomor induk..."
                className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {isSearchingMember && (
            <p className="text-xs text-muted-foreground">Mencari anggota terdaftar...</p>
          )}

          {manualResults.length > 0 && !selectedMember && (
            <div className="divide-y divide-border rounded-lg border border-border max-h-60 overflow-y-auto">
              {manualResults.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMember(m)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-muted/50 cursor-pointer"
                >
                  <div>
                    <div className="font-semibold text-heading">{m.nama_lengkap}</div>
                    <div className="text-muted-foreground">
                      {m.nomor_induk} · {m.kelas_atau_jabatan}
                    </div>
                  </div>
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
                  {selectedMember.nomor_induk} · {selectedMember.kelas_atau_jabatan}
                </div>
              </div>
              <Button
                type="button"
                onClick={handleManualSubmit}
                disabled={isSubmittingManual}
                className="min-h-[44px]"
              >
                {isSubmittingManual ? "Menyimpan..." : "Catat Kunjungan"}
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>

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
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    Belum ada catatan kunjungan untuk filter ini.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4"><input type="checkbox" checked={selectedIds.has(r.id)} onChange={() => toggleSelected(r.id)} aria-label={`Pilih kunjungan ${r.nama_lengkap}`} className="h-4 w-4" /></td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-heading">{r.nama_lengkap}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {r.nomor_induk}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">{r.kelas_atau_jabatan}</td>
                    <td className="py-3 px-4">
                      {new Date(r.waktu_kunjungan).toLocaleString("id-ID")}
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
    </div>
  );
}
