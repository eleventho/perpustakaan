import { describe, expect, it } from "vitest";
import { buatSinyalPublikRealtime } from "@/server/realtime";

describe("buatSinyalPublikRealtime", () => {
  it("only exposes copy-availability signals without user or entity details", () => {
    expect(
      buatSinyalPublikRealtime({
        id: "event-1",
        topic: "eksemplar",
        action: "updated",
        pengguna_id: "warga-rahasia",
        entity_id: "eksemplar-1",
        timestamp: "2026-12-17T00:00:00.000Z",
      })
    ).toEqual({
      id: "event-1",
      topic: "eksemplar",
      action: "updated",
      timestamp: "2026-12-17T00:00:00.000Z",
    });

    expect(
      buatSinyalPublikRealtime({
        id: "event-2",
        topic: "reservasi",
        action: "updated",
        pengguna_id: "warga-rahasia",
        entity_id: "reservasi-1",
        timestamp: "2026-12-17T00:00:00.000Z",
      })
    ).toBeNull();
  });
});
