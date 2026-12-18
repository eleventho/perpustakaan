import { NextRequest } from "next/server";
import { ambilSesiAktif } from "@/server/auth";
import {
  buatSinyalPublikRealtime,
  subscribeRealtimeEvents,
  type RealtimeEventPayload,
} from "@/server/realtime";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const start = performance.now();
  const konteksParam = request.nextUrl.searchParams.get("konteks") ?? "warga";
  const isPublicContext = konteksParam === "publik";
  if (!["warga", "admin", "admin_master", "publik"].includes(konteksParam)) {
    return new Response(JSON.stringify({ error: "Konteks realtime tidak valid." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const sesi = isPublicContext ? null : await ambilSesiAktif();
  const authMs = Number((performance.now() - start).toFixed(1));
  if (!sesi && !isPublicContext) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const isAdminMaster =
    sesi?.pengguna.is_admin_master || sesi?.pengguna.peran.includes("admin_master") || false;
  const isAdmin = isAdminMaster || sesi?.pengguna.peran.includes("admin") || false;

  if ((konteksParam === "admin" || konteksParam === "admin_master") && !isAdmin) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const encoder = new TextEncoder();
  const userId = sesi?.pengguna.id ?? null;
  const isAdminContext = konteksParam === "admin" || konteksParam === "admin_master";

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      let unsubscribe: (() => void) | null = null;
      let heartbeat: ReturnType<typeof setInterval> | null = null;
      let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      send(`event: connected\ndata: ${JSON.stringify({ ok: true, konteks: konteksParam })}\n\n`);
      const ttfbMs = Number((performance.now() - start).toFixed(1));
      console.info(
        `[STREAM] GET /api/v1/realtime/stream konteks=${konteksParam} auth=${authMs}ms ttfb=${ttfbMs}ms`
      );

      const shouldDeliver = (ev: RealtimeEventPayload): boolean => {
        if (isPublicContext) return ev.topic === "eksemplar";
        if (isAdminContext) {
          if (ev.topic === "notifikasi") {
            if (ev.target_peran === "admin") return true;
            if (ev.target_peran === "admin_master") return isAdminMaster;
            if (ev.target_peran === "all") return true;
            return ev.pengguna_id === userId && ev.target_peran !== "warga";
          }
          return true;
        }

        // Konteks Warga: hanya menerima data milik sendiri + ketersediaan eksemplar publik
        if (ev.topic === "eksemplar") return true;
        if (ev.topic === "literasi" && !ev.pengguna_id) return true;
        return userId !== null && ev.pengguna_id === userId;
      };

      unsubscribe = subscribeRealtimeEvents((ev) => {
        if (!shouldDeliver(ev)) return;
        const payload = isPublicContext ? buatSinyalPublikRealtime(ev) : ev;
        if (payload) send(`event: update\ndata: ${JSON.stringify(payload)}\n\n`);
      });

      heartbeat = setInterval(() => {
        send(`: ping ${Date.now()}\n\n`);
      }, 25000);

      reconnectTimer = setTimeout(() => {
        if (closed) return;
        send(": reconnect\n\n");
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        if (unsubscribe) unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      }, 55000);

      request.signal.addEventListener("abort", () => {
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        if (reconnectTimer) clearTimeout(reconnectTimer);
        if (unsubscribe) unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream sudah tertutup
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
