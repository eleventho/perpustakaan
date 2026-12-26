"use client";

import * as React from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export type RealtimeTopic =
  | "notifikasi"
  | "reservasi"
  | "pinjaman"
  | "perpanjangan"
  | "eksemplar"
  | "denda"
  | "pengguna"
  | "buku_tamu"
  | "kalender_operasional"
  | "literasi"
  | "opname";

interface UseRealtimeSyncOptions {
  enabled: boolean;
  konteks: "warga" | "admin" | "publik";
  userId?: string | null;
  topics: RealtimeTopic[];
  onSync: () => void;
  fallbackIntervalMs?: number;
}

/**
 * Hook sinkronisasi realtime lintas-instance (Vercel serverless & VPS):
 * 1. Berlangganan Supabase Realtime Broadcast (sinyal ringan tanpa PII).
 * 2. Berlangganan SSE lokal (/api/v1/realtime/stream) untuk latensi nol di single-node.
 * 3. Deduplikasi event (250ms), sync ulang saat reconnect/tab aktif, dan polling cadangan ringan.
 */
export function useRealtimeSync({
  enabled,
  konteks,
  userId,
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
    const recentEventIds = new Set<string>();

    const scheduleSync = (eventId?: string) => {
      if (eventId) {
        if (recentEventIds.has(eventId)) return;
        recentEventIds.add(eventId);
        if (recentEventIds.size > 100) {
          const first = recentEventIds.values().next().value;
          if (first) recentEventIds.delete(first);
        }
      }
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        onSyncRef.current();
      }, 250);
    };

    // 1. Supabase Realtime Broadcast (lintas instance serverless Vercel)
    const supabase = getSupabaseBrowserClient();
    const channelName =
      konteks === "admin"
        ? "bilik:signals:admin"
        : userId
          ? `bilik:signals:warga:${userId}`
          : "bilik:signals:public";

    const channel = supabase
      ? supabase
          .channel(channelName)
          .on("broadcast", { event: "update" }, (msg) => {
            const payload = msg?.payload as { id?: string; topic?: string } | undefined;
            if (!payload?.topic || topicSet.has(payload.topic)) {
              scheduleSync(payload?.id);
            }
          })
          .subscribe((status) => {
            if (status === "SUBSCRIBED") {
              isConnected = true;
            }
          })
      : null;

    const literasiChannel =
      supabase && konteks !== "admin" && topicSet.has("literasi")
        ? supabase
            .channel("bilik:signals:literasi")
            .on("broadcast", { event: "update" }, (msg) => {
              const payload = msg?.payload as { id?: string; topic?: string } | undefined;
              if (!payload?.topic || topicSet.has(payload.topic)) {
                scheduleSync(payload?.id);
              }
            })
            .subscribe((status) => {
              if (status === "SUBSCRIBED") {
                isConnected = true;
              }
            })
        : null;

    // 2. SSE lokal terautentikasi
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
        const parsed = JSON.parse(event.data) as { id?: string; topic?: string };
        if (!parsed?.topic || topicSet.has(parsed.topic)) {
          scheduleSync(parsed?.id);
        }
      } catch {
        scheduleSync();
      }
    });

    source.onerror = () => {
      if (!channel) {
        isConnected = false;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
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
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
      if (supabase && literasiChannel) {
        void supabase.removeChannel(literasiChannel);
      }
    };
  }, [enabled, konteks, userId, topicsKey, fallbackIntervalMs]);
}
