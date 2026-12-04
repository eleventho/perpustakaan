"use client";

import * as React from "react";

export type RealtimeTopic =
  | "notifikasi"
  | "reservasi"
  | "pinjaman"
  | "perpanjangan"
  | "eksemplar"
  | "denda"
  | "pengguna"
  | "buku_tamu";

interface UseRealtimeSyncOptions {
  enabled: boolean;
  konteks: "warga" | "admin";
  topics: RealtimeTopic[];
  onSync: () => void;
  fallbackIntervalMs?: number;
}

/**
 * Hook sinkronisasi realtime berbasis SSE terautentikasi (/api/v1/realtime/stream)
 * dengan deduplikasi event, sinkronisasi ulang saat reconnect/tab aktif,
 * dan polling fallback ringan hanya ketika koneksi SSE terputus.
 */
export function useRealtimeSync({
  enabled,
  konteks,
  topics,
  onSync,
  fallbackIntervalMs = 45000,
}: UseRealtimeSyncOptions) {
  const onSyncRef = React.useRef(onSync);
  React.useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  const topicsKey = topics.join(",");

  React.useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const topicSet = new Set(topicsKey.split(",").filter(Boolean));
    let isConnected = false;
    let hasConnectedOnce = false;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;

    const scheduleSync = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        onSyncRef.current();
      }, 250);
    };

    const source = new EventSource(
      `/api/v1/realtime/stream?konteks=${encodeURIComponent(konteks)}`
    );

    source.addEventListener("connected", () => {
      const wasReconnect = hasConnectedOnce;
      isConnected = true;
      hasConnectedOnce = true;
      if (wasReconnect) {
        scheduleSync();
      }
    });

    source.addEventListener("update", (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(event.data) as { topic?: string };
        if (!parsed?.topic || topicSet.has(parsed.topic)) {
          scheduleSync();
        }
      } catch {
        scheduleSync();
      }
    });

    source.onerror = () => {
      isConnected = false;
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && !isConnected) {
        scheduleSync();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    if (fallbackIntervalMs > 0) {
      fallbackTimer = setInterval(() => {
        if (!isConnected && document.visibilityState === "visible") {
          onSyncRef.current();
        }
      }, fallbackIntervalMs);
    }

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (fallbackTimer) clearInterval(fallbackTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
      source.close();
    };
  }, [enabled, konteks, topicsKey, fallbackIntervalMs]);
}
