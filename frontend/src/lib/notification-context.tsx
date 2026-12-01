"use client";

import * as React from "react";
import { useAuth } from "@/lib/auth-context";

export type NotificationCategory = "peminjaman" | "antrean" | "riwayat";

export interface AppNotification {
  id: string;
  judul: string;
  pesan: string;
  kategori: NotificationCategory;
  href: string;
  createdAt: string;
  waktuTeks: string;
  sudahDibaca: boolean;
}

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  isLoading: boolean;
  markAsRead: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteAllNotifications: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = React.createContext<NotificationContextType | undefined>(
  undefined
);

function inferCategoryAndHref(tautan?: string | null, judul?: string, pesan?: string): {
  kategori: NotificationCategory;
  href: string;
} {
  if (tautan && tautan.includes("tab=antrean")) {
    return { kategori: "antrean", href: "/profil?tab=antrean" };
  }
  if (tautan && tautan.includes("tab=riwayat")) {
    return { kategori: "riwayat", href: "/profil?tab=riwayat" };
  }
  if (tautan && tautan.includes("tab=peminjaman")) {
    return { kategori: "peminjaman", href: "/profil?tab=peminjaman" };
  }

  const text = `${judul || ""} ${pesan || ""}`.toLowerCase();
  if (text.includes("antrean") || text.includes("antre")) {
    return { kategori: "antrean", href: "/profil?tab=antrean" };
  }
  if (text.includes("riwayat") || text.includes("pekan literasi") || text.includes("e-book")) {
    return { kategori: "riwayat", href: "/profil?tab=riwayat" };
  }
  return { kategori: "peminjaman", href: "/profil?tab=peminjaman" };
}

function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Baru saja";

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} menit lalu`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return "Kemarin";
  if (diffDay < 7) return `${diffDay} hari lalu`;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = React.useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  const refreshNotifications = React.useCallback(async () => {
    if (!user?.id) {
      setNotifications([]);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/notifikasi", {
        headers: { "x-user-id": user.id },
        cache: "no-store",
      });
      if (!res.ok) {
        setNotifications([]);
        return;
      }
      const json = await res.json();
      const rows = Array.isArray(json?.data) ? json.data : [];

      const mapped: AppNotification[] = rows.map(
        (row: {
          id: string;
          judul: string;
          pesan: string;
          tautan?: string | null;
          sudah_dibaca: boolean;
          created_at: string;
        }) => {
          const { kategori, href } = inferCategoryAndHref(row.tautan, row.judul, row.pesan);
          return {
            id: row.id,
            judul: row.judul,
            pesan: row.pesan,
            kategori,
            href: row.tautan || href,
            createdAt: row.created_at,
            waktuTeks: formatRelativeTime(row.created_at),
            sudahDibaca: Boolean(row.sudah_dibaca),
          };
        }
      );

      // Urutkan dari yang paling baru ke paling lama
      mapped.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setNotifications(mapped);
    } catch {
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  const markAsRead = React.useCallback(
    async (id: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, sudahDibaca: true } : n))
      );
      if (!user?.id) return;
      try {
        await fetch(`/api/v1/notifikasi/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "x-user-id": user.id },
        });
      } catch {
        // State UI tetap terjaga; sinkronisasi DB berjalan best-effort
      }
    },
    [user?.id]
  );

  const deleteNotification = React.useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (!user?.id) return;
      try {
        await fetch(`/api/v1/notifikasi/${encodeURIComponent(id)}`, {
          method: "DELETE",
          headers: { "x-user-id": user.id },
        });
      } catch {
        // State UI tetap terjaga
      }
    },
    [user?.id]
  );

  const markAllAsRead = React.useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, sudahDibaca: true })));
    if (!user?.id) return;
    try {
      await fetch("/api/v1/notifikasi", {
        method: "PATCH",
        headers: { "x-user-id": user.id },
      });
    } catch {
      // State UI tetap terjaga
    }
  }, [user?.id]);

  const deleteAllNotifications = React.useCallback(async () => {
    setNotifications([]);
    if (!user?.id) return;
    try {
      await fetch("/api/v1/notifikasi", {
        method: "DELETE",
        headers: { "x-user-id": user.id },
      });
    } catch {
      // State UI tetap terjaga
    }
  }, [user?.id]);

  const unreadCount = React.useMemo(
    () => notifications.filter((n) => !n.sudahDibaca).length,
    [notifications]
  );

  const value = React.useMemo(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      markAsRead,
      deleteNotification,
      markAllAsRead,
      deleteAllNotifications,
      refreshNotifications,
    }),
    [
      notifications,
      unreadCount,
      isLoading,
      markAsRead,
      deleteNotification,
      markAllAsRead,
      deleteAllNotifications,
      refreshNotifications,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = React.useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications harus digunakan di dalam NotificationProvider");
  }
  return ctx;
}
