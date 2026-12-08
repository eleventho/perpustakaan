"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  useNotifications,
  type AppNotification,
} from "@/lib/notification-context";
import { cn } from "@/lib/utils";
import {
  Bell,
  CheckCheck,
  Trash2,
  Check,
  AlertCircle,
  ExternalLink,
  LoaderCircle,
} from "lucide-react";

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

  const confirmDeleteAllDialogRef = React.useRef<HTMLDialogElement | null>(null);
  const [pendingBulkAction, setPendingBulkAction] = React.useState<"read" | "delete" | null>(null);
  const [pendingOpenId, setPendingOpenId] = React.useState<string | null>(null);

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
    <div className="space-y-6">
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

      {isLoading ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Memuat notifikasi operasional...
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center space-y-2">
          <Bell className="h-9 w-9 mx-auto text-muted-foreground/60" />
          <p className="text-sm font-semibold text-heading">
            Belum ada notifikasi operasional
          </p>
          <p className="text-xs text-muted-foreground">
            Pengajuan peminjaman baru, antrean, dan peringatan sistem akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border bg-card overflow-hidden">
          {notifications.map((item) => (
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
                <p className="text-sm font-semibold text-heading mt-1 flex items-center gap-1.5">
                  <span>{item.judul}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 leading-relaxed">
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
      )}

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
