"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  ChevronDown,
  Lock,
  ScanLine,
  Search,
  Smartphone,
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
import { PanduanPemasanganPwaOpname } from "@/components/admin/opname/panduan-pemasangan-pwa-opname";
import type {
  OpnameKondisiScan,
  OpnameLastScan,
  OpnameSesiDetail,
} from "@/types/opname";
import { cn } from "@/lib/utils";
import {
  dapatGunakanPemindaiOpname,
  tentukanPlatformPemasanganPwa,
  type PlatformPemasanganPwa,
} from "@/lib/pwa";

type FilterMode =
  | "semua"
  | "belum_terverifikasi"
  | "terverifikasi"
  | "rusak"
  | "hilang";

const OPNAME_ACCESS_CODE_CHANGE_EVENT = "bilik:opname-access-code-change";

type OpnameDetailLoadResult =
  | { kind: "found"; data: OpnameSesiDetail }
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
  } | null;

  if (response.status === 404) return { kind: "not_found" };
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

function useOpnameAccessCode(id: string) {
  const key = `opname_access_${id}`;
  const subscribe = React.useCallback(
    (onStoreChange: () => void) => {
      const onStorageChange = (event: StorageEvent) => {
        if (event.key === key) onStoreChange();
      };
      const onLocalChange = (event: Event) => {
        if (
          event instanceof CustomEvent &&
          event.detail === key
        ) {
          onStoreChange();
        }
      };

      window.addEventListener("storage", onStorageChange);
      window.addEventListener(
        OPNAME_ACCESS_CODE_CHANGE_EVENT,
        onLocalChange
      );
      return () => {
        window.removeEventListener("storage", onStorageChange);
        window.removeEventListener(
          OPNAME_ACCESS_CODE_CHANGE_EVENT,
          onLocalChange
        );
      };
    },
    [key]
  );
  const getSnapshot = React.useCallback(
    () => window.sessionStorage.getItem(key) ?? "",
    [key]
  );
  const getServerSnapshot = React.useCallback(() => "", []);

  return {
    key,
    accessCode: React.useSyncExternalStore(
      subscribe,
      getSnapshot,
      getServerSnapshot
    ),
  };
}

function notifyOpnameAccessCodeChange(key: string) {
  window.dispatchEvent(
    new CustomEvent(OPNAME_ACCESS_CODE_CHANGE_EVENT, { detail: key })
  );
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

  // Access code state (only for active sessions with access code)
  const { key: accessCodeStorageKey, accessCode } =
    useOpnameAccessCode(id);
  const isUnlocked = Boolean(accessCode);
  const [accessInput, setAccessInput] = React.useState("");
  const [isVerifyingAccess, setIsVerifyingAccess] = React.useState(false);

  // Scanner state
  const [scannerOpen, setScannerOpen] = React.useState(false);
  const [panduanPemasanganTerbuka, setPanduanPemasanganTerbuka] =
    React.useState(false);
  const [pemindaiTersedia, setPemindaiTersedia] = React.useState<boolean | null>(
    null
  );
  const [platformPemasangan, setPlatformPemasangan] =
    React.useState<PlatformPemasanganPwa>("lainnya");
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
    const updatePwaStatus = () => {
      setPemindaiTersedia(dapatGunakanPemindaiOpname());
      setPlatformPemasangan(
        tentukanPlatformPemasanganPwa(navigator.userAgent)
      );
    };

    updatePwaStatus();
    const displayMode = window.matchMedia("(display-mode: standalone)");
    displayMode.addEventListener("change", updatePwaStatus);
    return () => displayMode.removeEventListener("change", updatePwaStatus);
  }, []);

  const loadDetail = React.useCallback(async () => {
    try {
      const result = await requestOpnameDetail(id);
      if (result.kind === "not_found") {
        setNotFoundError(true);
        setSesi(null);
        setLoadError(null);
        return;
      }
      if (result.kind === "error") {
        setLoadError(result.detail);
        return;
      }
      setSesi(result.data);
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
        if (result.kind === "error") {
          setLoadError(result.detail);
          return;
        }
        setSesi(result.data);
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
      sessionStorage.setItem(accessCodeStorageKey, accessInput.trim());
      notifyOpnameAccessCodeChange(accessCodeStorageKey);
      setAccessInput("");
      toast({ message: "Kode akses terverifikasi.", variant: "success" });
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
      setPanduanPemasanganTerbuka(true);
      return;
    }
    if (sesi?.punya_kode_akses && !isUnlocked) {
      toast({
        message: "Masukkan kode akses sesi terlebih dahulu untuk memindai.",
        variant: "error",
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
            kode_akses: accessCode || undefined,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          if (
            json?.code === "KODE_AKSES_TIDAK_VALID" ||
            json?.code === "KODE_AKSES_DIPERLUKAN"
          ) {
            sessionStorage.removeItem(accessCodeStorageKey);
            notifyOpnameAccessCodeChange(accessCodeStorageKey);
          }
          const errInfo = {
            title: json?.title || "QR Tidak Dikenali",
            detail:
              json?.detail ||
              "Kode yang dipindai bukan barcode eksemplar BILIK. Pastikan kamu memindai label barcode inventaris, bukan barcode ISBN buku.",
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
    [id, scanKondisi, accessCode, accessCodeStorageKey, loadDetail]
  );

  const handleFinishSession = async () => {
    if (isFinishing) return;
    setIsFinishing(true);
    try {
      const res = await fetch(`/api/v1/admin/opname/${id}/selesai`, {
        method: "POST",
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

  const handleConfirmSession = async (pesanCommit?: string) => {
    if (isConfirming) return;
    setIsConfirming(true);
    try {
      const res = await fetch(`/api/v1/admin/opname/${id}/konfirmasi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pesan_commit: pesanCommit }),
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
        body: JSON.stringify({ alasan_batal: cancelReason.trim() || undefined }),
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
  const needsAccessUnlock = isActive && sesi.punya_kode_akses && !isUnlocked;

  return (
    <div className={cn("space-y-5", (lastScan || lastError) && "pb-24")}>
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning-fg/25 bg-warning-bg px-4 py-3"
        >
          <p className="text-sm text-warning-fg">{loadError}</p>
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
      {isActive && pemindaiTersedia === false && (
        <section
          aria-label="Pemasangan aplikasi pemindai"
          className="flex flex-col gap-3 rounded-xl border border-primary/25 bg-primary-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-3">
            <Smartphone
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 shrink-0 text-primary"
            />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-heading">
                Pasang BILIK untuk memindai barcode
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-foreground">
                Pemindaian hanya tersedia di aplikasi BILIK pada ponsel. Hasil
                scan memerlukan koneksi internet untuk diverifikasi server.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setPanduanPemasanganTerbuka(true)}
            className="min-h-11 shrink-0"
          >
            Cara memasang
          </Button>
        </section>
      )}
      {/* Header Sesi */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <Link
            href="/admin/stock-opname"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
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
                    className="min-h-[44px] gap-2 font-semibold"
                  >
                    <ScanLine className="h-4 w-4" />
                    <span>Scan QR</span>
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() => handleOpenScanner("tersedia")}
                    className="min-h-[40px] cursor-pointer text-xs font-semibold text-success-fg"
                  >
                    Tersedia
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleOpenScanner("rusak")}
                    className="min-h-[40px] cursor-pointer text-xs font-semibold text-warning-fg"
                  >
                    Rusak
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFinishOpen(true)}
                className="min-h-[44px] font-semibold"
              >
                Selesaikan Sesi
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsCancelOpen(true)}
                className="min-h-[44px] text-destructive hover:bg-danger-bg hover:text-danger-fg gap-1.5"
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
              className="min-h-[44px] gap-1.5 font-semibold"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Konfirmasi Hasil</span>
            </Button>
          )}
        </div>
      </div>

      {/* Verifikasi Kode Akses Sesi untuk Multi-Admin */}
      {needsAccessUnlock && (
        <form
          onSubmit={handleUnlockAccess}
          className="rounded-xl border border-primary/30 bg-primary-soft/50 p-4 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Lock className="h-4 w-4" />
            </div>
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
              required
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
              className="min-h-[40px] font-semibold"
            >
              Buka Akses
            </Button>
          </div>
        </form>
      )}

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-border bg-card p-3.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Total Eksemplar
          </span>
          <p className="mt-1 text-xl font-bold font-mono text-heading">
            {ringkasan.total_eksemplar}
          </p>
        </div>
        <div className="rounded-xl border border-primary/25 bg-primary-soft/50 p-3.5">
          <span className="text-[11px] font-medium text-primary">
            Terverifikasi
          </span>
          <p className="mt-1 text-xl font-bold font-mono text-primary">
            {ringkasan.total_terverifikasi}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Belum Terverifikasi
          </span>
          <p className="mt-1 text-xl font-bold font-mono text-heading">
            {ringkasan.total_belum_terverifikasi}
          </p>
        </div>
        <div className="rounded-xl border border-success-border bg-success-bg p-3.5">
          <span className="text-[11px] font-medium text-success-fg">
            Hasil Tersedia
          </span>
          <p className="mt-1 text-xl font-bold font-mono text-success-fg">
            {ringkasan.total_tersedia}
          </p>
        </div>
        <div className="rounded-xl border border-warning-border bg-warning-bg p-3.5">
          <span className="text-[11px] font-medium text-warning-fg">
            Hasil Rusak
          </span>
          <p className="mt-1 text-xl font-bold font-mono text-warning-fg">
            {ringkasan.total_rusak}
          </p>
        </div>
        <div className="rounded-xl border border-danger-border bg-danger-bg p-3.5">
          <span className="text-[11px] font-medium text-danger-fg">
            {isFinalized ? "Hasil Hilang" : "Potensi Hilang"}
          </span>
          <p className="mt-1 text-xl font-bold font-mono text-danger-fg">
            {isFinalized
              ? ringkasan.total_hilang
              : ringkasan.total_belum_terverifikasi}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="rounded-xl border border-border bg-card px-4 py-3 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-heading">Progres Verifikasi</span>
          <span className="font-mono font-semibold text-primary">
            {ringkasan.total_terverifikasi} / {ringkasan.total_eksemplar} ({progressPercent}%)
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Pencarian & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari barcode, judul buku, atau admin..."
            className="w-full min-h-[40px] rounded-lg border border-border bg-card pl-9 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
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
              onClick={() => setFilterMode(item.id)}
              className={cn(
                "min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer",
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

      {/* Tabel Snapshot Eksemplar */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <caption className="sr-only">
              Daftar eksemplar dalam snapshot sesi {sesi.judul}
            </caption>
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Barcode</th>
                <th scope="col" className="py-3 px-4">Judul Buku</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Status Awal</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Hasil Pemeriksaan</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Status Verifikasi</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Admin Pemeriksa</th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">Waktu Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredDetail.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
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
                      row.sudah_dipindai ? "bg-success-bg/20" : "hover:bg-muted/30"
                    )}
                  >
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
                        <span className="inline-flex items-center gap-1 text-success-fg font-semibold">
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
        kondisi={scanKondisi}
        lastScan={lastScan}
        onScanCode={handleScanCode}
      />
      <PanduanPemasanganPwaOpname
        terbuka={panduanPemasanganTerbuka}
        ubahStatusTerbuka={setPanduanPemasanganTerbuka}
        platform={platformPemasangan}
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
          if (!isFinishing) setIsFinishOpen(open);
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
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isFinishing}
              onClick={() => setIsFinishOpen(false)}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isFinishing}
              loading={isFinishing}
              loadingText="Menyelesaikan..."
              onClick={handleFinishSession}
              className="min-h-[44px] font-semibold"
            >
              Ya, Selesaikan Sesi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Pembatalan Sesi */}
      <Dialog
        open={isCancelOpen}
        onOpenChange={(open) => {
          if (!isCancelling) setIsCancelOpen(open);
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
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isCancelling}
              onClick={() => setIsCancelOpen(false)}
              className="min-h-[44px]"
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isCancelling}
              loading={isCancelling}
              loadingText="Membatalkan..."
              onClick={handleCancelSession}
              className="min-h-[44px] font-semibold"
            >
              Ya, Batalkan Sesi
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
