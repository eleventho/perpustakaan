"use client";

import * as React from "react";
import type { Html5Qrcode } from "html5-qrcode";
import {
  ArrowLeft,
  CameraOff,
  ChevronDown,
  LoaderCircle,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { BookCover } from "@/components/media/book-cover";
import { useAuth } from "@/lib/auth-context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { OpnameDetailItem, OpnameLastScan } from "@/types/opname";
import { cn } from "@/lib/utils";
import { dapatGunakanPemindaiOpname } from "@/lib/pwa";

interface OpnameScannerModalProps {
  open: boolean;
  onClose: () => void;
  lastScan: OpnameLastScan | null;
  hasil_terverifikasi: OpnameDetailItem[];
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
  lastScan,
  hasil_terverifikasi,
  onScanCode,
}: OpnameScannerModalProps) {
  const { user } = useAuth();
  const readerId = React.useId().replace(/:/g, "");
  const scannerRef = React.useRef<Html5Qrcode | null>(null);
  const konteksSuaraRef = React.useRef<AudioContext | null>(null);
  const processingRef = React.useRef(false);
  const lastReadRef = React.useRef<{ code: string; at: number } | null>(null);
  const onScanCodeRef = React.useRef(onScanCode);
  const seretPanelRef = React.useRef<{
    pointerId: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const abaikanKlikHandleRef = React.useRef(false);

  const [cameraState, setCameraState] = React.useState<
    "starting" | "active" | "error"
  >("starting");
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [hasilDiperluas, setHasilDiperluas] = React.useState(false);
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

    const metaTema = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (!metaTema) return;

    const temaSebelumnya = metaTema.content;
    const warnaLatar = getComputedStyle(document.documentElement)
      .getPropertyValue("--background")
      .trim();
    if (!warnaLatar) return;

    metaTema.content = warnaLatar;
    return () => {
      metaTema.content = temaSebelumnya;
    };
  }, [open]);

  React.useEffect(() => {
    if (!open || typeof window.AudioContext === "undefined") return;
    try {
      konteksSuaraRef.current ??= new window.AudioContext();
      void konteksSuaraRef.current.resume().catch((error: unknown) => {
        console.warn("Audio scanner tidak dapat diaktifkan.", error);
      });
    } catch (error) {
      console.warn("Audio scanner tidak tersedia.", error);
    }

    return () => {
      const konteks = konteksSuaraRef.current;
      konteksSuaraRef.current = null;
      if (konteks) {
        void konteks.close().catch((error: unknown) => {
          console.warn("Audio scanner gagal dihentikan.", error);
        });
      }
    };
  }, [open]);

  const beriUmpanBalikPindai = React.useCallback((berhasil: boolean) => {
    if (typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(berhasil ? [42] : [88, 42, 88]);
      } catch (error) {
        console.warn("Getaran scanner tidak tersedia.", error);
      }
    }

    const konteks = konteksSuaraRef.current;
    if (!konteks) return;

    const nada = berhasil
      ? [
          { frekuensi: 740, jeda: 0 },
          { frekuensi: 988, jeda: 0.11 },
        ]
      : [
          { frekuensi: 330, jeda: 0 },
          { frekuensi: 196, jeda: 0.16 },
        ];

    void konteks
      .resume()
      .then(() => {
        for (const item of nada) {
          const osilator = konteks.createOscillator();
          const volume = konteks.createGain();
          const mulai = konteks.currentTime + item.jeda;
          osilator.type = "sine";
          osilator.frequency.setValueAtTime(item.frekuensi, mulai);
          volume.gain.setValueAtTime(0.0001, mulai);
          volume.gain.exponentialRampToValueAtTime(0.12, mulai + 0.015);
          volume.gain.exponentialRampToValueAtTime(0.0001, mulai + 0.1);
          osilator.connect(volume);
          volume.connect(konteks.destination);
          osilator.start(mulai);
          osilator.stop(mulai + 0.11);
        }
      })
      .catch((error: unknown) => {
        console.warn("Bunyi hasil pemindaian tidak dapat diputar.", error);
      });
  }, []);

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
          { facingMode: { exact: "environment" } },
          {
            fps: 10,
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
            setHasilDiperluas(false);

            try {
              const result = await onScanCodeRef.current(cleaned);
              if (cancelled) return;

              if (result.ok && result.scan) {
                setFeedback(null);
                beriUmpanBalikPindai(true);
              } else {
                setFeedback({
                  title: result.title || "QR tidak dikenali",
                  detail:
                    result.detail ||
                    "Barcode tidak cocok dengan eksemplar pada sesi ini. Pastikan label inventaris yang dipindai benar.",
                });
                setHasilDiperluas(false);
                beriUmpanBalikPindai(false);
              }
            } catch (error) {
              if (!cancelled) {
                console.error("Pemindaian stock opname gagal diproses.", error);
                setFeedback({
                  title: "Pemindaian gagal",
                  detail:
                    "Hasil barcode belum dapat diverifikasi. Coba pindai kembali.",
                });
                setHasilDiperluas(false);
                beriUmpanBalikPindai(false);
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
          (MediaTrackCapabilities & { torch?: boolean }) | null;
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
      setIsProcessing(false);
      setFeedback(null);
      setHasilDiperluas(false);
      setLampuKilatTersedia(false);
      setLampuKilatAktif(false);
      processingRef.current = false;
      lastReadRef.current = null;
      void startScanner();
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance && started) void releaseScanner(instance);
    };
  }, [open, readerId, beriUmpanBalikPindai]);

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
      setHasilDiperluas(false);
    } finally {
      setSedangMengubahLampuKilat(false);
    }
  };

  const daftarHasil = React.useMemo(
    () =>
      hasil_terverifikasi
        .filter((item) => item.dipindai_oleh_id === user?.id)
        .slice()
        .sort((a, b) =>
          (b.dipindai_pada ?? "").localeCompare(a.dipindai_pada ?? "")
        ),
    [hasil_terverifikasi, user?.id]
  );
  const hasilTerbaru = daftarHasil[0] ?? null;
  const pindaiTerbaru =
    lastScan &&
    (!hasilTerbaru ||
      lastScan.dipindai_pada >= (hasilTerbaru.dipindai_pada ?? ""))
      ? lastScan
      : hasilTerbaru;
  const lastScanBelumDiDaftar = Boolean(
    lastScan &&
    pindaiTerbaru?.id === lastScan.id &&
    !daftarHasil.some((item) => item.kode_barcode === lastScan.kode_barcode)
  );
  const jumlahHasilAkun = daftarHasil.length + Number(lastScanBelumDiDaftar);
  const jumlahHasilLain = Math.max(
    0,
    jumlahHasilAkun - Number(Boolean(pindaiTerbaru))
  );

  const mulaiSeretPanel = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!event.isPrimary || event.button !== 0) return;

    seretPanelRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const gerakkanPanel = (event: React.PointerEvent<HTMLButtonElement>) => {
    const seretan = seretPanelRef.current;
    if (!seretan || seretan.pointerId !== event.pointerId) return;

    const selisihY = event.clientY - seretan.startY;
    if (Math.abs(selisihY) < 8) return;

    seretan.moved = true;
    setHasilDiperluas(selisihY < 0);
  };

  const akhiriSeretPanel = (event: React.PointerEvent<HTMLButtonElement>) => {
    const seretan = seretPanelRef.current;
    if (!seretan || seretan.pointerId !== event.pointerId) return;

    abaikanKlikHandleRef.current = seretan.moved;
    seretPanelRef.current = null;
  };

  const batalkanSeretPanel = () => {
    seretPanelRef.current = null;
  };

  const alihkanPanelHasil = () => {
    if (abaikanKlikHandleRef.current) {
      abaikanKlikHandleRef.current = false;
      return;
    }

    setHasilDiperluas((expanded) => !expanded);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-transparent backdrop-blur-none"
        onInteractOutside={(event) => event.preventDefault()}
        className="bg-foreground fixed inset-0 top-0 left-0 z-[95] flex h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 text-white shadow-none sm:rounded-none sm:p-0"
      >
        <DialogTitle className="sr-only">
          Pemindai QR dan Barcode Stock Opname
        </DialogTitle>
        <DialogDescription className="sr-only">
          Kamera memindai barcode eksemplar dan memvalidasi hasilnya ke server.
        </DialogDescription>

        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 grid grid-cols-[44px_1fr_44px] items-start gap-3 px-[max(1rem,env(safe-area-inset-left))] pt-[max(1rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Kembali ke sesi stock opname"
            className="bg-background text-foreground hover:bg-muted active:bg-muted/80 focus-visible:ring-offset-foreground pointer-events-auto flex h-11 w-11 cursor-pointer items-center justify-center rounded-full shadow-sm transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2"
          >
            <ArrowLeft aria-hidden="true" className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => void ubahLampuKilat()}
            disabled={!lampuKilatTersedia || sedangMengubahLampuKilat}
            aria-label={
              !lampuKilatTersedia
                ? "Lampu kilat tidak tersedia"
                : lampuKilatAktif
                  ? "Matikan lampu kilat"
                  : "Nyalakan lampu kilat"
            }
            aria-pressed={lampuKilatAktif}
            className={cn(
              "focus-visible:ring-offset-foreground pointer-events-auto col-start-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full shadow-sm transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
              lampuKilatAktif
                ? "bg-primary text-primary-foreground"
                : "bg-background text-foreground hover:bg-muted active:bg-muted/80"
            )}
          >
            <Zap aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>

        <div className="bg-foreground absolute inset-0 overflow-hidden">
          <div
            id={readerId}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full overflow-hidden [&>video]:!absolute [&>video]:!inset-0 [&>video]:!h-full [&>video]:!w-full [&>video]:!max-w-none [&>video]:!object-cover"
          />

          {cameraState === "starting" && (
            <div
              role="status"
              className="bg-foreground absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-6 text-center"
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
              className="bg-foreground absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 px-6 text-center"
            >
              <CameraOff aria-hidden="true" className="h-8 w-8 text-white" />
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
                className="focus-visible:ring-offset-foreground min-h-11 cursor-pointer rounded-lg border border-white/40 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 active:bg-white/20"
              >
                Kembali ke sesi
              </button>
            </div>
          )}

          {cameraState !== "error" && (
            <section
              aria-label="Hasil pemindaian"
              className={cn(
                "bg-background text-foreground absolute inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-[2rem] pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl transition-[height] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none sm:right-auto sm:left-1/2 sm:w-full sm:max-w-[38rem] sm:-translate-x-1/2",
                hasilDiperluas
                  ? "h-[76dvh] max-h-[42rem]"
                  : "h-[calc(14rem+env(safe-area-inset-bottom))]"
              )}
            >
              <button
                type="button"
                onClick={alihkanPanelHasil}
                onPointerDown={mulaiSeretPanel}
                onPointerMove={gerakkanPanel}
                onPointerUp={akhiriSeretPanel}
                onPointerCancel={batalkanSeretPanel}
                onLostPointerCapture={batalkanSeretPanel}
                onKeyDown={(event) => {
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setHasilDiperluas(true);
                  } else if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setHasilDiperluas(false);
                  }
                }}
                aria-label="Panel hasil pemindaian. Gunakan panah atas untuk membuka dan panah bawah untuk menciutkan."
                aria-expanded={hasilDiperluas}
                className="focus-visible:ring-ring flex min-h-11 w-full cursor-pointer touch-none items-center justify-center select-none focus-visible:ring-2 focus-visible:ring-inset active:cursor-grabbing"
              >
                <span
                  aria-hidden="true"
                  className="bg-muted-foreground/40 h-1 w-9 rounded-full"
                />
              </button>

              <p
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className={cn(
                  "text-heading truncate px-4 pb-3 text-center text-sm font-semibold",
                  feedback && "text-destructive"
                )}
              >
                {isProcessing
                  ? "Memvalidasi barcode..."
                  : feedback
                    ? feedback.title
                    : cameraState === "starting"
                      ? "Mengaktifkan kamera..."
                      : pindaiTerbaru
                      ? ("kondisi" in pindaiTerbaru
                          ? pindaiTerbaru.kondisi
                          : pindaiTerbaru.status_fisik_temuan) === "rusak"
                        ? "Eksemplar Ditemukan Rusak"
                        : "Eksemplar Sudah Terverifikasi"
                      : "Siap memindai"}
              </p>

              {!hasilDiperluas && (
                <article className="flex min-h-0 items-center gap-3 px-4 pb-3">
                  {pindaiTerbaru ? (
                    <>
                      <BookCover
                        src={pindaiTerbaru.cover_url}
                        judul={pindaiTerbaru.judul_buku}
                        className="w-12 shrink-0"
                        sizes="48px"
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="text-heading line-clamp-1 text-sm leading-snug font-semibold">
                          {pindaiTerbaru.judul_buku}
                        </h2>
                        <p className="text-muted-foreground mt-0.5 truncate text-xs">
                          {pindaiTerbaru.penulis_buku}
                        </p>
                        <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
                          <p className="text-foreground truncate font-mono text-[11px] font-medium">
                            {pindaiTerbaru.kode_barcode}
                          </p>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              ("kondisi" in pindaiTerbaru
                                ? pindaiTerbaru.kondisi
                                : pindaiTerbaru.status_fisik_temuan) === "rusak"
                                ? "bg-danger-bg text-danger-fg"
                                : "bg-primary-soft text-primary"
                            )}
                          >
                            {("kondisi" in pindaiTerbaru
                              ? pindaiTerbaru.kondisi
                              : pindaiTerbaru.status_fisik_temuan) === "rusak"
                              ? "Rusak"
                              : "Terverifikasi"}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        role="img"
                        aria-label="None, belum ada buku yang dipindai"
                        className="border-border bg-muted text-muted-foreground flex aspect-[2/3] w-12 shrink-0 items-center justify-center rounded-md border text-xs font-medium"
                      >
                        None
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-heading text-sm leading-snug font-semibold">
                          Belum ada hasil pemindaian
                        </h2>
                        <p className="text-muted-foreground mt-0.5 text-xs">
                          Eksemplar terakhir akan tampil di sini.
                        </p>
                      </div>
                    </>
                  )}
                </article>
              )}

              {!hasilDiperluas && (
                <button
                  type="button"
                  onClick={() => setHasilDiperluas(true)}
                  aria-label={`Tampilkan ${jumlahHasilLain} hasil pemindaian lainnya`}
                  aria-expanded={hasilDiperluas}
                  className="border-border bg-muted/50 text-primary hover:bg-primary-soft active:bg-primary-soft/80 focus-visible:ring-ring flex min-h-11 w-full items-center justify-center gap-2 border-t px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
                >
                  <span>{jumlahHasilLain} lainnya</span>
                  <ChevronDown aria-hidden="true" className="h-4 w-4" />
                </button>
              )}

              {hasilDiperluas && (
                <div
                  role="region"
                  aria-label="Daftar eksemplar yang sudah dipindai oleh akun ini"
                  tabIndex={0}
                  className="border-border focus-visible:ring-ring min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain border-t px-4 pt-3 pb-3 focus-visible:ring-2 focus-visible:outline-none"
                >
                  {feedback && (
                    <div
                      role="alert"
                      className="border-destructive/30 bg-destructive/10 flex items-start gap-3 rounded-lg border p-3"
                    >
                      <ShieldAlert
                        aria-hidden="true"
                        className="text-destructive mt-0.5 h-5 w-5 shrink-0"
                      />
                      <div className="min-w-0 space-y-1">
                        <p className="text-foreground text-sm font-semibold">
                          {feedback.title}
                        </p>
                        <p className="text-foreground text-sm leading-relaxed">
                          {feedback.detail}
                        </p>
                      </div>
                    </div>
                  )}

                  {daftarHasil.length > 0 || lastScan ? (
                    <>
                      {lastScanBelumDiDaftar && lastScan && (
                        <article
                          key={lastScan.id}
                          className="border-border/70 flex min-w-0 items-center gap-3 border-b py-2"
                        >
                          <BookCover
                            src={lastScan.cover_url}
                            judul={lastScan.judul_buku}
                            className="w-12 shrink-0"
                            sizes="48px"
                          />
                          <div className="min-w-0 flex-1">
                            <h2 className="text-heading line-clamp-2 text-sm leading-snug font-semibold">
                              {lastScan.judul_buku}
                            </h2>
                            <p className="text-muted-foreground mt-0.5 truncate text-xs">
                              {lastScan.penulis_buku}
                            </p>
                            <p className="text-foreground mt-1 font-mono text-xs font-medium">
                              {lastScan.kode_barcode}
                            </p>
                          </div>
                        </article>
                      )}
                      {daftarHasil.map((item) => (
                        <article
                          key={item.id}
                          className="border-border/70 flex min-w-0 items-center gap-3 border-b py-2 last:border-b-0"
                        >
                          <BookCover
                            src={item.cover_url}
                            judul={item.judul_buku}
                            className="w-12 shrink-0"
                            sizes="48px"
                          />
                          <div className="min-w-0 flex-1">
                            <h2 className="text-heading line-clamp-2 text-sm leading-snug font-semibold">
                              {item.judul_buku}
                            </h2>
                            <p className="text-muted-foreground mt-0.5 truncate text-xs">
                              {item.penulis_buku}
                            </p>
                            <p className="text-foreground mt-1 font-mono text-xs font-medium">
                              {item.kode_barcode}
                            </p>
                          </div>
                        </article>
                      ))}
                    </>
                  ) : (
                    <p className="text-muted-foreground py-4 text-center text-sm">
                      Belum ada eksemplar yang dipindai.
                    </p>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
