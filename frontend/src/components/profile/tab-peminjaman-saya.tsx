"use client";

import * as React from "react";
import Link from "next/link";
import { BookCover } from "@/components/media/book-cover";
import { Button } from "@/components/ui/button";
import { PengajuanCountdown } from "@/components/profile/pengajuan-countdown";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  AlertCircle,
} from "lucide-react";
import type { UserLoanItem, UserQueueItem } from "@/types/profile";
import { PaginationControls } from "@/components/admin/pagination-controls";

interface TabPeminjamanSayaProps {
  initialLoans: UserLoanItem[];
  initialQueues: UserQueueItem[];
  maksDurasiPerpanjanganHari: number;
  initialSubtab?: "aktif" | "riwayat" | "pengajuan";
  historyPage: number;
  historyTotal: number;
  historyTotalPages: number;
  onHistoryPageChange: (page: number) => void;
  onRefresh?: () => Promise<void> | void;
}

export function TabPeminjamanSaya({
  initialLoans,
  initialQueues,
  maksDurasiPerpanjanganHari,
  initialSubtab,
  historyPage,
  historyTotal,
  historyTotalPages,
  onHistoryPageChange,
  onRefresh,
}: TabPeminjamanSayaProps) {
  // Pinjaman dan pengajuan; antrean menunggu tampil terpisah di TabAntreanBuku.
  const [loans, setLoans] = React.useState<UserLoanItem[]>(initialLoans);
  const [prevInitialLoans, setPrevInitialLoans] = React.useState(initialLoans);
  if (initialLoans !== prevInitialLoans) {
    setPrevInitialLoans(initialLoans);
    setLoans(initialLoans);
  }
  const [ajuanList, setAjuanList] = React.useState<UserQueueItem[]>(() =>
    initialQueues.filter((q) => q.jenis === "pengajuan" && ["menunggu", "siap_diambil"].includes(q.status))
  );
  const [prevInitialQueues, setPrevInitialQueues] = React.useState(initialQueues);
  if (initialQueues !== prevInitialQueues) {
    setPrevInitialQueues(initialQueues);
    setAjuanList(
      initialQueues.filter((q) => q.jenis === "pengajuan" && ["menunggu", "siap_diambil"].includes(q.status))
    );
  }

  const activeLoans = loans.filter(
    (l) => l.status === "aktif" || l.status === "terlambat" || l.status === "perpanjangan_diajukan"
  );
  const historyLoans = loans.filter((l) => l.status === "kembali");
  const durasiPerpanjanganAwal = Math.min(7, maksDurasiPerpanjanganHari);

  const [openSections, setOpenSections] = React.useState<{
    aktif: boolean;
    pengajuan: boolean;
    riwayat: boolean;
  }>(() => ({
    aktif: initialSubtab === "aktif" || (initialSubtab === undefined && activeLoans.length > 0),
    pengajuan:
      initialSubtab === "pengajuan" || (initialSubtab === undefined && ajuanList.length > 0),
    riwayat:
      initialSubtab === "riwayat" ||
      (initialSubtab === undefined && activeLoans.length === 0 && ajuanList.length === 0),
  }));

  const toggleSection = (key: "aktif" | "pengajuan" | "riwayat") => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Perpanjangan Modal State & Native Dialog Ref
  const [extendTarget, setExtendTarget] = React.useState<UserLoanItem | null>(null);
  const [extendReason, setExtendReason] = React.useState("");
  const [extendDuration, setExtendDuration] = React.useState("7");
  const [isSubmittingExtend, setIsSubmittingExtend] = React.useState(false);
  const extendDialogRef = React.useRef<HTMLDialogElement | null>(null);

  // Pembatalan Ajuan Peminjaman State & Native Dialog Ref
  const [cancelAjuanTarget, setCancelAjuanTarget] = React.useState<UserQueueItem | null>(null);
  const [isCancellingAjuan, setIsCancellingAjuan] = React.useState(false);
  const cancelAjuanDialogRef = React.useRef<HTMLDialogElement | null>(null);
  const lastCancelTriggerRef = React.useRef<HTMLButtonElement | null>(null);

  // Toast State with Timer Cleanup
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  const showToast = React.useCallback((msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Buka dialog perpanjangan
  const openExtendDialog = (loan: UserLoanItem) => {
    setExtendTarget(loan);
    setExtendReason("");
    setExtendDuration(String(durasiPerpanjanganAwal));
    extendDialogRef.current?.showModal();
  };

  const closeExtendDialog = () => {
    extendDialogRef.current?.close();
    setExtendTarget(null);
    setExtendReason("");
  };

  // Submit perpanjangan
  const handleConfirmExtend = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = extendTarget;
    const alasan = extendReason.trim();
    if (!target || isSubmittingExtend) return;
    const durasiDiminta = Number(extendDuration);
    if (
      !Number.isSafeInteger(durasiDiminta) ||
      durasiDiminta < 1 ||
      durasiDiminta > maksDurasiPerpanjanganHari
    ) {
      showToast(`Pilih durasi antara 1 sampai ${maksDurasiPerpanjanganHari} hari.`);
      return;
    }
    setIsSubmittingExtend(true);

    try {
      const res = await fetch(`/api/v1/pinjaman/${target.id}/perpanjangan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durasi_hari_diminta: durasiDiminta,
          alasan,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.detail || "Gagal mengajukan perpanjangan.");
        return;
      }

      setLoans((prev) =>
        prev.map((l) =>
          l.id === target.id
            ? {
                ...l,
                status: "perpanjangan_diajukan",
                bisa_diperpanjang: false,
                alasan_perpanjangan: alasan,
              }
            : l
        )
      );

      try {
        await onRefresh?.();
      } catch (error) {
        console.error("Penyegaran peminjaman setelah perpanjangan gagal:", error);
        showToast("Perpanjangan berhasil diajukan, tetapi daftar belum diperbarui.");
      }
      closeExtendDialog();
      showToast(`Permohonan perpanjangan ${durasiDiminta} hari berhasil diajukan.`);
    } catch (error) {
      console.error("Pengajuan perpanjangan gagal:", error);
      showToast("Gagal terhubung ke server saat mengajukan perpanjangan.");
    } finally {
      setIsSubmittingExtend(false);
    }
  };

  // Buka dialog pembatalan ajuan peminjaman
  const openCancelAjuanDialog = (item: UserQueueItem, e: React.MouseEvent<HTMLButtonElement>) => {
    lastCancelTriggerRef.current = e.currentTarget;
    setCancelAjuanTarget(item);
    cancelAjuanDialogRef.current?.showModal();
  };

  const closeCancelAjuanDialog = () => {
    cancelAjuanDialogRef.current?.close();
    setCancelAjuanTarget(null);
    lastCancelTriggerRef.current?.focus();
  };

  // Submit batal ajuan peminjaman
  const handleConfirmCancelAjuan = async () => {
    if (!cancelAjuanTarget || isCancellingAjuan) return;
    setIsCancellingAjuan(true);
    try {
      const res = await fetch(`/api/v1/reservasi/${cancelAjuanTarget.id}/batal`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.detail || "Gagal membatalkan pengajuan peminjaman.");
        return;
      }

      setAjuanList((prev) => prev.filter((q) => q.id !== cancelAjuanTarget.id));
      try {
        await onRefresh?.();
      } catch (error) {
        console.error("Penyegaran pengajuan setelah pembatalan gagal:", error);
        showToast("Pengajuan berhasil dibatalkan, tetapi daftar belum diperbarui.");
      }
      closeCancelAjuanDialog();
      showToast("Pengajuan peminjaman berhasil dibatalkan.");
    } catch (error) {
      console.error("Pembatalan pengajuan peminjaman gagal:", error);
      showToast("Gagal terhubung ke server saat membatalkan pengajuan.");
    } finally {
      setIsCancellingAjuan(false);
    }
  };

  const handleExpiredAjuan = React.useCallback(
    async (reservasiId: string): Promise<number | null> => {
      let res: Response;
      try {
        res = await fetch(`/api/v1/reservasi/${reservasiId}/kedaluwarsa`, {
          method: "POST",
        });
      } catch (error) {
        console.error("Pemrosesan kedaluwarsa pengajuan gagal:", error);
        showToast("Gagal terhubung ke server saat memproses pengajuan.");
        return null;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.detail || "Gagal memproses pengajuan yang melewati batas pengambilan.");
        return null;
      }

      if (data?.data?.status === "siap_diambil") {
        const waktuTenggat = Date.parse(data.data.waktu_tenggat || "");
        const waktuServer = Date.parse(data.data.waktu_server || "");
        if (!Number.isFinite(waktuTenggat) || !Number.isFinite(waktuServer)) {
          console.error("Respons pemrosesan pengajuan tidak menyertakan waktu server yang valid.");
          showToast("Waktu pengajuan belum dapat diverifikasi. Muat ulang halaman.");
          return null;
        }
        return Math.min(30_000, Math.max(1_000, waktuTenggat - waktuServer + 250));
      }

      try {
        await onRefresh?.();
      } catch (error) {
        console.error("Penyegaran daftar setelah pengajuan kedaluwarsa gagal:", error);
        showToast("Status pengajuan diperbarui, tetapi daftar belum dapat dimuat ulang.");
      }
      return null;
    },
    [onRefresh, showToast]
  );

  // Dismiss saat klik backdrop dialog
  const handleDialogBackdropClick = (
    e: React.MouseEvent<HTMLDialogElement>,
    dialog: HTMLDialogElement | null,
    closeFn: () => void
  ) => {
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    const isInDialog = (
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom
    );
    if (!isInDialog) {
      closeFn();
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Feedback (Accessible Live Region) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl bg-heading px-4 py-3 text-card shadow-lg border border-border/20 text-xs sm:text-sm animate-in fade-in duration-200"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Halaman (Tablet & Desktop) */}
      <div className="hidden lg:block">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-heading">
          Peminjaman Buku
        </h2>
      </div>

      {/* Accordion 3 Bagian: Sedang Dipinjam, Pengajuan Peminjaman, Riwayat Peminjaman */}
      <div className="bg-background divide-y divide-border overflow-hidden lg:rounded-xl lg:border lg:border-border lg:bg-card lg:shadow-xs">
        {/* 1. Sedang Dipinjam */}
        <section aria-labelledby="section-sedang-dipinjam">
          <button
            id="section-sedang-dipinjam"
            type="button"
            aria-expanded={openSections.aktif}
            onClick={() => toggleSection("aktif")}
            className="flex w-full min-h-[52px] items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors duration-200 hover:bg-muted/40 sm:px-6 cursor-pointer"
          >
            <span className="text-sm font-bold text-heading">
              Sedang Dipinjam ({activeLoans.length})
            </span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)]",
                openSections.aktif && "rotate-180"
              )}
            />
          </button>

          {openSections.aktif && (
            <div className="border-t border-border/70 divide-y divide-border/70">
              {activeLoans.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground sm:px-6">
                  Tidak ada buku yang sedang dipinjam saat ini.
                </div>
              ) : (
                activeLoans.map((loan) => {
                  const isLate = loan.status === "terlambat" || loan.sisa_hari < 0;
                  return (
                    <div
                      key={loan.id}
                      className={cn(
                        "p-4 sm:px-6 sm:py-4 space-y-3 transition-colors",
                        isLate && "bg-danger-bg/60"
                      )}
                    >
                      <Link
                        href={`/profil/peminjaman/${loan.id}`}
                        className="group flex items-center gap-3.5 sm:gap-4"
                      >
                        <div className="relative w-14 sm:w-16 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-muted/20 shadow-xs">
                          <BookCover
                            src={loan.cover_url}
                            judul={loan.judul_buku}
                            kategoriSlug={loan.kategori.toLowerCase().replace(/ & /g, "-").replace(/\s+/g, "-")}
                            fit="cover"
                            borderless
                            className="w-full aspect-[2/3]"
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="text-sm font-bold text-heading leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                            {loan.judul_buku}
                          </h3>
                          <p className="text-xs text-muted-foreground truncate">
                            {loan.penulis_buku}
                          </p>
                          <div className="text-xs text-muted-foreground space-y-0.5 pt-0.5">
                            <p>Dipinjam: {loan.tanggal_pinjam}</p>
                            <p>Kode Peminjaman: <span className="font-mono font-semibold text-foreground">{loan.kode_pinjaman}</span></p>
                            <p>
                              Jatuh Tempo:{" "}
                              <strong className={isLate ? "text-danger-fg" : "text-foreground"}>
                                {loan.tanggal_jatuh_tempo}
                              </strong>
                            </p>
                          </div>
                        </div>

                        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                      </Link>

                      <div className="flex flex-wrap items-center justify-end gap-2 pl-[4.375rem] sm:pl-[5rem]">
                        {loan.status === "perpanjangan_diajukan" ? (
                          <span className="rounded-md border border-amber-300 bg-warning-bg px-2.5 py-1 text-[11px] font-medium text-warning-fg">
                            Perpanjangan Menunggu Verifikasi
                          </span>
                        ) : loan.bisa_diperpanjang ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openExtendDialog(loan)}
                            className="min-h-[38px] border-primary/40 text-xs font-semibold text-primary hover:bg-primary-soft"
                          >
                            Ajukan Perpanjangan
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>

        {/* 2. Pengajuan Peminjaman */}
        <section aria-labelledby="section-pengajuan-peminjaman">
          <button
            id="section-pengajuan-peminjaman"
            type="button"
            aria-expanded={openSections.pengajuan}
            onClick={() => toggleSection("pengajuan")}
            className="flex w-full min-h-[52px] items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors duration-200 hover:bg-muted/40 sm:px-6 cursor-pointer"
          >
            <span className="text-sm font-bold text-heading">
              Pengajuan Peminjaman ({ajuanList.length})
            </span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)]",
                openSections.pengajuan && "rotate-180"
              )}
            />
          </button>

          {openSections.pengajuan && (
            <div className="border-t border-border/70 divide-y divide-border/70">
              {ajuanList.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground sm:px-6">
                  Tidak ada pengajuan peminjaman aktif saat ini.
                </div>
              ) : (
                ajuanList.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-[4rem_minmax(0,1fr)_2.75rem] items-stretch gap-x-3 p-3 sm:grid-cols-[5rem_minmax(0,1fr)_2.75rem] sm:gap-x-4 sm:px-6 sm:py-4"
                  >
                    <div className="relative w-16 shrink-0 self-center overflow-hidden rounded-lg border border-border/80 bg-muted/20 shadow-xs sm:w-20">
                      <BookCover
                        src={item.cover_url}
                        judul={item.judul_buku}
                        kategoriSlug={item.kategori.toLowerCase().replace(/ & /g, "-").replace(/\s+/g, "-")}
                        fit="cover"
                        borderless
                        className="w-full aspect-[2/3]"
                      />
                    </div>

                    <div className="flex min-w-0 flex-col justify-between gap-2">
                      <Link
                        href={`/profil/peminjaman/${item.id}`}
                        className="group min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-heading transition-colors group-hover:text-primary">
                          {item.judul_buku}
                        </h3>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.penulis_buku}
                        </p>
                        {item.status === "siap_diambil" && item.waktu_tenggat ? (
                          <PengajuanCountdown
                            reservasiId={item.id}
                            waktuTenggat={item.waktu_tenggat}
                            onKedaluwarsa={handleExpiredAjuan}
                          />
                        ) : (
                          <p className="pt-0.5 text-xs text-muted-foreground">
                            Diajukan: {item.waktu_pengajuan}
                          </p>
                        )}
                      </Link>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => openCancelAjuanDialog(item, e)}
                        className="min-h-[44px] max-w-full self-start whitespace-normal border-destructive text-left text-xs text-destructive hover:bg-danger-bg sm:min-h-[38px]"
                      >
                        Batalkan Pengajuan
                      </Button>
                    </div>

                    <Link
                      href={`/profil/peminjaman/${item.id}`}
                      aria-label={`Lihat detail pengajuan peminjaman ${item.judul_buku}`}
                      className="flex h-11 w-11 self-center items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <ChevronRight aria-hidden="true" className="h-5 w-5" />
                    </Link>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* 3. Riwayat Peminjaman */}
        <section aria-labelledby="section-riwayat-peminjaman">
          <button
            id="section-riwayat-peminjaman"
            type="button"
            aria-expanded={openSections.riwayat}
            onClick={() => toggleSection("riwayat")}
            className="flex w-full min-h-[52px] items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors duration-200 hover:bg-muted/40 sm:px-6 cursor-pointer"
          >
            <span className="text-sm font-bold text-heading">
              Riwayat Peminjaman ({historyTotal})
            </span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)]",
                openSections.riwayat && "rotate-180"
              )}
            />
          </button>

          {openSections.riwayat && (
            <div className="border-t border-border/70 divide-y divide-border/70">
              {historyLoans.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground sm:px-6">
                  Belum ada riwayat buku yang dikembalikan.
                </div>
              ) : (
                <>
                  {historyLoans.map((loan) => {
                  const hasFine = (loan.denda_nominal ?? 0) > 0;
                  return (
                    <Link
                      key={loan.id}
                      href={`/profil/peminjaman/${loan.id}`}
                      className={cn(
                        "group flex items-center gap-3.5 p-4 transition-colors sm:gap-4 sm:px-6 sm:py-4",
                        hasFine
                          ? "bg-danger-bg/60 hover:bg-danger-bg/80"
                          : "hover:bg-muted/30"
                      )}
                    >
                      <div className="relative w-14 sm:w-16 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-muted/20 shadow-xs">
                        <BookCover
                          src={loan.cover_url}
                          judul={loan.judul_buku}
                          kategoriSlug={loan.kategori.toLowerCase().replace(/ & /g, "-").replace(/\s+/g, "-")}
                          fit="cover"
                          borderless
                          className="w-full aspect-[2/3]"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-sm font-bold text-heading leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                          {loan.judul_buku}
                        </h3>
                        <p className="text-xs text-muted-foreground truncate">
                          {loan.penulis_buku}
                        </p>
                        <div className="text-xs text-muted-foreground space-y-0.5 pt-0.5">
                          <p>Dipinjam: {loan.tanggal_pinjam}</p>
                          <p>Kode Peminjaman: <span className="font-mono font-semibold text-foreground">{loan.kode_pinjaman}</span></p>
                          <p>Dikembalikan: {loan.tanggal_kembali}</p>
                        </div>
                        {hasFine && (
                          <div className="pt-1">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger-fg">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>
                                Terlambat · Denda Rp{(loan.denda_nominal ?? 0).toLocaleString("id-ID")}
                              </span>
                            </span>
                          </div>
                        )}
                      </div>

                      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                    </Link>
                  );
                  })}
                  <div className="p-4 sm:px-6">
                    <PaginationControls
                      page={historyPage}
                      totalPages={historyTotalPages}
                      total={historyTotal}
                      limit={20}
                      itemCount={historyLoans.length}
                      label="Navigasi riwayat peminjaman"
                      onPageChange={onHistoryPageChange}
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Native HTML Dialog: Ajukan Perpanjangan */}
      <dialog
        ref={extendDialogRef}
        onClick={(e) => {
          handleDialogBackdropClick(e, extendDialogRef.current, closeExtendDialog);
        }}
        onClose={closeExtendDialog}
        aria-labelledby="extend-modal-title"
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-2xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/50 backdrop:backdrop-blur-xs"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <FileText className="h-5 w-5 text-primary" />
            <h3 id="extend-modal-title" className="text-base font-bold text-heading">
              Ajukan Perpanjangan Pinjaman
            </h3>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            Durasi bawaan {durasiPerpanjanganAwal} hari. Admin perpustakaan menentukan durasi akhir dan dapat menyesuaikan permintaan Anda.
          </p>

          <form onSubmit={handleConfirmExtend} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="extend-duration" className="text-xs font-semibold text-heading">
                Durasi perpanjangan (hari) <span className="text-destructive">*</span>
              </label>
              <input
                id="extend-duration"
                name="durasi_hari_diminta"
                type="number"
                inputMode="numeric"
                min={1}
                max={maksDurasiPerpanjanganHari}
                step={1}
                required
                autoFocus
                value={extendDuration}
                onChange={(event) => setExtendDuration(event.target.value)}
                aria-describedby="extend-duration-hint"
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p id="extend-duration-hint" className="text-xs text-muted-foreground">
                Pilih 1 sampai {maksDurasiPerpanjanganHari} hari.
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="extend-reason" className="text-xs font-semibold text-heading">
                Alasan Perpanjangan <span className="text-destructive">*</span>
              </label>
              <textarea
                id="extend-reason"
                name="alasan"
                required
                rows={3}
                value={extendReason}
                onChange={(e) => setExtendReason(e.target.value)}
                placeholder="Contoh: Masih menyelesaikan referensi modul laporan SIJA."
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={closeExtendDialog}
                disabled={isSubmittingExtend}
                className="min-h-11 border-border text-xs text-muted-foreground"
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                loading={isSubmittingExtend}
                loadingText="Mengirim permohonan..."
                className="min-h-11 bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                Kirim Permohonan
              </Button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Native HTML Dialog: Konfirmasi Batal Ajuan Peminjaman */}
      <dialog
        ref={cancelAjuanDialogRef}
        onClick={(e) => {
          if (!isCancellingAjuan) {
            handleDialogBackdropClick(e, cancelAjuanDialogRef.current, closeCancelAjuanDialog);
          }
        }}
        onCancel={(event) => {
          if (isCancellingAjuan) event.preventDefault();
        }}
        onClose={closeCancelAjuanDialog}
        aria-labelledby="cancel-modal-title"
        className="m-auto rounded-2xl bg-card text-card-foreground p-6 shadow-2xl border border-border backdrop:bg-black/50 backdrop:backdrop-blur-xs max-w-sm w-[calc(100%-2rem)]"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 text-warning-fg">
            <AlertCircle className="h-6 w-6 shrink-0" />
            <h3 id="cancel-modal-title" className="text-base font-bold text-heading">
              Batalkan Pengajuan?
            </h3>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Apakah Anda yakin ingin membatalkan pengajuan peminjaman ini?
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeCancelAjuanDialog}
              disabled={isCancellingAjuan}
              className="text-xs text-muted-foreground border-border min-h-[38px]"
            >
              Kembali
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmCancelAjuan}
              loading={isCancellingAjuan}
              loadingText="Membatalkan..."
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-semibold min-h-[38px]"
            >
              Ya, Batalkan
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
