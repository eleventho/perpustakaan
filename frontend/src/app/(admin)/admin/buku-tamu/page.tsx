"use client";

import * as React from "react";
import {
  UserCheck,
  Search,
  Users,
  CalendarDays,
  BookOpen,
  UserPlus,
  MoreHorizontal,
  Trash2,
  Download,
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
import {
  DialogDetailBaris,
  type DetailBarisField,
} from "@/components/admin/dialog-detail-baris";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import {
  jamDanTanggalWib,
  tanggalWibDariWaktu,
} from "@/lib/kalender-operasional";
import { useReaderFeedback } from "@/lib/use-reader-feedback";
import { useHidReader } from "@/lib/use-hid-reader";
import { normalisasi_uid_rfid } from "@/lib/uid-rfid";

interface KunjunganRow {
  id: string;
  metode: "kartu" | "manual";
  sesi_kunjungan: "pagi" | "siang";
  waktu_kunjungan: string;
  pengguna_id: string;
  nama_lengkap: string;
  nomor_induk: string;
  keterangan_warga: string;
  admin_nama: string;
}

interface KehadiranWarga {
  id: string;
  nomor_induk: string;
  nama_lengkap: string;
  keterangan_warga: string;
  hadir: boolean;
  sesi: { pagi: boolean; siang: boolean };
}

type KunjunganHarian = KunjunganRow;

interface MemberCandidate {
  id: string;
  nomor_induk: string;
  nama_lengkap: string;
  keterangan_warga: string;
  status_blokir: string;
}

export default function BukuTamuPage() {
  const lastScanRef = React.useRef<{ code: string; at: number } | null>(null);
  const { toast } = useToast();
  const {
    report: reportReader,
    dialog: readerDialog,
  } = useReaderFeedback();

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
  const [kehadiranWarga, setKehadiranWarga] = React.useState<KehadiranWarga[]>([]);
  const [kunjunganHarian, setKunjunganHarian] = React.useState<KunjunganHarian[]>([]);
  const [statusKehadiran, setStatusKehadiran] = React.useState<{
    permintaan: number;
    status: "loading" | "success" | "error";
  } | null>(null);
  const [tanggalHariIni] = React.useState(() =>
    tanggalWibDariWaktu(new Date())
  );
  const [muatUlangKehadiran, setMuatUlangKehadiran] = React.useState(0);
  const [queryKehadiran, setQueryKehadiran] = React.useState("");
  const [filterSesi, setFilterSesi] = React.useState<"semua" | "pagi" | "siang">("semua");
  const [summary, setSummary] = React.useState({
    kunjungan_hari_ini: 0,
    warga_ikut_literasi_hari_ini: 0,
    total_warga_hari_ini: 0,
  });
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [historyQuery, setHistoryQuery] = React.useState("");
  const [dari, setDari] = React.useState("");
  const [sampai, setSampai] = React.useState("");
  const [historyStatus, setHistoryStatus] = React.useState<{
    key: string;
    status: "loading" | "success" | "error";
  } | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [kunjunganUntukDihapus, setKunjunganUntukDihapus] = React.useState<{
    ids: string[];
    nama?: string;
  } | null>(null);
  const [detailKunjungan, setDetailKunjungan] = React.useState<{
    title: string;
    fields: DetailBarisField[];
  } | null>(null);
  const [isDeletingVisits, setIsDeletingVisits] = React.useState(false);

  const historyKey = new URLSearchParams({
    page: String(page),
    limit: "25",
    ...(historyQuery.trim() ? { q: historyQuery.trim() } : {}),
    ...(dari ? { dari } : {}),
    ...(sampai ? { sampai } : {}),
    ...(filterSesi === "semua" ? {} : { sesi_kunjungan: filterSesi }),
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
      if (filterSesi !== "semua") {
        params.set("sesi_kunjungan", filterSesi);
      }

      const key = params.toString();
      setHistoryStatus({ key, status: "loading" });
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
    [page, historyQuery, dari, sampai, filterSesi, requestHistory, toast]
  );
  const refreshKehadiran = React.useCallback(() => {
    setMuatUlangKehadiran((current) => current + 1);
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    void fetch(
      `/api/v1/admin/kalender-operasional?${new URLSearchParams({ tanggal: tanggalHariIni })}`,
      { cache: "no-store", signal: controller.signal }
    )
      .then(async (response) => {
        const json = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(json?.warga) || !Array.isArray(json?.kunjungan)) {
          throw new Error(json?.detail || "Gagal memuat kehadiran hari ini.");
        }
        if (controller.signal.aborted) return;
        setKehadiranWarga(json.warga);
        setKunjunganHarian(json.kunjungan);
        setStatusKehadiran({
          permintaan: muatUlangKehadiran,
          status: "success",
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Pemuatan kehadiran Buku Tamu gagal:", error);
        setStatusKehadiran({
          permintaan: muatUlangKehadiran,
          status: "error",
        });
        toast({ message: "Gagal memuat kehadiran hari ini.", variant: "error" });
      });
    return () => controller.abort();
  }, [tanggalHariIni, muatUlangKehadiran, toast]);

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
  const isLoadingHistory =
    currentHistoryStatus === null || currentHistoryStatus === "loading";
  const historyError = currentHistoryStatus === "error";
  const tampilkanNilaiRingkasan = (nilai: number) => {
    if (currentHistoryStatus === "success") return nilai;
    if (!isLoadingHistory) return "Gagal";

    return (
      <span
        aria-hidden="true"
        className="inline-block h-5 w-5 rounded-full border-2 border-primary border-t-transparent motion-safe:animate-spin motion-reduce:animate-none"
      />
    );
  };

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["buku_tamu", "kalender_operasional"],
    onSync: () => {
      loadHistory(page);
      refreshKehadiran();
    },
  });

  const prosesPemindaianKartu = React.useCallback(async (code: string) => {
    const now = Date.now();
    if (
      lastScanRef.current &&
      lastScanRef.current.code.toLowerCase() === code.toLowerCase() &&
      now - lastScanRef.current.at < 2500
    ) {
      toast({ message: "Pemindaian kartu berulang diabaikan.", variant: "warning" });
      return;
    }

    const res = await fetch("/api/v1/admin/buku-tamu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ metode: "kartu", identifier: code }),
    });
    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      const pesan = json?.detail || "Kartu anggota tidak dikenali.";
      reportReader(pesan, "error", {
        title: "Pembacaan kartu gagal",
        reader: "RFID",
        value: code,
        status: json?.code || "Tidak terdaftar",
        detail: pesan,
      });
      return;
    }

    lastScanRef.current = { code, at: Date.now() };
    if (json.deduplicated) {
      const pesan = json.message || "Pemindaian ganda diabaikan.";
      reportReader(pesan, "warning", {
        title: "Kunjungan sudah tercatat",
        reader: "RFID",
        value: code,
        status: "Duplikat",
        detail: pesan,
      });
      return;
    }

    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(42);
    }

    const pesan = `Kunjungan ${json.data.nama_lengkap} (${json.data.nomor_induk}) berhasil dicatat.`;
    reportReader(pesan, "success", {
      title: "Kunjungan berhasil dicatat",
      reader: "RFID",
      value: code,
      status: "Terdaftar",
      detail: `${json.data.nama_lengkap} (${json.data.nomor_induk})`,
    });
    await loadHistory(1);
    refreshKehadiran();
    setPage(1);
  }, [loadHistory, refreshKehadiran, reportReader, toast]);

  const handleCardScan = React.useCallback(async (code: string) => {
    try {
      const uid = normalisasi_uid_rfid(code);
      if (!uid) {
        reportReader("Format kartu RFID tidak dikenali.", "error", {
          title: "Format kartu tidak dikenal",
          reader: "RFID",
          value: code,
          status: "Format tidak valid",
          detail: "Reader harus mengirim UID RFID berupa 4–10 byte heksadesimal.",
        });
        return;
      }
      await prosesPemindaianKartu(uid);
    } catch (error) {
      console.error("Pencatatan kunjungan melalui kartu gagal:", error);
      reportReader(
        "Gagal terhubung ke server saat mencatat kunjungan.",
        "error",
        {
          title: "Kunjungan gagal diproses",
          reader: "RFID",
          value: code,
          status: "Kesalahan koneksi",
          detail: "Periksa koneksi lalu pindai kartu kembali.",
        }
      );
    }
  }, [prosesPemindaianKartu, reportReader]);

  useHidReader({ enabled: true, onRead: handleCardScan });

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
      refreshKehadiran();
      setPage(1);
    } catch (error) {
      console.error("Pencatatan kunjungan manual gagal:", error);
      toast({ message: "Gagal terhubung ke server saat mencatat kunjungan.", variant: "error" });
    } finally {
      setIsSubmittingManual(false);
    }
  };

  const kunjunganPerWarga = React.useMemo(() => {
    const hasil = new Map<string, KunjunganHarian[]>();
    for (const kunjungan of kunjunganHarian) {
      const daftar = hasil.get(kunjungan.pengguna_id) ?? [];
      daftar.push(kunjungan);
      hasil.set(kunjungan.pengguna_id, daftar);
    }
    return hasil;
  }, [kunjunganHarian]);
  const kehadiranSesuaiFilter = (warga: KehadiranWarga) =>
    filterSesi === "semua" ? warga.hadir : warga.sesi[filterSesi];
  const wargaHarianTerfilter = React.useMemo(() => {
    const query = queryKehadiran.trim().toLocaleLowerCase("id-ID");
    if (!query) return kehadiranWarga;
    return kehadiranWarga.filter((warga) =>
      [warga.nama_lengkap, warga.nomor_induk, warga.keterangan_warga]
        .some((nilai) => nilai.toLocaleLowerCase("id-ID").includes(query))
    );
  }, [kehadiranWarga, queryKehadiran]);
  const kunjunganTerpilihPerWarga = (penggunaId: string) => {
    const daftar = kunjunganPerWarga.get(penggunaId) ?? [];
    return filterSesi === "semua"
      ? daftar
      : daftar.filter((kunjungan) => kunjungan.sesi_kunjungan === filterSesi);
  };
  const selectableVisitIds = wargaHarianTerfilter.flatMap((warga) =>
    kunjunganTerpilihPerWarga(warga.id).map((kunjungan) => kunjungan.id)
  );
  const allSelected =
    selectableVisitIds.length > 0 &&
    selectableVisitIds.every((id) => selectedIds.has(id));
  const statusKehadiranTerkini =
    statusKehadiran?.permintaan === muatUlangKehadiran
      ? statusKehadiran.status
      : "loading";

  const handleDeleteVisits = async () => {
    if (!kunjunganUntukDihapus || isDeletingVisits) return;
    setIsDeletingVisits(true);
    try {
      const res = await fetch("/api/v1/admin/kalender-operasional/kunjungan", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kunjungan_ids: kunjunganUntukDihapus.ids,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.detail || "Gagal menghapus catatan kunjungan.");
      }
      toast({
        message: `${Number(json.kunjungan_dihapus) || kunjunganUntukDihapus.ids.length} catatan kunjungan berhasil dihapus.`,
        variant: "success",
      });
      setKunjunganUntukDihapus(null);
      setSelectedIds(new Set());
      refreshKehadiran();
      await loadHistory(page);
    } catch (error) {
      console.error("Penghapusan kunjungan Buku Tamu gagal:", error);
      toast({
        message:
          error instanceof Error
            ? error.message
            : "Gagal menghapus catatan kunjungan.",
        variant: "error",
      });
    } finally {
      setIsDeletingVisits(false);
    }
  };

  const toggleWargaVisits = (ids: string[]) => setSelectedIds((current) => {
    const next = new Set(current);
    if (ids.every((id) => next.has(id))) ids.forEach((id) => next.delete(id));
    else ids.forEach((id) => next.add(id));
    return next;
  });
  const toggleAll = () => setSelectedIds((current) => {
    const next = new Set(current);
    if (allSelected) selectableVisitIds.forEach((id) => next.delete(id));
    else selectableVisitIds.forEach((id) => next.add(id));
    return next;
  });
  const exportSelected = () => {
    const selectedRows = kunjunganHarian.filter((row) => selectedIds.has(row.id));
    const csv = [["anggota", "nomor_induk", "kelas", "waktu", "sesi", "metode", "admin"].join(","), ...selectedRows.map((row) =>
      [row.nama_lengkap, row.nomor_induk, row.keterangan_warga, row.waktu_kunjungan, row.sesi_kunjungan, row.metode, row.admin_nama]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")
    )].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "kunjungan-terpilih.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const tampilkanDetailWarga = (warga: KehadiranWarga) => {
    const semuaKunjungan = kunjunganPerWarga.get(warga.id) ?? [];
    setDetailKunjungan({
      title: `Detail kunjungan ${warga.nama_lengkap}`,
      fields: [
        { label: "Nomor induk", value: warga.nomor_induk },
        { label: "Kelas / Jabatan", value: warga.keterangan_warga },
        {
          label:
            filterSesi === "semua"
              ? "Kehadiran hari ini"
              : `Kehadiran sesi ${filterSesi}`,
          value: kehadiranSesuaiFilter(warga) ? "Hadir" : "Tidak hadir",
        },
        {
          label: "Catatan kunjungan",
          value: semuaKunjungan.length
            ? semuaKunjungan
                .map((item) => `${item.sesi_kunjungan}, ${item.metode}, ${jamDanTanggalWib(new Date(item.waktu_kunjungan))}, dicatat oleh ${item.admin_nama}`)
                .join("; ")
            : "-",
        },
      ],
    });
  };
  const tampilkanDetailRiwayat = (kunjungan: KunjunganRow) => {
    setDetailKunjungan({
      title: `Detail kunjungan ${kunjungan.nama_lengkap}`,
      fields: [
        { label: "Nomor induk", value: kunjungan.nomor_induk },
        { label: "Kelas / Jabatan", value: kunjungan.keterangan_warga },
        { label: "Sesi", value: kunjungan.sesi_kunjungan },
        { label: "Metode", value: kunjungan.metode },
        {
          label: "Waktu kunjungan",
          value: jamDanTanggalWib(new Date(kunjungan.waktu_kunjungan)),
        },
        { label: "Admin pencatat", value: kunjungan.admin_nama },
      ],
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <UserCheck className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          Buku Tamu
        </h1>
      </div>

      {isLoadingHistory && (
        <progress
          aria-label="Memuat ringkasan Buku Tamu"
          className="sr-only"
        />
      )}
      <div
        aria-busy={isLoadingHistory}
        className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-3"
      >
        <article className="flex items-center justify-between gap-3 bg-card p-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <h2 className="text-xs font-semibold text-muted-foreground">Kunjungan hari ini</h2>
          </div>
          <p className="text-xl font-bold text-heading">
            {tampilkanNilaiRingkasan(summary.kunjungan_hari_ini)}
          </p>
        </article>
        <article className="flex items-center justify-between gap-3 bg-card p-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <BookOpen className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <h2 className="text-xs font-semibold text-muted-foreground">
              Peserta Pekan Literasi hari ini
            </h2>
          </div>
          <p className="text-xl font-bold text-primary">
            {tampilkanNilaiRingkasan(summary.warga_ikut_literasi_hari_ini)}
          </p>
        </article>
        <article className="flex items-center justify-between gap-3 bg-card p-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <h2 className="text-xs font-semibold text-muted-foreground">Total warga</h2>
          </div>
          <p className="text-xl font-bold text-heading">
            {tampilkanNilaiRingkasan(summary.total_warga_hari_ini)}
          </p>
        </article>
      </div>

      <section className="space-y-4">
        <div className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-heading">Catat manual</h2>
          </div>
          <div className="relative">
            <label
              htmlFor="cari-anggota-manual"
              className="mb-1.5 block text-xs font-semibold text-heading"
            >
              Cari warga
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
              placeholder="Nama atau nomor induk"
              className="min-h-12 w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>

          {isSearchingMember && (
            <p role="status" className="text-xs text-muted-foreground">
              Mencari warga...
            </p>
          )}

          {manualSearchError && !isSearchingMember && (
            <p role="alert" className="text-xs text-danger-fg">
              Pencarian gagal. Coba lagi.
            </p>
          )}

          {manualSearchComplete && !manualSearchError && !selectedMember && manualResults.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Tidak ada warga yang cocok.
            </p>
          )}

          {manualResults.length > 0 && !selectedMember && (
            <div className="max-h-60 overflow-y-auto rounded-lg border border-border">
              {manualResults.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMember(m)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-border px-3.5 py-2.5 text-left text-xs last:border-b-0 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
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
            <div className="flex flex-col justify-between gap-3 rounded-lg border border-primary/30 bg-primary-soft/30 p-3.5 text-xs sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="font-bold text-heading">{selectedMember.nama_lengkap}</div>
                <div className="text-muted-foreground">
                  {selectedMember.nomor_induk} · {selectedMember.keterangan_warga}
                </div>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <Button
                  type="button"
                  onClick={handleManualSubmit}
                  disabled={isSubmittingManual}
                  className="min-h-11"
                >
                  {isSubmittingManual ? "Mencatat..." : "Catat Kunjungan"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section
        aria-labelledby="kehadiran-hari-ini"
        className="space-y-4 rounded-xl border border-border bg-card p-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="kehadiran-hari-ini" className="text-base font-bold text-heading">
              Kehadiran hari ini
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {filterSesi === "semua"
                ? "Hadir jika tercatat pada sesi pagi atau siang."
                : `Status hadir mengikuti kunjungan sesi ${filterSesi}.`}
            </p>
          </div>
          <div className="w-full sm:w-48">
            <label
              htmlFor="filter-sesi-kunjungan"
              className="mb-1.5 block text-xs font-semibold text-heading"
            >
              Sesi kunjungan
            </label>
            <select
              id="filter-sesi-kunjungan"
              value={filterSesi}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "semua" || value === "pagi" || value === "siang") {
                  setFilterSesi(value);
                }
                setPage(1);
                setSelectedIds(new Set());
              }}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="semua">Semua sesi</option>
              <option value="pagi">Pagi</option>
              <option value="siang">Siang</option>
            </select>
          </div>
        </div>

        <div className="relative">
          <label
            htmlFor="cari-kehadiran-warga"
            className="mb-1.5 block text-xs font-semibold text-heading"
          >
            Cari warga
          </label>
          <Search
            className="absolute left-3 top-[2.35rem] h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="cari-kehadiran-warga"
            type="search"
            value={queryKehadiran}
            onChange={(event) => {
              setQueryKehadiran(event.target.value);
              setSelectedIds(new Set());
            }}
            placeholder="Nama, nomor induk, atau kelas"
            className="min-h-11 w-full rounded-lg border border-border bg-background py-2 pl-9 pr-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        {selectedIds.size > 0 && (
          <div
            className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2"
            aria-live="polite"
          >
            <span className="text-xs font-medium text-muted-foreground">
              {selectedIds.size} kunjungan dipilih
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-11 gap-1.5"
                onClick={exportSelected}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Ekspor CSV
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-11"
                onClick={() => setSelectedIds(new Set())}
              >
                Batal pilih
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="min-h-11 gap-1.5"
                onClick={() =>
                  setKunjunganUntukDihapus({ ids: Array.from(selectedIds) })
                }
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Hapus semua
              </Button>
            </div>
          </div>
        )}

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="tabel-kehadiran-hari-ini"
          className="max-w-full overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <table className="w-full min-w-232 border-collapse text-left text-xs">
            <caption id="tabel-kehadiran-hari-ini" className="sr-only">
              Kehadiran warga hari ini
            </caption>
            <thead className="border-b border-border bg-muted/60 font-semibold text-muted-foreground">
              <tr>
                <th scope="col" className="w-12 px-2 py-2">
                  <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      disabled={selectableVisitIds.length === 0}
                      onChange={toggleAll}
                      aria-label="Pilih semua kunjungan hari ini"
                      className="h-4 w-4"
                    />
                  </label>
                </th>
                <th scope="col" className="px-4 py-3">Warga</th>
                <th scope="col" className="px-4 py-3">Kelas / Jabatan</th>
                <th scope="col" className="px-4 py-3">Sesi</th>
                <th scope="col" className="px-4 py-3">Metode</th>
                <th scope="col" className="px-4 py-3">Waktu kunjungan</th>
                <th scope="col" className="px-4 py-3">Admin pencatat</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {statusKehadiranTerkini === "loading" ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-muted-foreground">
                    Memuat kehadiran hari ini...
                  </td>
                </tr>
              ) : statusKehadiranTerkini === "error" ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-danger-fg">
                    Kehadiran gagal dimuat. Coba lagi dengan memuat ulang halaman.
                  </td>
                </tr>
              ) : wargaHarianTerfilter.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-muted-foreground">
                    {kehadiranWarga.length === 0
                      ? "Belum ada warga terdaftar pada hari ini."
                      : "Tidak ada warga yang cocok dengan pencarian."}
                  </td>
                </tr>
              ) : (
                wargaHarianTerfilter.map((warga) => {
                  const hadirSesuaiSesi = kehadiranSesuaiFilter(warga);
                  const kunjunganDitampilkan =
                    kunjunganTerpilihPerWarga(warga.id);
                  const idsKunjungan = kunjunganDitampilkan.map(
                    (kunjungan) => kunjungan.id
                  );
                  const terpilih =
                    idsKunjungan.length > 0 &&
                    idsKunjungan.every((id) => selectedIds.has(id));
                  const sesiTampil = Array.from(
                    new Set(kunjunganDitampilkan.map((item) => item.sesi_kunjungan))
                  );
                  const metodeTampil = Array.from(
                    new Set(kunjunganDitampilkan.map((item) => item.metode))
                  );
                  const adminTampil = Array.from(
                    new Set(kunjunganDitampilkan.map((item) => item.admin_nama))
                  );
                  return (
                    <tr key={warga.id} className="hover:bg-muted/40">
                      <td className="px-2 py-1">
                        {idsKunjungan.length > 0 ? (
                          <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                            <input
                              type="checkbox"
                              checked={terpilih}
                              onChange={() => toggleWargaVisits(idsKunjungan)}
                              aria-label={`Pilih kunjungan ${warga.nama_lengkap}`}
                              className="h-4 w-4"
                            />
                          </label>
                        ) : (
                          <span className="block h-11 w-11" aria-hidden="true" />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-heading">
                          {warga.nama_lengkap}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {warga.nomor_induk}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {warga.keterangan_warga || "-"}
                      </td>
                      <td className="px-4 py-3 capitalize">
                        {sesiTampil.length ? sesiTampil.join(", ") : "-"}
                      </td>
                      <td className="px-4 py-3 capitalize">
                        {metodeTampil.length ? metodeTampil.join(", ") : "-"}
                      </td>
                      <td className="px-4 py-3">
                        {kunjunganDitampilkan.length
                          ? kunjunganDitampilkan
                              .map((item) =>
                                jamDanTanggalWib(new Date(item.waktu_kunjungan))
                              )
                              .join(", ")
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {adminTampil.length ? adminTampil.join(", ") : "-"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={hadirSesuaiSesi ? "default" : "outline"}>
                          {hadirSesuaiSesi ? "Hadir" : "Tidak hadir"}
                        </Badge>
                      </td>
                      <td className="px-4 py-1 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Aksi kehadiran ${warga.nama_lengkap}`}
                              className="h-11 w-11"
                            >
                              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onSelect={() => tampilkanDetailWarga(warga)}
                            >
                              Detail
                            </DropdownMenuItem>
                            {idsKunjungan.length > 0 && (
                              <DropdownMenuItem
                                onSelect={() =>
                                  setKunjunganUntukDihapus({
                                    ids: idsKunjungan,
                                    nama: warga.nama_lengkap,
                                  })
                                }
                              >
                                Hapus catatan
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section
        aria-labelledby="riwayat-kunjungan"
        className="space-y-4 rounded-xl border border-border bg-card p-4"
      >
        <h2 id="riwayat-kunjungan" className="text-base font-bold text-heading">
          Riwayat kunjungan
        </h2>

        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
          <div className="min-w-0">
            <label htmlFor="cari-riwayat-kunjungan" className="mb-1.5 block text-xs font-semibold text-heading">
              Cari kunjungan
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="cari-riwayat-kunjungan"
                type="search"
                value={historyQuery}
                onChange={(e) => {
                  setHistoryQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Nama, nomor induk, atau kelas"
                className="min-h-11 w-full rounded-lg border border-border bg-background py-2 pl-9 pr-4 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tamu-dari" className="mb-1.5 block text-xs font-semibold text-heading">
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
                className="min-h-11 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="tamu-sampai" className="mb-1.5 block text-xs font-semibold text-heading">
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
                className="min-h-11 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
              />
            </div>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="tabel-riwayat-kunjungan"
          className="max-w-full overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <table className="w-full min-w-3xl border-collapse text-left text-xs">
            <caption id="tabel-riwayat-kunjungan" className="sr-only">
              Riwayat kunjungan Buku Tamu
            </caption>
            <thead className="border-b border-border bg-muted/60 font-semibold text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3">Anggota</th>
                <th scope="col" className="px-4 py-3">Kelas / Jabatan</th>
                <th scope="col" className="px-4 py-3">Waktu Kunjungan</th>
                <th scope="col" className="px-4 py-3">Metode</th>
                <th scope="col" className="px-4 py-3">Admin Pencatat</th>
                <th scope="col" className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoadingHistory ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Memuat riwayat kunjungan...
                  </td>
                </tr>
              ) : historyError ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-danger-fg">
                    Riwayat kunjungan gagal dimuat. Coba ubah filter atau muat ulang halaman.
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Belum ada catatan kunjungan untuk filter ini.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-heading">
                        {r.nama_lengkap}
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {r.nomor_induk}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{r.keterangan_warga}</td>
                    <td className="px-4 py-3">
                      <div>{jamDanTanggalWib(new Date(r.waktu_kunjungan))}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="text-[10px]">
                          Sesi {r.sesi_kunjungan}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="capitalize text-[10px]">
                        {r.metode}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{r.admin_nama}</td>
                    <td className="px-4 py-1 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Aksi kunjungan ${r.nama_lengkap}`} className="h-11 w-11">
                            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => tampilkanDetailRiwayat(r)}>
                            Detail
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() =>
                              setKunjunganUntukDihapus({
                                ids: [r.id],
                                nama: r.nama_lengkap,
                              })
                            }
                          >
                            Hapus catatan
                          </DropdownMenuItem>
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
          <div className="flex flex-col gap-3 pt-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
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
      </section>

      <DialogDetailBaris
        open={Boolean(detailKunjungan)}
        onOpenChange={(open) => !open && setDetailKunjungan(null)}
        title={detailKunjungan?.title ?? "Detail kunjungan"}
        fields={detailKunjungan?.fields ?? []}
      />
      {readerDialog}

      <Dialog
        open={Boolean(kunjunganUntukDihapus)}
        onOpenChange={(open) => !open && setKunjunganUntukDihapus(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {kunjunganUntukDihapus && kunjunganUntukDihapus.ids.length > 1
                ? "Yakin hapus semua?"
                : "Yakin hapus catatan kunjungan?"}
            </DialogTitle>
            <DialogDescription>
              {kunjunganUntukDihapus?.nama
                ? `Catatan kunjungan ${kunjunganUntukDihapus.nama} akan dihapus permanen.`
                : `${kunjunganUntukDihapus?.ids.length ?? 0} catatan kunjungan terpilih akan dihapus permanen.`}{" "}
              Aktivitas penghapusan tetap tercatat di Audit Log.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setKunjunganUntukDihapus(null)}
              disabled={isDeletingVisits}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              onClick={handleDeleteVisits}
              disabled={isDeletingVisits}
            >
              {isDeletingVisits ? "Menghapus..." : "Ya, hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
