"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  useNotifications,
  type AppNotification,
} from "@/lib/notification-context";
import { cn } from "@/lib/utils";
import { KontrolNotifikasiPerangkat } from "@/components/notifications/kontrol-notifikasi-perangkat";
import {
  Bell,
  CheckCheck,
  Trash2,
  Check,
  AlertCircle,
  ExternalLink,
  LoaderCircle,
  ShieldAlert,
  Flag,
} from "lucide-react";

type AdminNotifTab = "sirkulasi" | "laporan";

interface AdminReportSummary {
  id: string;
  kode_laporan: string;
  ulasan_id: string;
  alasan: string;
  alasan_label: string;
  deskripsi: string | null;
  status: "menunggu" | "selesai" | "ditolak";
  created_at: string;
  jumlah_laporan_ulasan: number;
  pelapor: {
    id: string;
    nama_lengkap: string;
    nomor_induk: string;
  };
  buku: {
    id: string;
    judul: string;
    cover_url: string;
  };
  ulasan: {
    id: string;
    rating: number;
    komentar: string;
    disembunyikan: boolean;
  };
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.floor(diffMs / 60000));
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminNotifikasiPage() {
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    isLoading,
    markAsRead,
    deleteNotification,
    markAllAsRead,
    deleteAllNotifications,
  } = useNotifications();

  const [activeTab, setActiveTab] = React.useState<AdminNotifTab>("sirkulasi");
  const [reports, setReports] = React.useState<AdminReportSummary[]>([]);
  const [pendingReportCount, setPendingReportCount] = React.useState(0);
  const [isLoadingReports, setIsLoadingReports] = React.useState(true);

  const confirmDeleteAllDialogRef = React.useRef<HTMLDialogElement | null>(null);
  const [pendingBulkAction, setPendingBulkAction] = React.useState<"read" | "delete" | null>(null);
  const [pendingOpenId, setPendingOpenId] = React.useState<string | null>(null);

  const fetchReports = React.useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/laporan", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setReports(Array.isArray(json?.data) ? json.data : []);
      setPendingReportCount(typeof json?.pending_count === "number" ? json.pending_count : 0);
    } finally {
      setIsLoadingReports(false);
    }
  }, []);

  React.useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const circulationNotifications = React.useMemo(
    () =>
      notifications.filter(
        (item) => !item.href.startsWith("/admin/notifikasi/laporan/")
      ),
    [notifications]
  );

  const circulationUnreadCount = React.useMemo(
    () => circulationNotifications.filter((item) => !item.sudahDibaca).length,
    [circulationNotifications]
  );

  const handleOpenItem = async (item: AppNotification) => {
    if (pendingOpenId) return;
    if (!item.sudahDibaca) {
      setPendingOpenId(item.id);
      try {
        await markAsRead(item.id);
      } finally {
        setPendingOpenId(null);
      }
    }
    router.push(item.href);
  };

  const handleMarkAllAsRead = async () => {
    if (pendingBulkAction) return;
    setPendingBulkAction("read");
    try {
      await markAllAsRead();
    } finally {
      setPendingBulkAction(null);
    }
  };

  const openDeleteAllDialog = () => {
    confirmDeleteAllDialogRef.current?.showModal();
  };

  const closeDeleteAllDialog = () => {
    if (pendingBulkAction === "delete") return;
    confirmDeleteAllDialogRef.current?.close();
  };

  const handleConfirmDeleteAll = async () => {
    if (pendingBulkAction) return;
    setPendingBulkAction("delete");
    try {
      await deleteAllNotifications();
    } finally {
      setPendingBulkAction(null);
      confirmDeleteAllDialogRef.current?.close();
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (pendingBulkAction === "delete") return;
    const dialog = confirmDeleteAllDialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    const isOutside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
    if (isOutside) {
      closeDeleteAllDialog();
    }
  };

  return (
    <div className="space-y-5">
      <KontrolNotifikasiPerangkat />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-heading tracking-tight">
            Notifikasi Operasional Admin
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {unreadCount > 0
              ? `${unreadCount} notifikasi operasional belum dibaca`
              : "Semua notifikasi operasional sudah dibaca"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleMarkAllAsRead}
            loading={pendingBulkAction === "read"}
            loadingText="Menandai..."
            disabled={unreadCount === 0 || isLoading || pendingBulkAction !== null}
          >
            <CheckCheck className="h-4 w-4 mr-1.5" />
            Tandai Semua Dibaca
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openDeleteAllDialog}
            disabled={notifications.length === 0 || isLoading || pendingBulkAction !== null}
            className="text-destructive border-destructive/30 hover:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4 mr-1.5" />
            Hapus Semua
          </Button>
        </div>
      </div>

      {/* Tab Bergaya Chrome (Trapesium Melengkung) */}
      <div>
        <div
          role="tablist"
          aria-label="Kategori notifikasi admin"
          className="flex items-end gap-1.5 px-2 overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "sirkulasi"}
            onClick={() => setActiveTab("sirkulasi")}
            className={cn(
              "relative inline-flex min-h-[42px] shrink-0 items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer select-none",
              activeTab === "sirkulasi"
                ? "z-10 -mb-px rounded-t-2xl border border-b-0 border-border bg-card text-primary shadow-[0_-2px_8px_-4px_rgba(15,23,42,0.08)]"
                : "mb-1 rounded-t-xl border border-transparent text-muted-foreground hover:bg-muted/70 hover:text-heading"
            )}
          >
            <Bell className="h-4 w-4 shrink-0" />
            <span>Sirkulasi &amp; Peminjaman</span>
            {circulationUnreadCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                {circulationUnreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "laporan"}
            onClick={() => setActiveTab("laporan")}
            className={cn(
              "relative inline-flex min-h-[42px] shrink-0 items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer select-none",
              activeTab === "laporan"
                ? "z-10 -mb-px rounded-t-2xl border border-b-0 border-border bg-card text-primary shadow-[0_-2px_8px_-4px_rgba(15,23,42,0.08)]"
                : "mb-1 rounded-t-xl border border-transparent text-muted-foreground hover:bg-muted/70 hover:text-heading"
            )}
          >
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Laporan &amp; Moderasi</span>
            {pendingReportCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-bold text-white">
                {pendingReportCount}
              </span>
            )}
          </button>
        </div>

        {/* Konten Panel Tab */}
        <div
          role="tabpanel"
          className={cn(
            "border border-border bg-card overflow-hidden shadow-xs",
            activeTab === "sirkulasi"
              ? "rounded-b-xl rounded-tr-xl"
              : "rounded-xl"
          )}
        >
          {activeTab === "sirkulasi" ? (
            isLoading ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                Memuat notifikasi operasional...
              </div>
            ) : circulationNotifications.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Bell className="h-9 w-9 mx-auto text-muted-foreground/60" />
                <p className="text-sm font-semibold text-heading">
                  Belum ada notifikasi sirkulasi
                </p>
                <p className="text-xs text-muted-foreground">
                  Pengajuan peminjaman baru, antrean, pengembalian, dan peringatan sistem akan muncul di sini.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {circulationNotifications.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 transition-colors",
                      !item.sudahDibaca ? "bg-primary-soft/40" : "bg-card hover:bg-muted/30"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      disabled={pendingOpenId !== null}
                      aria-busy={pendingOpenId === item.id}
                      className="flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg p-1 -m-1 disabled:cursor-wait disabled:opacity-70"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        {!item.sudahDibaca && (
                          <span
                            className="h-2 w-2 rounded-full bg-primary shrink-0"
                            aria-label="Belum dibaca"
                          />
                        )}
                        {pendingOpenId === item.id ? (
                          <span role="status" className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                            <LoaderCircle aria-hidden="true" className="h-3 w-3 motion-safe:animate-spin" />
                            Membuka...
                          </span>
                        ) : (
                          <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                            {item.targetPeran === "admin_master" ? "Sistem" : "Sirkulasi"}
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {item.waktuTeks}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-heading">
                        <span className="min-w-0 flex-1 truncate">{item.judul}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {item.pesan}
                      </p>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      {!item.sudahDibaca && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => markAsRead(item.id)}
                          aria-label="Tandai sudah dibaca"
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteNotification(item.id)}
                        aria-label="Hapus notifikasi"
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : isLoadingReports ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Memuat daftar laporan ulasan...
            </div>
          ) : reports.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Flag className="h-9 w-9 mx-auto text-muted-foreground/60" />
              <p className="text-sm font-semibold text-heading">
                Belum ada laporan ulasan masuk
              </p>
              <p className="text-xs text-muted-foreground">
                Laporan ulasan dari warga yang perlu dimoderasi akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {reports.map((report) => {
                const isPending = report.status === "menunggu";
                return (
                  <Link
                    key={report.id}
                    href={`/admin/notifikasi/laporan/${report.id}`}
                    className={cn(
                      "flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 transition-colors",
                      isPending ? "bg-destructive/5 hover:bg-destructive/10" : "bg-card hover:bg-muted/30"
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isPending && (
                          <span
                            className="h-2 w-2 rounded-full bg-destructive shrink-0"
                            aria-label="Menunggu tinjauan"
                          />
                        )}
                        <span className="text-xs font-semibold uppercase tracking-wide text-destructive">
                          MODERASI ULASAN
                        </span>
                        <span className="text-xs font-mono text-muted-foreground">
                          {report.kode_laporan}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatRelativeTime(report.created_at)}
                        </span>
                        {report.jumlah_laporan_ulasan > 1 && (
                          <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                            {report.jumlah_laporan_ulasan} Laporan
                          </Badge>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-heading flex items-center gap-1.5">
                        <span className="truncate">
                          {report.pelapor.nama_lengkap} melaporkan ulasan pada buku &quot;{report.buku.judul}&quot;
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      </p>

                      <p className="text-xs text-muted-foreground">
                        Alasan: <strong className="text-foreground">{report.alasan_label}</strong>
                        {report.deskripsi ? ` - "${report.deskripsi}"` : ""}
                      </p>
                    </div>

                    <div className="shrink-0 self-start sm:self-center">
                      {report.status === "menunggu" ? (
                        <Badge variant="destructive">Menunggu Tinjauan</Badge>
                      ) : report.status === "selesai" ? (
                        <Badge variant="secondary">Selesai</Badge>
                      ) : (
                        <Badge variant="outline">Ditolak</Badge>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <dialog
        ref={confirmDeleteAllDialogRef}
        onClick={handleBackdropClick}
        onCancel={(event) => {
          if (pendingBulkAction === "delete") event.preventDefault();
        }}
        className="m-auto w-[min(calc(100%-32px),420px)] rounded-xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-foreground/40"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-heading">
              Hapus Semua Notifikasi Admin
            </h3>
            <p className="text-sm text-muted-foreground">
              Seluruh notifikasi operasional pada portal admin akan dihapus permanen. Lanjutkan?
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pendingBulkAction === "delete"}
            onClick={closeDeleteAllDialog}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={pendingBulkAction === "delete"}
            loadingText="Menghapus..."
            onClick={handleConfirmDeleteAll}
          >
            Ya, Hapus Semua
          </Button>
        </div>
      </dialog>
    </div>
  );
}
