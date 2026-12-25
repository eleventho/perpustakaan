"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { OpnameStatusBadge } from "@/components/admin/opname/opname-status-badge";
import { OpnameCreateModal } from "@/components/admin/opname/opname-create-modal";
import { OpnameConfirmModal } from "@/components/admin/opname/opname-confirm-modal";
import type { OpnameSesiSummary } from "@/types/opname";

export default function StockOpnamePage() {
  const router = useRouter();
  const { toast } = useToast();

  const [sesiList, setSesiList] = React.useState<OpnameSesiSummary[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [kesalahanMuat, setKesalahanMuat] = React.useState<string | null>(null);
  const [isCheckingPrasyarat, setIsCheckingPrasyarat] = React.useState(false);

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [isCreating, setIsCreating] = React.useState(false);

  const [blockedLoanCount, setBlockedLoanCount] = React.useState<number | null>(
    null
  );

  const [confirmTarget, setConfirmTarget] =
    React.useState<OpnameSesiSummary | null>(null);
  const [isConfirming, setIsConfirming] = React.useState(false);

  const muatData = React.useCallback(async () => {
    const res = await fetch("/api/v1/admin/opname", { cache: "no-store" });
    const json = (await res.json().catch(() => null)) as {
      data?: OpnameSesiSummary[];
      detail?: string;
    } | null;
    if (!res.ok) {
      throw new Error(json?.detail || "Gagal memuat riwayat sesi stock opname.");
    }
    if (!Array.isArray(json?.data)) {
      throw new Error("Respons riwayat sesi dari server tidak valid.");
    }
    return json.data;
  }, []);

  const sinkronkanData = React.useCallback(async () => {
    try {
      setSesiList(await muatData());
      setKesalahanMuat(null);
    } catch (error) {
      const pesan =
        error instanceof Error
          ? error.message
          : "Koneksi ke server gagal saat memuat riwayat sesi stock opname.";
      setKesalahanMuat(pesan);
      console.error("Admin opname list load error:", error);
    } finally {
      setIsLoading(false);
    }
  }, [muatData]);

  const handleRetryLoad = () => {
    setIsLoading(true);
    void sinkronkanData();
  };

  React.useEffect(() => {
    let dibatalkan = false;
    void muatData()
      .then((data) => {
        if (dibatalkan) return;
        setSesiList(data);
        setKesalahanMuat(null);
      })
      .catch((error: unknown) => {
        if (dibatalkan) return;
        setKesalahanMuat(
          error instanceof Error
            ? error.message
            : "Koneksi ke server gagal saat memuat riwayat sesi stock opname."
        );
        console.error("Admin opname list load error:", error);
      })
      .finally(() => {
        if (!dibatalkan) setIsLoading(false);
      });

    return () => {
      dibatalkan = true;
    };
  }, [muatData]);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["opname"],
    onSync: sinkronkanData,
  });

  const handleClickTambahSesi = async () => {
    if (isCheckingPrasyarat) return;
    setIsCheckingPrasyarat(true);
    try {
      const res = await fetch("/api/v1/admin/opname/prasyarat", {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) {
        toast({
          message:
            json?.detail || "Gagal memeriksa prasyarat pembuatan sesi opname.",
          variant: "error",
        });
        return;
      }

      if (!json.data.dapat_dimulai) {
        setBlockedLoanCount(Number(json.data.jumlah_peminjaman_aktif) || 1);
        return;
      }

      setIsCreateOpen(true);
    } catch {
      toast({
        message: "Gagal terhubung ke server saat memeriksa peminjaman aktif.",
        variant: "error",
      });
    } finally {
      setIsCheckingPrasyarat(false);
    }
  };

  const handleCreateSession = async (payload: {
    judul: string;
    kode_akses: string;
  }) => {
    setIsCreating(true);
    try {
      const res = await fetch("/api/v1/admin/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        if (json?.code === "PINJAMAN_AKTIF_MENGHALANGI_OPNAME") {
          setIsCreateOpen(false);
          const match = String(json.detail || "").match(/\d+/);
          setBlockedLoanCount(match ? Number(match[0]) : 1);
          return;
        }
        toast({
          message: json?.detail || "Gagal membuat sesi stock opname.",
          variant: "error",
        });
        return;
      }

      setIsCreateOpen(false);
      const jumlahPengajuan = Number(
        json.data.jumlah_pengajuan_dibatalkan || 0
      );
      const jumlahAntrean = Number(json.data.jumlah_antrean_dibatalkan || 0);
      toast({
        message:
          jumlahPengajuan + jumlahAntrean > 0
            ? `Sesi "${json.data.judul}" dibuat. Dibatalkan: ${jumlahPengajuan} pengajuan peminjaman dan ${jumlahAntrean} antrean.`
            : `Sesi "${json.data.judul}" berhasil dibuat.`,
        variant: "success",
      });
      router.push(`/admin/stock-opname/${json.data.id}`);
    } catch {
      toast({
        message: "Gagal terhubung ke server saat membuat sesi.",
        variant: "error",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleConfirmSession = async (
    kodeAkses: string,
    pesanCommit?: string
  ) => {
    if (!confirmTarget || isConfirming) return;
    setIsConfirming(true);
    try {
      const res = await fetch(
        `/api/v1/admin/opname/${confirmTarget.id}/konfirmasi`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kode_akses: kodeAkses,
            pesan_commit: pesanCommit,
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          message: json?.detail || "Gagal mengonfirmasi hasil stock opname.",
          variant: "error",
        });
        return;
      }

      toast({
        message: `Hasil stock opname berhasil diterapkan (${json?.data?.jumlah_perubahan ?? 0} perubahan status).`,
        variant: "success",
      });
      setConfirmTarget(null);
      await sinkronkanData();
    } catch {
      toast({
        message: "Gagal terhubung ke server saat mengonfirmasi hasil.",
        variant: "error",
      });
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-heading flex items-center gap-2.5">
            <ClipboardCheck className="h-7 w-7 text-primary shrink-0" />
            <span>Stock Opname</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Audit fisik seluruh eksemplar buku dan terapkan hasilnya ke inventaris setelah konfirmasi.
          </p>
        </div>

        <Button
          type="button"
          onClick={handleClickTambahSesi}
          loading={isCheckingPrasyarat}
          loadingText="Memeriksa..."
          className="min-h-[44px] gap-1.5 font-semibold shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Sesi</span>
        </Button>
      </div>

      {kesalahanMuat && sesiList.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3"
        >
          <p className="text-sm text-foreground">{kesalahanMuat}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleRetryLoad}
            disabled={isLoading}
          >
            {isLoading ? "Memuat..." : "Coba lagi"}
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Memuat riwayat sesi stock opname...
        </div>
      ) : kesalahanMuat && sesiList.length === 0 ? (
        <div
          role="alert"
          className="space-y-4 rounded-xl border border-destructive/30 bg-card p-6 text-center sm:p-10"
        >
          <p className="text-sm text-foreground">{kesalahanMuat}</p>
          <Button type="button" onClick={handleRetryLoad}>
            Coba lagi
          </Button>
        </div>
      ) : sesiList.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center space-y-2">
          <ClipboardCheck className="h-9 w-9 mx-auto text-muted-foreground/60" />
          <p className="text-sm font-semibold text-heading">
            Belum ada sesi stock opname
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Pastikan seluruh peminjaman aktif telah dikembalikan, lalu tekan Tambah Sesi untuk memulai pemeriksaan fisik.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
          <div
            className="overflow-x-auto"
            role="region"
            aria-label="Daftar sesi stock opname"
            tabIndex={0}
          >
            <table className="w-full text-left text-xs border-collapse">
              <caption className="sr-only">
                Daftar riwayat sesi stock opname BILIK
              </caption>
              <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
                <tr>
                  <th scope="col" className="py-3.5 px-4">Sesi</th>
                  <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Tanggal</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Total</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Tersedia</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Rusak</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Hilang</th>
                  <th scope="col" className="py-3.5 px-4">Status</th>
                  <th scope="col" className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sesiList.map((sesi) => {
                  const tanggalTeks = new Date(sesi.dibuat_pada).toLocaleDateString(
                    "id-ID",
                    { day: "numeric", month: "short", year: "numeric" }
                  );
                  return (
                    <tr key={sesi.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-heading">
                          {sesi.judul}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="font-mono">{sesi.kode_sesi}</span>
                          <span>&middot;</span>
                          <span>{sesi.petugas_nama}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-muted-foreground">
                        {tanggalTeks}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-heading">
                        {sesi.ringkasan.total_eksemplar}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-foreground font-semibold">
                        {sesi.ringkasan.total_tersedia}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-foreground font-semibold">
                        {sesi.ringkasan.total_rusak}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-foreground font-semibold">
                        {sesi.status === "menunggu_konfirmasi" ||
                        sesi.status === "dikonfirmasi"
                          ? sesi.ringkasan.total_hilang
                          : 0}
                      </td>
                      <td className="py-3.5 px-4">
                        <OpnameStatusBadge status={sesi.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            asChild
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-auto min-h-11 text-xs gap-1"
                          >
                            <Link href={`/admin/stock-opname/${sesi.id}`}>
                              <span>
                                {sesi.status === "berlangsung"
                                  ? "Buka Sesi"
                                  : "Detail"}
                              </span>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          </Button>

                          {sesi.status === "menunggu_konfirmasi" && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => setConfirmTarget(sesi)}
                              className="h-auto min-h-11 text-xs font-semibold gap-1"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Konfirmasi</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Gagal Prasyarat: Masih Ada Peminjaman Aktif */}
      <Dialog
        open={blockedLoanCount !== null}
        onOpenChange={(open) => {
          if (!open) setBlockedLoanCount(null);
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2.5 text-primary">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <DialogTitle>Stock Opname Belum Dapat Dimulai</DialogTitle>
            </div>
            <DialogDescription className="pt-2 leading-relaxed">
              Masih terdapat <strong>{blockedLoanCount}</strong> peminjaman aktif
              yang belum diselesaikan. Silakan selesaikan seluruh proses
              pengembalian dan verifikasi kondisi buku terlebih dahulu.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setBlockedLoanCount(null)}
              className="min-h-[44px]"
            >
              Tutup
            </Button>
            <Button asChild className="min-h-[44px] font-semibold">
              <Link href="/admin/sirkulasi?tab=pengembalian">
                Buka Meja Pengembalian
              </Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <OpnameCreateModal
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        isSubmitting={isCreating}
        onSubmit={handleCreateSession}
      />

      <OpnameConfirmModal
        sesi={confirmTarget}
        open={confirmTarget !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmTarget(null);
        }}
        isSubmitting={isConfirming}
        onConfirm={handleConfirmSession}
      />
    </div>
  );
}
