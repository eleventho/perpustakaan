"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

export function PublicCatalogRealtimeSync() {
  const router = useRouter();
  const refresh = React.useCallback(() => router.refresh(), [router]);

  useRealtimeSync({
    enabled: true,
    konteks: "publik",
    topics: ["eksemplar"],
    onSync: refresh,
  });

  return null;
}
