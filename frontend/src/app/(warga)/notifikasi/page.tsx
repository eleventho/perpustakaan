"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useNotifications,
  type AppNotification,
  type NotificationCategory,
} from "@/lib/notification-context";
import { cn } from "@/lib/utils";
import { KontrolNotifikasiPerangkat } from "@/components/notifications/kontrol-notifikasi-perangkat";
import {
  Bell,
  ChevronRight,
  CheckCheck,
  Trash2,
  MoreVertical,
  Check,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  peminjaman: "Peminjaman",
  antrean: "Antrean Buku",
  riwayat: "Riwayat Membaca",
  sirkulasi: "Sirkulasi",
  sistem: "Sistem",
};

export default function NotifikasiPage() {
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
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <UtilityBar />
      <Header />

      <main className="flex-1 py-6 pb-24 md:py-8">
        <div className="mx-auto w-[min(calc(100%-32px),960px)] sm:w-[min(calc(100%-48px),960px)] space-y-6">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex"
          >
            <Link href="/" className="hover:text-primary transition-colors font-medium">
              Beranda
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
            <span className="font-semibold text-heading">Notifikasi</span>
          </nav>

          {/* Header & Tindakan Global */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-heading">
                Notifikasi
              </h1>
              <p className="text-xs text-muted-foreground">
                {notifications.length > 0
                  ? `${notifications.length} notifikasi · ${unreadCount} belum dibaca`
                  : "Semua pembaruan aktivitas perpustakaan Anda."}
              </p>
            </div>

            {notifications.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={unreadCount === 0 || pendingBulkAction !== null}
                  loading={pendingBulkAction === "read"}
                  loadingText="Menandai..."
                  onClick={handleMarkAllAsRead}
                  className="gap-1.5 text-xs"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Tandai Semua Sudah Dibaca</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pendingBulkAction !== null}
                  onClick={openDeleteAllDialog}
                  className="gap-1.5 text-xs text-destructive border-destructive/30 hover:bg-danger-bg"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus Semua Notifikasi</span>
                </Button>
              </div>
            )}
          </div>

          <KontrolNotifikasiPerangkat />

          {/* Daftar Notifikasi Berbasis Teks Tanpa Card Kompleks */}
          {isLoading ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              Memuat notifikasi...
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Bell className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-heading">
                  Belum Ada Notifikasi
                </p>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Pemberitahuan mengenai peminjaman, antrean buku, dan riwayat membaca Anda akan tampil di halaman ini.
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-2">
                <Link href="/pencarian">Jelajahi Pencarian Buku</Link>
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {notifications.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "py-4 flex items-start justify-between gap-4 transition-colors",
                    !item.sudahDibaca ? "bg-primary-soft/20 -mx-3 px-3 rounded-lg" : ""
                  )}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenItem(item)}
                    disabled={pendingOpenId !== null}
                    aria-busy={pendingOpenId === item.id}
                    className="flex-1 min-w-0 text-left space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md cursor-pointer group disabled:cursor-wait disabled:opacity-70"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      {pendingOpenId === item.id ? (
                        <span role="status" className="inline-flex items-center gap-1 font-semibold text-primary">
                          <LoaderCircle aria-hidden="true" className="h-3 w-3 motion-safe:animate-spin" />
                          Membuka...
                        </span>
                      ) : (
                        <span className="font-semibold text-primary">
                          {CATEGORY_LABELS[item.kategori]}
                        </span>
                      )}
                      <span>·</span>
                      <span>{item.waktuTeks}</span>
                      {!item.sudahDibaca && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-primary">
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                            Belum dibaca
                          </span>
                        </>
                      )}
                    </div>

                    <p
                      className={cn(
                        "line-clamp-1 text-sm leading-snug group-hover:text-primary transition-colors",
                        !item.sudahDibaca
                          ? "font-bold text-heading"
                          : "font-medium text-foreground/80"
                      )}
                    >
                      {item.judul}
                    </p>

                    <p
                      className={cn(
                        "line-clamp-2 text-xs leading-relaxed text-muted-foreground"
                      )}
                    >
                      {item.pesan}
                    </p>
                  </button>

                  {/* Menu Tindakan Individu (Ikon Tiga Titik) */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="shrink-0 flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                        aria-label={`Tindakan untuk notifikasi ${item.judul}`}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      {!item.sudahDibaca && (
                        <DropdownMenuItem
                          onClick={() => markAsRead(item.id)}
                          className="gap-2 text-xs cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Tandai Sudah Dibaca</span>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        onClick={() => deleteNotification(item.id)}
                        className="gap-2 text-xs text-destructive focus:text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      {/* Modal Konfirmasi Hapus Semua Notifikasi (Native <dialog> sesuai modern-web-guidance) */}
      <dialog
        ref={confirmDeleteAllDialogRef}
        onClick={handleBackdropClick}
        onClose={closeDeleteAllDialog}
        onCancel={(event) => {
          if (pendingBulkAction === "delete") event.preventDefault();
        }}
        aria-labelledby="delete-all-notif-title"
        className="m-auto rounded-2xl bg-card text-card-foreground p-6 shadow-2xl border border-border backdrop:bg-black/50 backdrop:backdrop-blur-xs max-w-sm w-[calc(100%-2rem)]"
        {...({ closedby: "any" } as Record<string, string>)}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 text-destructive">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <h2 id="delete-all-notif-title" className="text-base font-bold text-heading">
              Hapus Semua Notifikasi?
            </h2>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Seluruh notifikasi pada akun Anda akan dihapus secara permanen dan tidak dapat dikembalikan.
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              autoFocus
              disabled={pendingBulkAction === "delete"}
              onClick={closeDeleteAllDialog}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={pendingBulkAction === "delete"}
              loadingText="Menghapus..."
              onClick={handleConfirmDeleteAll}
            >
              Ya, Hapus Semua
            </Button>
          </div>
        </div>
      </dialog>

      <Footer />
      <MobileNav />
    </div>
  );
}
