import { NextResponse } from "next/server";

interface QueryTiming {
  name: string;
  ms: number;
}

/**
 * Profiler ringan untuk mengukur durasi autentikasi, query Prisma, pengolahan data,
 * dan ukuran payload tanpa mencatat data sensitif (password/token/secret).
 */
export function createRequestProfiler(method: string, route: string) {
  const requestId = crypto.randomUUID().slice(0, 8);
  const start = performance.now();
  let authMs = 0;
  const queries: QueryTiming[] = [];

  return {
    requestId,
    markAuthDone(sinceStart = true) {
      authMs = Number((performance.now() - start).toFixed(1));
      return sinceStart ? authMs : 0;
    },
    async trackQuery<T>(name: string, fn: () => Promise<T>): Promise<T> {
      const qStart = performance.now();
      try {
        return await fn();
      } finally {
        queries.push({
          name,
          ms: Number((performance.now() - qStart).toFixed(1)),
        });
      }
    },
    json<T>(body: T, status = 200, rowCount?: number): NextResponse {
      const serialized = JSON.stringify(body);
      const totalMs = Number((performance.now() - start).toFixed(1));
      const dbMs = Number(
        queries.reduce((sum, q) => sum + q.ms, 0).toFixed(1)
      );
      const payloadBytes = Buffer.byteLength(serialized, "utf8");

      const querySummary = queries.map((q) => `${q.name}:${q.ms}ms`).join(",");
      console.info(
        `[PERF] ${method} ${route} req=${requestId} status=${status} total=${totalMs}ms auth=${authMs}ms db=${dbMs}ms queries=${queries.length} (${querySummary}) rows=${rowCount ?? "-"} bytes=${payloadBytes}`
      );

      return new NextResponse(serialized, {
        status,
        headers: {
          "Content-Type": "application/json",
          "X-Request-Id": requestId,
          "Server-Timing": `auth;dur=${authMs}, db;dur=${dbMs}, total;dur=${totalMs}`,
        },
      });
    },
  };
}
