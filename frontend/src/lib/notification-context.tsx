"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

export type NotificationCategory = "peminjaman" | "antrean" | "riwayat" | "sirkulasi" | "sistem";

export interface AppNotification {
  id: string;
  judul: string;
  pesan: string;
  kategori: NotificationCategory;
  targetPeran?: "warga" | "admin" | "admin_master";
  href: string;
  createdAt: string;
  waktuTeks: string;
  sudahDibaca: boolean;
}

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  isLoading: boolean;
  konteks: "warga" | "admin";
  markAsRead: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteAllNotifications: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = React.createContext<NotificationContextType | undefined>(
  undefined
);

function inferCategoryAndHref(
  tautan?: string | null,
  judul?: string,
  pesan?: string,
  targetPeran?: string
): {
  kategori: NotificationCategory;
  href: string;
} {
  if (targetPeran === "admin_master") {
    return { kategori: "sistem", href: tautan || "/admin/log-sistem" };
  }
  if (targetPeran === "admin" || (tautan && tautan.startsWith("/admin"))) {
    return { kategori: "sirkulasi", href: tautan || "/admin/sirkulasi" };
  }
  if (tautan && tautan.includes("tab=antrean")) {
    return { kategori: "antrean", href: "/profil?tab=antrean" };
  }
  if (tautan && (tautan.includes("tab=riwayat") || tautan.includes("tab=literasi"))) {
    return { kategori: "riwayat", href: "/profil?tab=literasi" };
  }
  if (tautan && tautan.includes("tab=peminjaman")) {
    return { kategori: "peminjaman", href: "/profil?tab=peminjaman" };
  }

  const text = `${judul || ""} ${pesan || ""}`.toLowerCase();
  if (text.includes("antrean") || text.includes("antre")) {
    return { kategori: "antrean", href: "/profil?tab=antrean" };
  }
  if (text.includes("riwayat") || text.includes("pekan literasi") || text.includes("e-book")) {
    return { kategori: "riwayat", href: "/profil?tab=literasi" };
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
  const userId = user?.id;
  const pathname = usePathname();
  const konteks: "warga" | "admin" = pathname?.startsWith("/admin") ? "admin" : "warga";
  const [notifications, setNotifications] = React.useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  const mapRows = React.useCallback(
    (
      rows: Array<{
        id: string;
        judul: string;
        pesan: string;
        tautan?: string | null;
        targetPeran?: "warga" | "admin" | "admin_master";
        target_peran?: "warga" | "admin" | "admin_master";
        sudahDibaca?: boolean;
        sudah_dibaca?: boolean;
        createdAt?: string;
        created_at?: string;
      }>
    ) => {
      const mapped: AppNotification[] = rows.map((row) => {
        const targetPeran = row.targetPeran ?? row.target_peran;
        const createdAt = row.createdAt ?? row.created_at ?? new Date().toISOString();
        const sudahDibaca = Boolean(row.sudahDibaca ?? row.sudah_dibaca);
        const { kategori, href } = inferCategoryAndHref(
          row.tautan,
          row.judul,
          row.pesan,
          targetPeran
        );
        return {
          id: row.id,
          judul: row.judul,
          pesan: row.pesan,
          kategori,
          targetPeran,
          href: row.tautan || href,
          createdAt,
          waktuTeks: formatRelativeTime(createdAt),
          sudahDibaca,
        };
      });

      mapped.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      return mapped;
    },
    []
  );

  const refreshNotifications = React.useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/v1/notifikasi?konteks=${konteks}`, {
        headers: { "x-user-id": userId },
        cache: "no-store",
      });
      if (!res.ok) {
        setNotifications([]);
        return;
      }
      const json = await res.json();
      const rows = Array.isArray(json?.data) ? json.data : [];
      setNotifications(mapRows(rows));
    } catch {
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId, konteks, mapRows]);

  React.useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetch(`/api/v1/notifikasi?konteks=${konteks}`, {
      headers: { "x-user-id": userId },
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const rows = Array.isArray(json?.data) ? json.data : [];
        setNotifications(mapRows(rows));
      })
      .catch(() => {
        if (!cancelled) setNotifications([]);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, konteks, mapRows]);

  useRealtimeSync({
    enabled: Boolean(userId),
    konteks,
    userId,
    topics: ["notifikasi", "literasi"],
    onSync: () => {
      refreshNotifications();
    },
  });

  const markAsRead = React.useCallback(
    async (id: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, sudahDibaca: true } : n))
      );
      if (!userId) return;
      try {
        await fetch(`/api/v1/notifikasi/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "x-user-id": userId },
        });
      } catch {
        // State UI tetap terjaga; sinkronisasi DB berjalan best-effort
      }
    },
    [userId]
  );

  const deleteNotification = React.useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (!userId) return;
      try {
        await fetch(`/api/v1/notifikasi/${encodeURIComponent(id)}`, {
          method: "DELETE",
          headers: { "x-user-id": userId },
        });
      } catch {
        // State UI tetap terjaga
      }
    },
    [userId]
  );

  const markAllAsRead = React.useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, sudahDibaca: true })));
    if (!userId) return;
    try {
      await fetch(`/api/v1/notifikasi?konteks=${konteks}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": userId,
        },
        body: JSON.stringify({ mark_all: true, konteks }),
      });
    } catch {
      // State UI tetap terjaga
    }
  }, [userId, konteks]);

  const deleteAllNotifications = React.useCallback(async () => {
    setNotifications([]);
    if (!userId) return;
    try {
      await fetch(`/api/v1/notifikasi?konteks=${konteks}`, {
        method: "DELETE",
        headers: { "x-user-id": userId },
      });
    } catch {
      // State UI tetap terjaga
    }
  }, [userId, konteks]);

  const unreadCount = React.useMemo(
    () => notifications.filter((n) => !n.sudahDibaca).length,
    [notifications]
  );

  const value = React.useMemo(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      konteks,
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
      konteks,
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
