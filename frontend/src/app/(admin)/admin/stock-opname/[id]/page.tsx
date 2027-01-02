"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  ChevronDown,
  MoreHorizontal,
  RotateCcw,
  ScanLine,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { useToast } from "@/components/ui/toast";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import {
  OpnameKondisiBadge,
  OpnameStatusBadge,
} from "@/components/admin/opname/opname-status-badge";
import { OpnameScannerModal } from "@/components/admin/opname/opname-scanner-modal";
import { OpnameStickyNotification } from "@/components/admin/opname/opname-sticky-notification";
import { OpnameConfirmModal } from "@/components/admin/opname/opname-confirm-modal";
import type {
  OpnameKondisiScan,
  OpnameLastScan,
  OpnameSesiDetail,
} from "@/types/opname";
import { cn } from "@/lib/utils";
import {
  dapatGunakanPemindaiOpname,
} from "@/lib/pwa";

type FilterMode =
  | "semua"
  | "belum_terverifikasi"
  | "terverifikasi"
  | "rusak"
  | "hilang";

interface PendingConditionCorrection {
  kode_barcode: string;
  kondisi_sebelumnya: OpnameKondisiScan;
  kondisi_baru: OpnameKondisiScan;
}

const MAX_BULK_VERIFICATION_CANCELLATION = 1000;

type OpnameDetailLoadResult =
  | { kind: "found"; data: OpnameSesiDetail }
  | { kind: "access_required" }
  | { kind: "not_found" }
  | { kind: "error"; detail: string };

async function requestOpnameDetail(
  id: string,
  signal?: AbortSignal
): Promise<OpnameDetailLoadResult> {
  const response = await fetch(`/api/v1/admin/opname/${id}`, {
    cache: "no-store",
    signal,
  });
  const json = (await response.json().catch(() => null)) as {
    data?: OpnameSesiDetail;
    detail?: string;
    code?: string;
  } | null;

  if (response.status === 404) return { kind: "not_found" };
  if (
    response.status === 403 &&
    json?.code === "KODE_AKSES_DIPERLUKAN"
  ) {
    return { kind: "access_required" };
  }
  if (!response.ok) {
    return {
      kind: "error",
      detail: json?.detail || "Gagal memuat detail sesi stock opname.",
    };
  }
  if (!json?.data) {
    return {
      kind: "error",
      detail: "Respons detail sesi dari server tidak valid.",
    };
  }
  return { kind: "found", data: json.data };
}

export default function StockOpnameDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = React.use(params);
  const { toast } = useToast();

  const [sesi, setSesi] = React.useState<OpnameSesiDetail | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [notFoundError, setNotFoundError] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [filterMode, setFilterMode] = React.useState<FilterMode>("semua");
  const [selectedVerificationIds, setSelectedVerificationIds] = React.useState<
    string[]
  >([]);
  const [pendingVerificationCancellation, setPendingVerificationCancellation] =
    React.useState<string[] | null>(null);
  const [isCancellingVerification, setIsCancellingVerification] =
    React.useState(false);
  const [pendingConditionCorrection, setPendingConditionCorrection] =
    React.useState<PendingConditionCorrection | null>(null);
  const [isApplyingConditionCorrection, setIsApplyingConditionCorrection] =
    React.useState(false);

  const [aksesDiperlukan, setAksesDiperlukan] = React.useState(false);
  const [aksesDibuka, setAksesDibuka] = React.useState(false);
  const [accessInput, setAccessInput] = React.useState("");
  const [isVerifyingAccess, setIsVerifyingAccess] = React.useState(false);
  const [kodeAksesAksi, setKodeAksesAksi] = React.useState("");
  const [tujuanKeluar, setTujuanKeluar] = React.useState("");
  const [isExitOpen, setIsExitOpen] = React.useState(false);
  const [isExiting, setIsExiting] = React.useState(false);

  // Scanner state
  const [scannerOpen, setScannerOpen] = React.useState(false);
  const [scanKondisi, setScanKondisi] =
    React.useState<OpnameKondisiScan>("tersedia");
  const [lastScan, setLastScan] = React.useState<OpnameLastScan | null>(null);
  const [lastError, setLastError] = React.useState<{
    title: string;
    detail: string;
  } | null>(null);

  // Modals
  const [isFinishOpen, setIsFinishOpen] = React.useState(false);
  const [isFinishing, setIsFinishing] = React.useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = React.useState(false);
  const [isConfirming, setIsConfirming] = React.useState(false);
  const [isCancelOpen, setIsCancelOpen] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState("");
  const [isCancelling, setIsCancelling] = React.useState(false);

  React.useEffect(() => {
    if (sesi?.status !== "berlangsung" || !aksesDibuka) return;
    const handleNavigation = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      const tujuan = new URL(anchor.href);
      if (
        tujuan.pathname === window.location.pathname &&
        tujuan.search === window.location.search
      ) {
        return;
      }
      event.preventDefault();
      setTujuanKeluar(tujuan.href);
      setKodeAksesAksi("");
      setIsExitOpen(true);
    };

    document.addEventListener("click", handleNavigation, true);
    return () => document.removeEventListener("click", handleNavigation, true);
  }, [aksesDibuka, sesi?.status]);

  const loadDetail = React.useCallback(async () => {
    try {
      const result = await requestOpnameDetail(id);
      if (result.kind === "not_found") {
        setNotFoundError(true);
        setSesi(null);
        setLoadError(null);
        return;
      }
      if (result.kind === "access_required") {
        setAksesDiperlukan(true);
        setAksesDibuka(false);
        setSesi(null);
        setLoadError(null);
        return;
      }
      if (result.kind === "error") {
        setLoadError(result.detail);
        return;
      }
      setSesi(result.data);
      setSelectedVerificationIds((selected) =>
        selected.filter((selectedId) =>
          result.data.detail.some(
            (row) => row.id === selectedId && row.sudah_dipindai
          )
        )
      );
      setAksesDibuka(true);
      setAksesDiperlukan(false);
      setNotFoundError(false);
      setLoadError(null);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Koneksi ke server gagal saat memuat sesi stock opname."
      );
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    void requestOpnameDetail(id, controller.signal)
      .then((result) => {
        if (cancelled) return;
        if (result.kind === "not_found") {
          setNotFoundError(true);
          setSesi(null);
          setLoadError(null);
          return;
        }
        if (result.kind === "access_required") {
          setAksesDiperlukan(true);
          setAksesDibuka(false);
          setSesi(null);
          setLoadError(null);
          return;
        }
        if (result.kind === "error") {
          setLoadError(result.detail);
          return;
        }
        setSesi(result.data);
        setAksesDibuka(true);
        setAksesDiperlukan(false);
        setNotFoundError(false);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "Koneksi ke server gagal saat memuat sesi stock opname."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id]);

  useRealtimeSync({
    enabled: Boolean(sesi),
    konteks: "admin",
    topics: ["opname"],
    onSync: loadDetail,
  });

  const handleUnlockAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessInput.trim() || isVerifyingAccess) return;
    setIsVerifyingAccess(true);
    try {
      const res = await fetch(`/api/v1/admin/opname/${id}/akses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kode_akses: accessInput.trim() }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          message: json?.detail || "Kode akses sesi tidak sesuai.",
          variant: "error",
        });
        return;
      }
      setAksesDibuka(true);
      setAccessInput("");
      toast({ message: "Kode akses terverifikasi.", variant: "success" });
      await loadDetail();
    } catch {
      toast({
        message: "Koneksi ke server gagal saat memverifikasi kode akses.",
        variant: "error",
      });
    } finally {
      setIsVerifyingAccess(false);
    }
  };

  const handleOpenScanner = (kondisi: OpnameKondisiScan) => {
    if (!dapatGunakanPemindaiOpname()) {
      toast({
        message:
          "Untuk memindai QR Code, buka BILIK dari ikon aplikasi yang sudah terpasang.",
        variant: "info",
      });
      return;
    }
    if (sesi?.punya_kode_akses && !aksesDibuka) {
      toast({
        message: "Masukkan kode akses sesi terlebih dahulu untuk memindai.",
        variant: "info",
      });
      return;
    }
    setScanKondisi(kondisi);
    setLastError(null);
    setScannerOpen(true);
  };

  const handleScanCode = React.useCallback(
    async (kodeBarcode: string) => {
      try {
        const res = await fetch(`/api/v1/admin/opname/${id}/pindai`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kode_barcode: kodeBarcode,
            kondisi: scanKondisi,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          const correction = json?.data;
          if (
            json?.code === "KONDISI_TEMUAN_BERBEDA" &&
            correction &&
            typeof correction.kode_barcode === "string" &&
            (correction.kondisi_sebelumnya === "tersedia" ||
              correction.kondisi_sebelumnya === "rusak") &&
            correction.kondisi_baru === scanKondisi
          ) {
            setPendingConditionCorrection({
              kode_barcode: correction.kode_barcode,
              kondisi_sebelumnya: correction.kondisi_sebelumnya,
              kondisi_baru: correction.kondisi_baru,
            });
            setScannerOpen(false);
            return {
              ok: false,
              title: json?.title || "Konfirmasi perubahan kondisi",
              detail: json?.detail || "Konfirmasi perubahan kondisi temuan.",
            };
          }
          if (json?.code === "KODE_AKSES_DIPERLUKAN") {
            setAksesDiperlukan(true);
            setAksesDibuka(false);
          }
          const errInfo = {
            title: json?.title || "QR Tidak Dikenali",
            detail:
              json?.detail ||
              "Kode yang dipindai bukan QR Code eksemplar BILIK. Pastikan kamu memindai QR Code inventaris eksemplar, bukan ISBN buku.",
          };
          setLastError(errInfo);
          return { ok: false, ...errInfo };
        }

        if (!json?.data) {
          throw new Error("Respons pemindaian dari server tidak valid.");
        }
        const scan = json.data as OpnameLastScan;
        setLastError(null);
        setLastScan(scan);
        await loadDetail();
        return { ok: true, scan };
      } catch {
        const errInfo = {
          title: "Hasil pemindaian belum dapat dipastikan",
          detail:
            "Server tidak memberi respons valid. Periksa sesi sebelum memindai ulang.",
        };
        setLastError(errInfo);
        return { ok: false, ...errInfo };
      }
    },
    [id, scanKondisi, loadDetail]
  );

  const handleApplyConditionCorrection = async () => {
    if (!pendingConditionCorrection || isApplyingConditionCorrection) return;
    setIsApplyingConditionCorrection(true);
    try {
      const response = await fetch(`/api/v1/admin/opname/${id}/pindai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode_barcode: pendingConditionCorrection.kode_barcode,
          kondisi: pendingConditionCorrection.kondisi_baru,
          konfirmasi_perubahan: true,
          kondisi_sebelumnya:
            pendingConditionCorrection.kondisi_sebelumnya,
        }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setPendingConditionCorrection(null);
        toast({
          message:
            json?.detail || "Gagal mengubah hasil verifikasi eksemplar.",
          variant: "error",
        });
        if (response.status === 409) await loadDetail();
        return;
      }
      if (!json?.data) {
        throw new Error("Respons perubahan kondisi dari server tidak valid.");
      }

      setLastScan(json.data as OpnameLastScan);
      setPendingConditionCorrection(null);
      toast({
        message: `Hasil ${pendingConditionCorrection.kode_barcode} diubah menjadi ${pendingConditionCorrection.kondisi_baru}.`,
        variant: "success",
      });
      await loadDetail();
    } catch {
      toast({
        message:
          "Perubahan kondisi belum dapat dipastikan. Muat ulang sesi sebelum mencoba kembali.",
        variant: "error",
      });
    } finally {
      setIsApplyingConditionCorrection(false);
    }
  };

  const handleFinishSession = async () => {
    if (isFinishing) return;
    setIsFinishing(true);
    try {
      const res = await fetch(`/api/v1/admin/opname/${id}/selesai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode_akses: sesi?.punya_kode_akses
            ? kodeAksesAksi.trim()
            : undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          message: json?.detail || "Gagal menyelesaikan sesi stock opname.",
          variant: "error",
        });
        return;
      }
      setIsFinishOpen(false);
      setKodeAksesAksi("");
      setScannerOpen(false);
      toast({
        message: "Sesi selesai. Silakan konfirmasi hasil untuk menerapkan ke inventaris.",
        variant: "success",
      });
      await loadDetail();
    } catch {
      toast({
        message: "Koneksi ke server gagal saat menyelesaikan sesi.",
        variant: "error",
      });
    } finally {
      setIsFinishing(false);
    }
  };

  const handleConfirmSession = async (
    kodeAkses: string,
    pesanCommit?: string
  ) => {
    if (isConfirming) return;
    setIsConfirming(true);
    try {
      const res = await fetch(`/api/v1/admin/opname/${id}/konfirmasi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode_akses: kodeAkses || undefined,
          pesan_commit: pesanCommit,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          message: json?.detail || "Gagal mengonfirmasi hasil stock opname.",
          variant: "error",
        });
        return;
      }
      setIsConfirmOpen(false);
      toast({
        message: "Hasil stock opname berhasil diterapkan ke inventaris utama.",
        variant: "success",
      });
      await loadDetail();
    } catch {
      toast({
        message: "Koneksi ke server gagal saat mengonfirmasi hasil opname.",
        variant: "error",
      });
    } finally {
      setIsConfirming(false);
    }
  };

  const handleCancelSession = async () => {
    if (isCancelling) return;
    setIsCancelling(true);
    try {
      const res = await fetch(`/api/v1/admin/opname/${id}/batal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode_akses: sesi?.punya_kode_akses
            ? kodeAksesAksi.trim()
            : undefined,
          alasan_batal: cancelReason.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          message: json?.detail || "Gagal membatalkan sesi stock opname.",
          variant: "error",
        });
        return;
      }
      setIsCancelOpen(false);
      setKodeAksesAksi("");
      setScannerOpen(false);
      toast({
        message: "Sesi dibatalkan tanpa mengubah inventaris utama.",
        variant: "success",
      });
      await loadDetail();
    } catch {
      toast({
        message: "Koneksi ke server gagal saat membatalkan sesi.",
        variant: "error",
      });
    } finally {
      setIsCancelling(false);
    }
  };

  const handleExitSession = async () => {
    if (isExiting || !tujuanKeluar) return;
    setIsExiting(true);
    try {
      const response = await fetch(`/api/v1/admin/opname/${id}/akses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode_akses: kodeAksesAksi.trim(),
          aksi: "keluar",
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        toast({
          message: body?.detail || "Kode akses sesi tidak sesuai.",
          variant: "error",
        });
        return;
      }
      window.location.assign(tujuanKeluar);
    } catch {
      toast({
        message: "Koneksi ke server gagal saat menutup akses sesi.",
        variant: "error",
      });
    } finally {
      setIsExiting(false);
    }
  };

  const filteredDetail = React.useMemo(() => {
    if (!sesi) return [];
    const q = searchQuery.trim().toLowerCase();
    return sesi.detail.filter((row) => {
      if (filterMode === "belum_terverifikasi" && row.sudah_dipindai) return false;
      if (filterMode === "terverifikasi" && !row.sudah_dipindai) return false;
      if (filterMode === "rusak" && row.status_fisik_temuan !== "rusak") return false;
      if (filterMode === "hilang" && row.status_fisik_temuan !== "hilang") return false;
      if (!q) return true;
      return (
        row.kode_barcode.toLowerCase().includes(q) ||
        row.judul_buku.toLowerCase().includes(q) ||
        (row.dipindai_oleh_nama || "").toLowerCase().includes(q)
      );
    });
  }, [sesi, searchQuery, filterMode]);

  const selectedVisibleIds = selectedVerificationIds.filter((selectedId) =>
    filteredDetail.some((row) => row.id === selectedId && row.sudah_dipindai)
  );

  const handleCancelVerification = async () => {
    if (!pendingVerificationCancellation?.length || isCancellingVerification) {
      return;
    }
    setIsCancellingVerification(true);
    try {
      const response = await fetch(
        `/api/v1/admin/opname/${id}/batalkan-verifikasi`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            detail_ids: pendingVerificationCancellation,
          }),
        }
      );
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        toast({
          message:
            json?.detail || "Gagal membatalkan hasil verifikasi eksemplar.",
          variant: "error",
        });
        if (response.status === 409) await loadDetail();
        return;
      }

      const jumlah = json?.data?.jumlah_dibatalkan;
      if (typeof jumlah !== "number") {
        toast({
          message: "Respons pembatalan verifikasi dari server tidak valid.",
          variant: "error",
        });
        return;
      }
      setPendingVerificationCancellation(null);
      setSelectedVerificationIds([]);
      toast({
        message: `Verifikasi ${jumlah} eksemplar dibatalkan.`,
        variant: "success",
      });
      await loadDetail();
    } catch {
      toast({
        message: "Koneksi ke server gagal saat membatalkan verifikasi.",
        variant: "error",
      });
    } finally {
      setIsCancellingVerification(false);
    }
  };

  if (isLoading && !sesi) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 rounded-md bg-muted animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
        <div className="h-80 rounded-xl bg-muted animate-pulse" />
      </div>
    );
  }

  if (loadError && !sesi) {
    return (
      <div
        role="alert"
        className="space-y-4 rounded-xl border border-destructive/30 bg-card p-6 text-center sm:p-10"
      >
        <h2 className="text-lg font-bold text-heading">
          Sesi Stock Opname Gagal Dimuat
        </h2>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setIsLoading(true);
              void loadDetail();
            }}
            disabled={isLoading}
          >
            {isLoading ? "Memuat..." : "Coba lagi"}
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/stock-opname">Kembali ke Stock Opname</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (notFoundError || !sesi) {
    if (aksesDiperlukan) {
      return (
        <div className="mx-auto max-w-lg space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-7">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              Akses sesi
            </p>
            <h1 className="text-xl font-bold tracking-tight text-heading">
              Masukkan kode akses
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Sesi yang sedang berlangsung hanya dapat dibuka oleh admin dengan kode akses sesi.
            </p>
          </div>
          <form onSubmit={handleUnlockAccess} className="space-y-3">
            <label htmlFor="opname-access-code" className="block text-xs font-semibold text-heading">
              Kode Akses Sesi
            </label>
            <input
              id="opname-access-code"
              type="password"
              autoComplete="current-password"
              required
              minLength={4}
              maxLength={32}
              value={accessInput}
              onChange={(event) => setAccessInput(event.target.value)}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="min-h-11">
                <Link href="/admin/stock-opname">Kembali ke riwayat</Link>
              </Button>
              <Button
                type="submit"
                disabled={accessInput.trim().length < 4 || isVerifyingAccess}
                loading={isVerifyingAccess}
                loadingText="Memeriksa..."
                className="min-h-11"
              >
                Buka sesi
              </Button>
            </div>
          </form>
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-border bg-card p-10 text-center space-y-4">
        <h2 className="text-lg font-bold text-heading">Sesi Tidak Ditemukan</h2>
        <p className="text-sm text-muted-foreground">
          Sesi stock opname yang Anda cari tidak tersedia.
        </p>
        <Button asChild variant="outline">
          <Link href="/admin/stock-opname">Kembali ke Stock Opname</Link>
        </Button>
      </div>
    );
  }

  const { ringkasan } = sesi;
  const progressPercent =
    ringkasan.total_eksemplar > 0
      ? Math.round((ringkasan.total_terverifikasi / ringkasan.total_eksemplar) * 100)
      : 0;
  const isActive = sesi.status === "berlangsung";
  const isFinalized =
    sesi.status === "menunggu_konfirmasi" || sesi.status === "dikonfirmasi";
  const canCancelVerification =
    filterMode === "terverifikasi" &&
    (isActive || sesi.status === "menunggu_konfirmasi");
  const visibleVerifiedIds = filteredDetail
    .filter((row) => row.sudah_dipindai)
    .map((row) => row.id);
  const allVisibleVerifiedSelected =
    visibleVerifiedIds.length > 0 &&
    visibleVerifiedIds.every((detailId) =>
      selectedVisibleIds.includes(detailId)
    );
  const needsAccessUnlock =
    isActive &&
    (aksesDiperlukan || (sesi.punya_kode_akses && !aksesDibuka));

  return (
    <div className={cn("space-y-5", (lastScan || lastError) && "pb-24")}>
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/50 px-4 py-3"
        >
          <p className="text-sm text-foreground">{loadError}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setIsLoading(true);
              void loadDetail();
            }}
            disabled={isLoading}
          >
            {isLoading ? "Memuat..." : "Muat ulang"}
          </Button>
        </div>
      )}
      {/* Header Sesi */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <Link
            href="/admin/stock-opname"
            className="inline-flex min-h-11 items-center gap-1.5 px-2 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Riwayat Stock Opname</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-heading">
              {sesi.judul}
            </h1>
            <span className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
              {sesi.kode_sesi}
            </span>
            <OpnameStatusBadge status={sesi.status} />
          </div>

          <p className="text-xs text-muted-foreground">
            Dibuat oleh <strong>{sesi.petugas_nama}</strong> pada{" "}
            {new Date(sesi.dibuat_pada).toLocaleString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            WIB
            {sesi.dikonfirmasi_oleh_nama && sesi.dikonfirmasi_pada && (
              <>
                {" "}
                &middot; Dikonfirmasi oleh{" "}
                <strong>{sesi.dikonfirmasi_oleh_nama}</strong> pada{" "}
                {new Date(sesi.dikonfirmasi_pada).toLocaleString("id-ID", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                WIB
              </>
            )}
          </p>
        </div>

        {/* Tombol Aksi Utama */}
        <div className="flex flex-wrap items-center gap-2">
          {isActive && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    disabled={needsAccessUnlock}
                    className="min-h-11 gap-2 font-semibold"
                  >
                    <ScanLine className="h-4 w-4" />
                    <span>Scan QR</span>
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  side="bottom"
                  align="end"
                  collisionPadding={12}
                  className="w-48"
                >
                  <DropdownMenuItem
                    onClick={() => handleOpenScanner("tersedia")}
                    className="min-h-11 cursor-pointer text-xs font-semibold text-foreground"
                  >
                    Tersedia
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleOpenScanner("rusak")}
                    className="min-h-11 cursor-pointer text-xs font-semibold text-foreground"
                  >
                    Rusak
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFinishOpen(true)}
                className="min-h-11 font-semibold"
              >
                Selesaikan Sesi
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsCancelOpen(true)}
                className="min-h-11 text-destructive hover:bg-danger-bg hover:text-danger-fg gap-1.5"
              >
                <Ban className="h-4 w-4" />
                <span>Batalkan</span>
              </Button>
            </>
          )}

          {sesi.status === "menunggu_konfirmasi" && (
            <Button
              type="button"
              onClick={() => setIsConfirmOpen(true)}
              className="min-h-11 gap-1.5 font-semibold"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Konfirmasi Hasil</span>
            </Button>
          )}
        </div>
      </div>

      {/* Verifikasi Kode Akses Sesi */}
      {needsAccessUnlock && (
        <form
          onSubmit={handleUnlockAccess}
          className="rounded-xl border border-primary/30 bg-primary-soft/50 p-4 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="min-w-0">
              <label
                htmlFor="opname-access-code"
                className="text-xs font-bold text-heading"
              >
                Masukkan Kode Akses Sesi
              </label>
              <p className="text-[11px] text-muted-foreground">
                Diperlukan untuk mengaktifkan pemindaian QR pada sesi ini.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="opname-access-code"
              type="password"
              autoComplete="current-password"
              required
              minLength={4}
              maxLength={32}
              value={accessInput}
              onChange={(e) => setAccessInput(e.target.value)}
              placeholder="Kode akses..."
              className="min-h-11 w-44 rounded-lg border border-muted-foreground bg-card px-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button
              type="submit"
              size="sm"
              loading={isVerifyingAccess}
              loadingText="Cek..."
              className="min-h-11 font-semibold"
            >
              Buka Akses
            </Button>
          </div>
        </form>
      )}

      <section
        aria-label="Ringkasan stock opname"
        className="overflow-hidden rounded-2xl border border-border bg-card"
      >
        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Progres verifikasi
            </p>
            <p className="mt-1 text-sm font-semibold text-heading">
              {ringkasan.total_terverifikasi} dari {ringkasan.total_eksemplar} eksemplar
            </p>
          </div>
          <span className="font-mono text-2xl font-bold tracking-tight text-primary">
            {progressPercent}%
          </span>
        </div>
        <div className="px-4 py-3 sm:px-5">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Progres verifikasi eksemplar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-y divide-border border-t border-border sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
          {[
            ["Total", ringkasan.total_eksemplar],
            ["Terverifikasi", ringkasan.total_terverifikasi],
            ["Belum diperiksa", ringkasan.total_belum_terverifikasi],
            ["Tersedia", ringkasan.total_tersedia],
            ["Rusak", ringkasan.total_rusak],
            [
              isFinalized ? "Hilang" : "Belum ditemukan",
              isFinalized
                ? ringkasan.total_hilang
                : ringkasan.total_belum_terverifikasi,
            ],
          ].map(([label, total]) => (
            <div key={label} className="min-w-0 px-3 py-3 sm:px-4">
              <dt className="truncate text-[11px] text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-mono text-lg font-bold text-heading">{total}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Pencarian & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSelectedVerificationIds([]);
            }}
            placeholder="Cari QR Code, judul buku, atau admin..."
            className="w-full min-h-11 rounded-lg border border-border bg-card pl-9 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "semua", label: "Semua" },
              { id: "belum_terverifikasi", label: "Belum" },
              { id: "terverifikasi", label: "Terverifikasi" },
              { id: "rusak", label: "Rusak" },
              { id: "hilang", label: "Hilang" },
            ] as Array<{ id: FilterMode; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFilterMode(item.id);
                setSelectedVerificationIds([]);
              }}
              className={cn(
                "min-h-11 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer",
                filterMode === item.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-heading"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {canCancelVerification && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2">
          <span className="text-xs font-medium text-muted-foreground">
            {selectedVisibleIds.length} eksemplar dipilih
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={selectedVisibleIds.length === 0}
            onClick={() =>
              setPendingVerificationCancellation(selectedVisibleIds)
            }
            className="min-h-9 gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Batalkan verifikasi
          </Button>
        </div>
      )}

      {/* Tabel Snapshot Eksemplar */}
      {filterMode === "terverifikasi" && (
        <div className="space-y-3 md:hidden">
          {filteredDetail.length === 0 ? (
            <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
              Tidak ada eksemplar yang cocok dengan filter saat ini.
            </div>
          ) : (
            filteredDetail.map((row) => (
              <article
                key={row.id}
                className="space-y-3 rounded-xl border border-border bg-card p-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {canCancelVerification && (
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${row.kode_barcode}`}
                        checked={selectedVerificationIds.includes(row.id)}
                        onChange={(event) => {
                          if (
                            event.target.checked &&
                            selectedVerificationIds.length >=
                              MAX_BULK_VERIFICATION_CANCELLATION
                          ) {
                            toast({
                              message:
                                "Maksimal 1.000 eksemplar dapat dipilih per aksi.",
                              variant: "info",
                            });
                            return;
                          }
                          setSelectedVerificationIds((selected) =>
                            event.target.checked
                              ? [...selected, row.id]
                              : selected.filter(
                                  (selectedId) => selectedId !== row.id
                                )
                          );
                        }}
                        className="h-4 w-4 shrink-0 cursor-pointer accent-primary"
                      />
                    )}
                    <span className="truncate font-mono text-xs font-bold text-heading">
                      {row.kode_barcode}
                    </span>
                  </div>
                  {canCancelVerification && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Aksi untuk ${row.kode_barcode}`}
                          className="h-9 w-9 shrink-0"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        side="bottom"
                        align="end"
                        collisionPadding={12}
                      >
                        <DropdownMenuItem
                          onClick={() =>
                            setPendingVerificationCancellation([row.id])
                          }
                          className="min-h-10 cursor-pointer"
                        >
                          <RotateCcw className="mr-2 h-4 w-4" />
                          Batalkan verifikasi
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>

                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-heading">
                    {row.judul_buku}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {row.lokasi_rak}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="min-w-0 space-y-1">
                    <p className="text-muted-foreground">Status awal</p>
                    <OpnameKondisiBadge kondisi={row.status_sistem_awal} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-muted-foreground">Hasil pemeriksaan</p>
                    <OpnameKondisiBadge kondisi={row.status_fisik_temuan} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Terverifikasi
                  </span>
                  <span className="text-right text-muted-foreground">
                    {row.dipindai_oleh_nama || "-"}
                    {row.dipindai_pada
                      ? ` · ${new Date(row.dipindai_pada).toLocaleString(
                          "id-ID",
                          {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )}`
                      : ""}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      <div
        className={cn(
          "rounded-xl border border-border bg-card overflow-hidden shadow-xs",
          filterMode === "terverifikasi" && "hidden md:block"
        )}
      >
        <div
          className="overflow-x-auto"
          role="region"
          aria-label="Tabel eksemplar stock opname"
          tabIndex={0}
        >
          <table className="w-full text-left text-xs border-collapse">
            <caption className="sr-only">
              Daftar eksemplar dalam snapshot sesi {sesi.judul}
            </caption>
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                {canCancelVerification && (
                  <th scope="col" className="w-10 py-3 px-3">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua eksemplar terverifikasi yang terlihat"
                      checked={allVisibleVerifiedSelected}
                      disabled={
                        visibleVerifiedIds.length >
                        MAX_BULK_VERIFICATION_CANCELLATION
                      }
                      onChange={(event) =>
                        setSelectedVerificationIds(
                          event.target.checked ? visibleVerifiedIds : []
                        )
                      }
                      title={
                        visibleVerifiedIds.length >
                        MAX_BULK_VERIFICATION_CANCELLATION
                          ? "Pilih maksimal 1.000 eksemplar per aksi"
                          : undefined
                      }
                      className="h-4 w-4 cursor-pointer accent-primary"
                    />
                  </th>
                )}
                <th scope="col" className="py-3 px-4 whitespace-nowrap">QR Code</th>
                <th scope="col" className="py-3 px-4">Judul Buku</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Status Awal</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Hasil Pemeriksaan</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Status Verifikasi</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Admin Pemeriksa</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Waktu Verifikasi</th>
                {canCancelVerification && (
                  <th scope="col" className="w-12 py-3 px-3 text-right">
                    <span className="sr-only">Aksi</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredDetail.length === 0 ? (
                <tr>
                  <td
                    colSpan={7 + (canCancelVerification ? 2 : 0)}
                    className="py-10 px-4 text-center text-muted-foreground"
                  >
                    Tidak ada eksemplar yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredDetail.map((row) => (
                  <tr
                    key={row.id}
                    className={cn(
                      "transition-colors",
                      row.sudah_dipindai ? "bg-primary-soft/30" : "hover:bg-muted/30"
                    )}
                  >
                    {canCancelVerification && (
                      <td className="py-3 px-3">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${row.kode_barcode}`}
                          checked={selectedVisibleIds.includes(row.id)}
                          onChange={(event) =>
                            {
                              if (
                                event.target.checked &&
                                selectedVisibleIds.length >=
                                  MAX_BULK_VERIFICATION_CANCELLATION
                              ) {
                                toast({
                                  message:
                                    "Maksimal 1.000 eksemplar dapat dipilih per aksi.",
                                  variant: "info",
                                });
                                return;
                              }
                              setSelectedVerificationIds((selected) =>
                                event.target.checked
                                  ? [...selected, row.id]
                                  : selected.filter(
                                      (selectedId) => selectedId !== row.id
                                    )
                              );
                            }
                          }
                          className="h-4 w-4 cursor-pointer accent-primary"
                        />
                      </td>
                    )}
                    <td className="py-3 px-4 font-mono font-bold text-heading whitespace-nowrap">
                      {row.kode_barcode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-heading leading-snug">
                        {row.judul_buku}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {row.lokasi_rak}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <OpnameKondisiBadge kondisi={row.status_sistem_awal} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <OpnameKondisiBadge kondisi={row.status_fisik_temuan} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {row.sudah_dipindai ? (
                        <span className="inline-flex items-center gap-1 text-primary font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Terverifikasi
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          Belum terverifikasi
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-foreground">
                      {row.dipindai_oleh_nama || "-"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-muted-foreground">
                      {row.dipindai_pada
                        ? new Date(row.dipindai_pada).toLocaleString("id-ID", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "-"}
                    </td>
                    {canCancelVerification && (
                      <td className="py-2 px-3 text-right">
                        {row.sudah_dipindai && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label={`Aksi untuk ${row.kode_barcode}`}
                                className="h-9 w-9"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              side="left"
                              align="end"
                              collisionPadding={12}
                            >
                              <DropdownMenuItem
                                onClick={() =>
                                  setPendingVerificationCancellation([row.id])
                                }
                                className="min-h-10 cursor-pointer"
                              >
                                <RotateCcw className="mr-2 h-4 w-4" />
                                Batalkan verifikasi
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scanner QR Fullscreen */}
      <OpnameScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        lastScan={lastScan}
        hasil_terverifikasi={
          sesi?.detail.filter((item) => item.sudah_dipindai) ?? []
        }
        onScanCode={handleScanCode}
      />
      {/* Sticky Notification Hasil Pemindaian Terakhir */}
      {!scannerOpen && (
        <OpnameStickyNotification
          lastScan={lastScan}
          lastError={lastError}
          onDismissError={() => setLastError(null)}
        />
      )}

      {/* Modal Konfirmasi Penyelesaian Sesi */}
      <Dialog
        open={isFinishOpen}
        onOpenChange={(open) => {
          if (!isFinishing) {
            setIsFinishOpen(open);
            if (!open) setKodeAksesAksi("");
          }
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Selesaikan Sesi Stock Opname?</DialogTitle>
            <DialogDescription className="leading-relaxed">
              Pemindaian baru akan dihentikan. Sebanyak{" "}
              <strong>{ringkasan.total_belum_terverifikasi}</strong> eksemplar
              yang belum terverifikasi akan dikategorikan sebagai{" "}
              <strong>hilang</strong> dalam hasil sesi. Inventaris utama belum
              diubah sampai Anda menekan Konfirmasi.
            </DialogDescription>
          </DialogHeader>
          {sesi.punya_kode_akses && (
            <div className="space-y-1.5">
              <label htmlFor="finish-access-code" className="block text-xs font-semibold text-heading">
                Kode Akses Sesi
              </label>
              <input
                id="finish-access-code"
                type="password"
                autoComplete="current-password"
                minLength={4}
                maxLength={32}
                required
                value={kodeAksesAksi}
                onChange={(event) => setKodeAksesAksi(event.target.value)}
                disabled={isFinishing}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          )}
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isFinishing}
              onClick={() => setIsFinishOpen(false)}
              className="min-h-11"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={
                isFinishing ||
                (sesi.punya_kode_akses && kodeAksesAksi.trim().length < 4)
              }
              loading={isFinishing}
              loadingText="Menyelesaikan..."
              onClick={handleFinishSession}
              className="min-h-11 font-semibold"
            >
              Ya, Selesaikan Sesi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingVerificationCancellation !== null}
        onOpenChange={(open) => {
          if (!isCancellingVerification && !open) {
            setPendingVerificationCancellation(null);
          }
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Batalkan hasil verifikasi?</DialogTitle>
            <DialogDescription className="leading-relaxed">
              {pendingVerificationCancellation?.length === 1
                ? `Yakin ingin membatalkan hasil verifikasi ${
                    sesi.detail.find(
                      (row) => row.id === pendingVerificationCancellation[0]
                    )?.kode_barcode ?? "eksemplar ini"
                  }?`
                : `Yakin ingin membatalkan hasil verifikasi ${
                    pendingVerificationCancellation?.length ?? 0
                  } eksemplar?`}
              {" "}Eksemplar akan kembali menjadi belum terverifikasi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isCancellingVerification}
              onClick={() => setPendingVerificationCancellation(null)}
              className="min-h-11"
            >
              Tidak
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isCancellingVerification}
              loading={isCancellingVerification}
              loadingText="Membatalkan..."
              onClick={handleCancelVerification}
              className="min-h-11 font-semibold"
            >
              Ya, Batalkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingConditionCorrection !== null}
        onOpenChange={(open) => {
          if (!isApplyingConditionCorrection && !open) {
            setPendingConditionCorrection(null);
          }
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Konfirmasi perubahan kondisi?</DialogTitle>
            <DialogDescription className="leading-relaxed">
              Yakin mengubah hasil{" "}
              <span className="font-mono font-semibold text-foreground">
                {pendingConditionCorrection?.kode_barcode}
              </span>{" "}
              dari{" "}
              <strong>
                {pendingConditionCorrection?.kondisi_sebelumnya === "rusak"
                  ? "Rusak"
                  : "Tersedia"}
              </strong>{" "}
              menjadi{" "}
              <strong>
                {pendingConditionCorrection?.kondisi_baru === "rusak"
                  ? "Rusak"
                  : "Tersedia"}
              </strong>
              ? Hasil tetap terverifikasi; inventaris utama baru berubah saat
              sesi dikonfirmasi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isApplyingConditionCorrection}
              onClick={() => setPendingConditionCorrection(null)}
              className="min-h-11"
            >
              Tidak
            </Button>
            <Button
              type="button"
              disabled={isApplyingConditionCorrection}
              loading={isApplyingConditionCorrection}
              loadingText="Mengubah..."
              onClick={handleApplyConditionCorrection}
              className="min-h-11 font-semibold"
            >
              Ya, ubah kondisi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Pembatalan Sesi */}
      <Dialog
        open={isCancelOpen}
        onOpenChange={(open) => {
          if (!isCancelling) {
            setIsCancelOpen(open);
            if (!open) setKodeAksesAksi("");
          }
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Batalkan Sesi Stock Opname?</DialogTitle>
            <DialogDescription className="leading-relaxed">
              Sesi ini akan ditandai sebagai dibatalkan dan tidak akan mengubah status inventaris utama. Seluruh riwayat pemindaian tetap disimpan untuk audit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <label htmlFor="cancel-reason" className="text-xs font-semibold text-heading block">
              Alasan Pembatalan (Opsional)
            </label>
            <textarea
              id="cancel-reason"
              rows={2}
              maxLength={300}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              disabled={isCancelling}
              placeholder="Contoh: Jadwal opname dijadwalkan ulang."
              className="w-full rounded-lg border border-border bg-background p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>
          {sesi.punya_kode_akses && (
            <div className="space-y-1.5">
              <label htmlFor="cancel-access-code" className="block text-xs font-semibold text-heading">
                Kode Akses Sesi
              </label>
              <input
                id="cancel-access-code"
                type="password"
                autoComplete="current-password"
                minLength={4}
                maxLength={32}
                required
                value={kodeAksesAksi}
                onChange={(event) => setKodeAksesAksi(event.target.value)}
                disabled={isCancelling}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          )}
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isCancelling}
              onClick={() => setIsCancelOpen(false)}
              className="min-h-11"
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                isCancelling ||
                (sesi.punya_kode_akses && kodeAksesAksi.trim().length < 4)
              }
              loading={isCancelling}
              loadingText="Membatalkan..."
              onClick={handleCancelSession}
              className="min-h-11 font-semibold"
            >
              Ya, Batalkan Sesi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isExitOpen}
        onOpenChange={(open) => {
          if (!isExiting) {
            setIsExitOpen(open);
            if (!open) {
              setKodeAksesAksi("");
              setTujuanKeluar("");
            }
          }
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Keluar dari sesi Stock Opname?</DialogTitle>
            <DialogDescription className="leading-relaxed">
              Masukkan kode akses untuk menutup akses sesi sebelum berpindah halaman.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <label htmlFor="exit-access-code" className="block text-xs font-semibold text-heading">
              Kode Akses Sesi
            </label>
            <input
              id="exit-access-code"
              type="password"
              autoComplete="current-password"
              minLength={4}
              maxLength={32}
              required
              value={kodeAksesAksi}
              onChange={(event) => setKodeAksesAksi(event.target.value)}
              disabled={isExiting}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isExiting}
              onClick={() => setIsExitOpen(false)}
              className="min-h-11"
            >
              Tetap di sesi
            </Button>
            <Button
              type="button"
              disabled={isExiting || kodeAksesAksi.trim().length < 4}
              loading={isExiting}
              loadingText="Menutup akses..."
              onClick={handleExitSession}
              className="min-h-11"
            >
              Keluar dari sesi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <OpnameConfirmModal
        sesi={sesi}
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        isSubmitting={isConfirming}
        onConfirm={handleConfirmSession}
      />
    </div>
  );
}
