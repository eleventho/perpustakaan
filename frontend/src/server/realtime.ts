import { EventEmitter } from "events";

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

export interface RealtimeEventPayload {
  id: string;
  topic: RealtimeTopic;
  action: "created" | "updated" | "deleted";
  pengguna_id?: string | null;
  target_peran?: "warga" | "admin" | "admin_master" | "all";
  entity_id?: string;
  timestamp: string;
}

export function buatSinyalPublikRealtime(event: RealtimeEventPayload) {
  if (event.topic !== "eksemplar") return null;

  return {
    id: event.id,
    topic: event.topic,
    action: event.action,
    timestamp: event.timestamp,
  };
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

/**
 * Mengirim sinyal kosong (tanpa PII atau baris DB) melalui Supabase Realtime
 * HTTP Broadcast API agar seluruh instance serverless (Vercel) menerima sinyal pembaruan.
 */
async function broadcastViaSupabaseHttp(payload: RealtimeEventPayload) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return;

  const channels = new Set<string>();
  const signal = {
    id: payload.id,
    topic: payload.topic,
    action: payload.action,
    timestamp: payload.timestamp,
  };

  // Kanal operasional Admin selalu menerima sinyal mutasi sirkulasi/notifikasi admin
  if (
    payload.topic !== "notifikasi" ||
    payload.target_peran === "admin" ||
    payload.target_peran === "admin_master" ||
    payload.target_peran === "all"
  ) {
    channels.add("bilik:signals:admin");
  }

  // Kanal spesifik warga (tanpa membocorkan ke warga lain)
  if (payload.pengguna_id) {
    channels.add(`bilik:signals:warga:${payload.pengguna_id}`);
  }

  if (payload.topic === "literasi") {
    channels.add("bilik:signals:literasi");
  }

  // Kanal ketersediaan katalog publik
  if (payload.topic === "eksemplar") {
    channels.add("bilik:signals:public");
  }

  if (channels.size === 0) return;

  try {
    const response = await fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: Array.from(channels).map((topic) => ({
          topic,
          event: "update",
          payload: signal,
        })),
      }),
    });
    if (!response.ok) {
      console.error(
        "[REALTIME] Broadcast Supabase gagal",
        response.status,
        await response.text().catch(() => "")
      );
    }
  } catch (error) {
    console.error("[REALTIME] Broadcast Supabase tidak dapat dijalankan", error);
  }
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
  void broadcastViaSupabaseHttp(payload);
}

export function emitPromosiAntrean(
  pengguna_id: string,
  reservasi_id: string,
  eksemplar_id?: string | null
) {
  emitRealtimeEvent({
    topic: "reservasi",
    action: "updated",
    pengguna_id,
    entity_id: reservasi_id,
  });
  emitRealtimeEvent({
    topic: "notifikasi",
    action: "created",
    pengguna_id,
    target_peran: "warga",
  });
  emitRealtimeEvent({
    topic: "notifikasi",
    action: "created",
    target_peran: "admin",
  });
  if (eksemplar_id) {
    emitRealtimeEvent({
      topic: "eksemplar",
      action: "updated",
      entity_id: eksemplar_id,
    });
  }
}

export function subscribeRealtimeEvents(
  listener: (event: RealtimeEventPayload) => void
): () => void {
  bus.on("bilik:realtime", listener);
  return () => {
    bus.off("bilik:realtime", listener);
  };
}
