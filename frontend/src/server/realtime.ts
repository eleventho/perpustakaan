import { EventEmitter } from "events";

export type RealtimeTopic =
  | "notifikasi"
  | "reservasi"
  | "pinjaman"
  | "perpanjangan"
  | "eksemplar"
  | "denda"
  | "pengguna"
  | "buku_tamu";

export interface RealtimeEventPayload {
  id: string;
  topic: RealtimeTopic;
  action: "created" | "updated" | "deleted";
  pengguna_id?: string | null;
  target_peran?: "warga" | "admin" | "admin_master" | "all";
  entity_id?: string;
  timestamp: string;
}

const globalForRealtime = globalThis as unknown as {
  bilikRealtimeBus?: EventEmitter;
};

const bus =
  globalForRealtime.bilikRealtimeBus ??
  (() => {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    return emitter;
  })();

if (!globalForRealtime.bilikRealtimeBus) {
  globalForRealtime.bilikRealtimeBus = bus;
}

export function emitRealtimeEvent(
  event: Omit<RealtimeEventPayload, "id" | "timestamp">
) {
  const payload: RealtimeEventPayload = {
    ...event,
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
  };
  bus.emit("bilik:realtime", payload);
}

export function subscribeRealtimeEvents(
  listener: (event: RealtimeEventPayload) => void
): () => void {
  bus.on("bilik:realtime", listener);
  return () => {
    bus.off("bilik:realtime", listener);
  };
}
