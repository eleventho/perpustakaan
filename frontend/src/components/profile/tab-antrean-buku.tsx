"use client";

import * as React from "react";
import Link from "next/link";
import { BookCover } from "@/components/media/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  Clock,
  CheckCircle2,
  Users,
  Copy,
  Check,
  AlertCircle,
  X,
} from "lucide-react";
import type { UserQueueItem } from "@/types/profile";

interface TabAntreanBukuProps {
  initialQueues: UserQueueItem[];
  onRefresh?: () => Promise<void> | void;
}

export function TabAntreanBuku({ initialQueues, onRefresh }: TabAntreanBukuProps) {
  const { toast } = useToast();
  // Hanya tampilkan daftar buku yang sedang diantrekan oleh pengguna
  const [queues, setQueues] = React.useState<UserQueueItem[]>(() =>
    initialQueues.filter((q) => q.jenis === "antrean" && ["menunggu", "siap_diambil"].includes(q.status))
  );
  const [prevInitialQueues, setPrevInitialQueues] = React.useState(initialQueues);
  if (initialQueues !== prevInitialQueues) {
    setPrevInitialQueues(initialQueues);
    setQueues(
      initialQueues.filter((q) => q.jenis === "antrean" && ["menunggu", "siap_diambil"].includes(q.status))
    );
  }
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<UserQueueItem | null>(null);
  const [isCancelling, setIsCancelling] = React.useState(false);
  const cancelDialogRef = React.useRef<HTMLDialogElement | null>(null);

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const openCancelDialog = (item: UserQueueItem) => {
    setCancelTarget(item);
    cancelDialogRef.current?.showModal();
  };

  const closeCancelDialog = () => {
    cancelDialogRef.current?.close();
    setCancelTarget(null);
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || isCancelling) return;
    setIsCancelling(true);
    try {
      const res = await fetch(`/api/v1/reservasi/${cancelTarget.id}/batal`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast({ message: data?.detail || "Gagal membatalkan antrean.", variant: "error" });
        return;
      }

      setQueues((prev) => prev.filter((q) => q.id !== cancelTarget.id));
      closeCancelDialog();
      toast({ message: "Antrean berhasil dibatalkan.", variant: "success" });
      try {
        await onRefresh?.();
      } catch (error) {
        console.error("Penyegaran antrean setelah pembatalan gagal:", error);
        toast({
          message: "Antrean berhasil dibatalkan, tetapi daftar belum diperbarui.",
          variant: "warning",
        });
      }
    } catch (error) {
      console.error("Pembatalan antrean gagal:", error);
      toast({ message: "Gagal terhubung ke server saat membatalkan antrean.", variant: "error" });
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="hidden lg:block">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-heading">
          Antrean Buku
        </h2>
      </div>

      <div className="bg-background lg:bg-card lg:rounded-xl lg:border lg:border-border lg:p-6 lg:shadow-xs">
        {queues.length === 0 ? (
          <div className="px-4 py-12 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Users className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-heading">
                Tidak Ada Antrean Buku Aktif
              </p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Anda belum memiliki buku yang sedang diantrekan saat ini.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="mt-2">
              <Link href="/pencarian">Jelajahi Pencarian Buku</Link>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border lg:divide-y-0 lg:space-y-4">
            {queues.map((item) => {
              const isReady = item.status === "siap_diambil";

              return (
                <div
                  key={item.id}
                  className="p-4 flex flex-col md:flex-row gap-4 md:gap-5 items-start md:items-center justify-between lg:rounded-xl lg:border lg:border-border lg:bg-background/50 lg:p-5"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <Link
                      href={`/buku/${item.buku_id}`}
                      className="relative block w-16 sm:w-20 shrink-0 overflow-hidden rounded-xl border border-border/80 shadow-md bg-muted/20"
                    >
                      <BookCover
                        src={item.cover_url}
                        judul={item.judul_buku}
                        kategoriSlug={item.kategori
                          .toLowerCase()
                          .replace(/ & /g, "-")
                          .replace(/\s+/g, "-")}
                        fit="cover"
                        borderless
                        className="w-full aspect-[2/3]"
                      />
                    </Link>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={isReady ? "tersedia" : "perhatian"}>
                          {isReady ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              Siap Diambil
                            </>
                          ) : (
                            <>
                              <Clock className="h-3 w-3" />
                              Posisi Antrean #{item.nomor_antrean || 1}
                              {item.total_antrean ? ` dari ${item.total_antrean}` : ""}
                            </>
                          )}
                        </Badge>
                        <span className="text-xs font-medium text-muted-foreground">
                          {item.jenis === "booking" ? "Pengajuan Peminjaman" : "Antrean Buku"}
                        </span>
                      </div>

                      <Link
                        href={`/buku/${item.buku_id}`}
                        className="block text-sm sm:text-base font-bold text-heading hover:text-primary transition-colors leading-snug"
                      >
                        {item.judul_buku}
                      </Link>
                      <p className="text-xs text-muted-foreground">{item.penulis_buku}</p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-secondary-text">
                        <span>
                          Diajukan: <strong>{item.waktu_pengajuan}</strong>
                        </span>
                        <span>
                          Ketersediaan:{" "}
                          <strong className={isReady ? "text-emerald-700" : "text-amber-700"}>
                            {isReady ? "Tersedia di Meja Sirkulasi" : "Menunggu Pengembalian"}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="w-full md:w-auto shrink-0 flex flex-col items-start md:items-end gap-2.5 pt-3 md:pt-0 border-t md:border-t-0 border-border">
                    {item.kode_booking && (
                      <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs">
                        <span className="text-muted-foreground">Kode Pengajuan:</span>
                        <span className="font-mono font-bold text-primary">
                          {item.kode_booking}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(item.kode_booking!)}
                          className="text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                          aria-label="Salin kode pengajuan"
                        >
                          {copiedCode === item.kode_booking ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    )}

                    {isReady && item.sisa_waktu_teks && item.sisa_waktu_teks !== "-" && (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-warning-bg border border-amber-300 px-3 py-1 rounded-lg">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>Batas Pengambilan: {item.sisa_waktu_teks}</span>
                      </div>
                    )}

                    {!isReady && item.sisa_waktu_teks && item.sisa_waktu_teks !== "-" && (
                      <p className="text-xs text-muted-foreground">
                        {item.sisa_waktu_teks}
                      </p>
                    )}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openCancelDialog(item)}
                      className="text-xs text-destructive border-destructive/30 hover:bg-danger-bg min-h-[38px]"
                    >
                      Batalkan {item.jenis === "booking" ? "Pengajuan" : "Antrean"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dialog Konfirmasi Pembatalan */}
      <dialog
        ref={cancelDialogRef}
        onClose={closeCancelDialog}
        onCancel={(event) => {
          if (isCancelling) event.preventDefault();
        }}
        aria-labelledby="cancel-queue-title"
        className="m-auto rounded-2xl bg-card text-card-foreground p-6 shadow-2xl border border-border backdrop:bg-black/50 backdrop:backdrop-blur-xs max-w-sm w-[calc(100%-2rem)]"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-warning-fg">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <h3 id="cancel-queue-title" className="text-base font-bold text-heading">
                Batalkan Antrean?
              </h3>
            </div>
            <button
              type="button"
              onClick={closeCancelDialog}
              disabled={isCancelling}
              className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              aria-label="Tutup dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Apakah Anda yakin ingin membatalkan{" "}
            {cancelTarget?.jenis === "booking" ? "pengajuan peminjaman" : "antrean"} untuk buku{" "}
            <strong>{cancelTarget?.judul_buku}</strong>?
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeCancelDialog}
              disabled={isCancelling}
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmCancel}
              loading={isCancelling}
              loadingText="Membatalkan..."
            >
              Ya, Batalkan
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
