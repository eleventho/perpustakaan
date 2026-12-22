"use client";

import * as React from "react";
import type { Html5Qrcode } from "html5-qrcode";
import {
  ArrowLeft,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  Flashlight,
  LoaderCircle,
  ShieldAlert,
  X,
} from "lucide-react";
import { BookCover } from "@/components/media/book-cover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { OpnameKondisiScan, OpnameLastScan } from "@/types/opname";
import { cn } from "@/lib/utils";
import { dapatGunakanPemindaiOpname } from "@/lib/pwa";

interface OpnameScannerModalProps {
  open: boolean;
  onClose: () => void;
  kondisi: OpnameKondisiScan;
  lastScan: OpnameLastScan | null;
  onScanCode: (code: string) => Promise<{
    ok: boolean;
    title?: string;
    detail?: string;
    scan?: OpnameLastScan;
  }>;
}

export function OpnameScannerModal({
  open,
  onClose,
  kondisi,
  lastScan,
  onScanCode,
}: OpnameScannerModalProps) {
  const readerId = React.useId().replace(/:/g, "");
  const scannerRef = React.useRef<Html5Qrcode | null>(null);
  const processingRef = React.useRef(false);
  const lastReadRef = React.useRef<{ code: string; at: number } | null>(null);
  const onScanCodeRef = React.useRef(onScanCode);

  const [cameraState, setCameraState] = React.useState<
    "starting" | "active" | "error"
  >("starting");
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [resultsVisible, setResultsVisible] = React.useState(false);
  const [lampuKilatTersedia, setLampuKilatTersedia] = React.useState(false);
  const [lampuKilatAktif, setLampuKilatAktif] = React.useState(false);
  const [sedangMengubahLampuKilat, setSedangMengubahLampuKilat] =
    React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    title: string;
    detail: string;
  } | null>(null);

  React.useEffect(() => {
    onScanCodeRef.current = onScanCode;
  }, [onScanCode]);

  React.useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let started = false;
    let releasePromise: Promise<void> | null = null;
    const releaseScanner = (instance: Html5Qrcode) => {
      if (!releasePromise) {
        releasePromise = (async () => {
          try {
            if (instance.isScanning) await instance.stop();
          } catch (error) {
            console.error("Gagal menghentikan kamera scanner opname.", error);
          }

          try {
            instance.clear();
          } catch (error) {
            console.error("Gagal membersihkan scanner opname.", error);
          }
        })();
      }
      return releasePromise;
    };

    const startScanner = async () => {
      let scanner: Html5Qrcode | null = null;
      try {
        if (!dapatGunakanPemindaiOpname()) {
          setCameraState("error");
          setCameraError(
            "Buka sesi ini melalui aplikasi BILIK yang terpasang di ponsel untuk menggunakan kamera."
          );
          return;
        }

        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            "Browser ini tidak menyediakan akses kamera. Buka aplikasi melalui HTTPS atau localhost."
          );
        }

        const {
          Html5Qrcode: Html5QrcodeConstructor,
          Html5QrcodeSupportedFormats,
        } = await import("html5-qrcode");
        if (cancelled) return;

        scanner = new Html5QrcodeConstructor(readerId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODABAR,
            Html5QrcodeSupportedFormats.ITF,
          ],
          verbose: false,
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 240, height: 240 },
            aspectRatio: 1.0,
          },
          async (decodedText) => {
            const cleaned = decodedText.trim();
            if (!cleaned || processingRef.current) return;

            const now = Date.now();
            if (
              lastReadRef.current?.code === cleaned &&
              now - lastReadRef.current.at < 2500
            ) {
              return;
            }

            lastReadRef.current = { code: cleaned, at: now };
            processingRef.current = true;
            setIsProcessing(true);

            try {
              const result = await onScanCodeRef.current(cleaned);
              if (cancelled) return;

              setResultsVisible(true);
              if (result.ok && result.scan) {
                setFeedback(null);
              } else {
                setFeedback({
                  title: result.title || "QR tidak dikenali",
                  detail:
                    result.detail ||
                    "Barcode tidak cocok dengan eksemplar pada sesi ini. Pastikan label inventaris yang dipindai benar.",
                });
              }
            } finally {
              if (!cancelled) {
                setIsProcessing(false);
                setTimeout(() => {
                  processingRef.current = false;
                }, 600);
              }
            }
          },
          () => {
            // The scanner reports this callback for ordinary frames without a decoded code.
          }
        );
        started = true;
        if (cancelled) {
          await releaseScanner(scanner);
          return;
        }
        const capabilities = scanner.getRunningTrackCapabilities() as
          | (MediaTrackCapabilities & { torch?: boolean })
          | null;
        setLampuKilatTersedia(capabilities?.torch === true);
        setCameraState("active");
      } catch (error) {
        if (cancelled) {
          if (scanner && started) await releaseScanner(scanner);
          return;
        }
        if (scanner) {
          scannerRef.current = null;
          await releaseScanner(scanner);
        }
        const message =
          error instanceof Error
            ? error.message
            : "Kamera tidak dapat diakses. Periksa izin kamera pada browser.";
        setCameraState("error");
        setCameraError(message);
      }
    };

    const timer = setTimeout(() => {
      setCameraState("starting");
      setCameraError(null);
      setFeedback(null);
      setResultsVisible(false);
      setLampuKilatTersedia(false);
      setLampuKilatAktif(false);
      void startScanner();
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance && started) void releaseScanner(instance);
    };
  }, [open, readerId]);

  const ubahLampuKilat = async () => {
    const scanner = scannerRef.current;
    if (!scanner || !lampuKilatTersedia || sedangMengubahLampuKilat) return;

    const lampuKilatBerikutnya = !lampuKilatAktif;
    setSedangMengubahLampuKilat(true);
    try {
      await scanner.applyVideoConstraints({
        advanced: [
          { torch: lampuKilatBerikutnya } as MediaTrackConstraintSet & {
            torch: boolean;
          },
        ],
      });
      setLampuKilatAktif(lampuKilatBerikutnya);
    } catch (error) {
      console.error("Gagal mengubah lampu kilat scanner opname.", error);
      setFeedback({
        title: "Lampu kilat tidak dapat diubah",
        detail:
          "Kamera pada perangkat ini tidak dapat mengaktifkan lampu kilat. Pemindaian tetap dapat dilanjutkan.",
      });
      setResultsVisible(true);
    } finally {
      setSedangMengubahLampuKilat(false);
    }
  };

  const jumlahLainnya = lastScan
    ? Math.max(lastScan.total_terverifikasi - 1, 0)
    : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-foreground/90 backdrop-blur-none"
        onInteractOutside={(event) => event.preventDefault()}
        className="fixed inset-0 left-0 top-0 z-[95] flex h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-foreground p-0 text-white shadow-none sm:rounded-none sm:p-0"
      >
        <DialogTitle className="sr-only">
          Pemindai QR dan Barcode Stock Opname
        </DialogTitle>
        <DialogDescription className="sr-only">
          Kamera memindai barcode eksemplar dan memvalidasi hasilnya ke server.
        </DialogDescription>

        <header className="relative z-20 grid min-h-16 grid-cols-[44px_1fr_44px] items-center gap-3 bg-foreground/90 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Kembali ke sesi stock opname"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-background text-foreground transition-colors hover:bg-muted active:bg-muted/80 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-foreground"
          >
            <ArrowLeft aria-hidden="true" className="h-5 w-5" />
          </button>
          <div className="min-w-0 text-center">
            <p className="truncate text-sm font-bold leading-tight text-white">
              Stock Opname
            </p>
            <p className="mt-1 text-xs text-white/80">
              Kondisi: {kondisi === "tersedia" ? "Tersedia" : "Rusak"}
            </p>
          </div>
          {lampuKilatTersedia ? (
            <button
              type="button"
              onClick={() => void ubahLampuKilat()}
              disabled={sedangMengubahLampuKilat}
              aria-label={
                lampuKilatAktif
                  ? "Matikan lampu kilat"
                  : "Nyalakan lampu kilat"
              }
              aria-pressed={lampuKilatAktif}
              className={cn(
                "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-foreground disabled:cursor-not-allowed disabled:opacity-60",
                lampuKilatAktif
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-foreground hover:bg-muted active:bg-muted/80"
              )}
            >
              <Flashlight aria-hidden="true" className="h-5 w-5" />
            </button>
          ) : (
            <span aria-hidden="true" className="h-11 w-11" />
          )}
        </header>

        <div className="relative min-h-0 flex-1 overflow-hidden bg-foreground">
          <div
            id={readerId}
            aria-hidden="true"
            className="absolute inset-0 [&_video]:!h-full [&_video]:!w-full [&_video]:!object-cover"
          />

          {cameraState === "active" && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 pb-24">
              <div className="relative h-60 w-60 max-h-[65vw] max-w-[65vw]">
                <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-white" />
                <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-white" />
                <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-white" />
                <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-white" />
                <div className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 bg-white/80" />
              </div>
              <p
                role="status"
                className="mt-5 rounded-lg bg-foreground/85 px-4 py-2 text-center text-xs font-medium text-white"
              >
                {isProcessing
                  ? "Memvalidasi barcode ke server..."
                  : "Arahkan kamera ke label barcode inventaris"}
              </p>
            </div>
          )}

          {cameraState === "starting" && (
            <div
              role="status"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-foreground px-6 text-center"
            >
              <LoaderCircle
                aria-hidden="true"
                className="h-8 w-8 animate-spin text-white motion-reduce:animate-none"
              />
              <p className="text-sm font-medium text-white">
                Mengaktifkan kamera...
              </p>
            </div>
          )}

          {cameraState === "error" && (
            <div
              role="alert"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-foreground px-6 text-center"
            >
              <CameraOff
                aria-hidden="true"
                className="h-8 w-8 text-white"
              />
              <div className="max-w-sm space-y-2">
                <p className="text-base font-bold text-white">
                  Kamera tidak dapat diakses
                </p>
                <p className="text-sm leading-relaxed text-white/80">
                  {cameraError}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 cursor-pointer rounded-lg border border-white/40 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10 active:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-foreground"
              >
                Kembali ke sesi
              </button>
            </div>
          )}

          {!resultsVisible && (lastScan || feedback) && (
            <button
              type="button"
              onClick={() => setResultsVisible(true)}
              className="absolute bottom-4 left-1/2 z-20 flex min-h-11 -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full bg-background px-4 text-sm font-semibold text-foreground shadow-lg transition-colors hover:bg-muted active:bg-muted/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Lihat hasil pemindaian
              <ChevronDown aria-hidden="true" className="h-4 w-4 rotate-180" />
            </button>
          )}

          {resultsVisible && (
            <section
              aria-label="Hasil pemindaian terakhir"
              className="absolute inset-x-0 bottom-0 z-20 max-h-[48dvh] overflow-y-auto rounded-t-2xl bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-foreground shadow-2xl sm:left-1/2 sm:right-auto sm:w-full sm:max-w-[38rem] sm:-translate-x-1/2 sm:max-h-[28rem]"
            >
              <button
                type="button"
                onClick={() => setResultsVisible(false)}
                aria-label="Sembunyikan hasil pemindaian, scanner tetap aktif"
                className="mx-auto mb-2 flex h-6 w-12 cursor-pointer items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span
                  aria-hidden="true"
                  className="h-1 w-9 rounded-full bg-muted-foreground/40"
                />
              </button>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-heading">
                  Hasil pemindaian
                </h2>
                <button
                  type="button"
                  onClick={() => setResultsVisible(false)}
                  aria-label="Tutup hasil pemindaian, scanner tetap aktif"
                  className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <X aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>

              {feedback ? (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3"
                >
                  <ShieldAlert
                    aria-hidden="true"
                    className="mt-0.5 h-5 w-5 shrink-0 text-destructive"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      {feedback.title}
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {feedback.detail}
                    </p>
                  </div>
                </div>
              ) : lastScan ? (
                <div className="space-y-3">
                  <div
                    role="status"
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold",
                      lastScan.kondisi === "tersedia"
                        ? "border-success-fg/25 bg-success-bg text-success-fg"
                        : "border-warning-fg/25 bg-warning-bg text-warning-fg"
                    )}
                  >
                    <CheckCircle2
                      aria-hidden="true"
                      className="h-5 w-5 shrink-0"
                    />
                    {lastScan.kondisi === "tersedia"
                      ? "Eksemplar Tersedia"
                      : "Eksemplar Rusak"}
                  </div>

                  <div className="flex min-w-0 gap-3">
                    <BookCover
                      src={lastScan.cover_url}
                      judul={lastScan.judul_buku}
                      className="w-16 shrink-0"
                      sizes="64px"
                    />
                    <div className="min-w-0 flex-1 py-1">
                      <h3 className="line-clamp-2 text-sm font-bold leading-snug text-heading">
                        {lastScan.judul_buku}
                      </h3>
                      <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">
                        {lastScan.penulis_buku}
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Barcode
                      </p>
                      <p className="font-mono text-sm font-semibold text-foreground">
                        {lastScan.kode_barcode}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg bg-muted px-3 py-2.5">
                    <p className="text-sm font-semibold text-foreground">
                      {jumlahLainnya === 0
                        ? "Belum ada eksemplar lain yang dipindai"
                        : `${jumlahLainnya} lainnya berhasil dipindai`}
                    </p>
                    <p className="mt-0.5 text-xs text-foreground/80">
                      Jumlah dihitung dari verifikasi yang tersimpan di sesi.
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Belum ada hasil pemindaian pada sesi ini.
                </p>
              )}
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
