import { describe, expect, it } from "vitest";
import { alamatEndpointPushValid } from "@/server/notifikasi-perangkat";

describe("alamatEndpointPushValid", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/endpoint-token",
    "https://updates.push.services.mozilla.com/wpush/v2/endpoint-token",
    "https://web.push.apple.com/endpoint-token",
  ])("menerima endpoint layanan push resmi: %s", (alamat) => {
    expect(alamatEndpointPushValid(alamat)).toBe(true);
  });

  it.each([
    "http://fcm.googleapis.com/fcm/send/token",
    "https://fcm.googleapis.com/other/token",
    "https://localhost/fcm/send/token",
    "https://attacker.example/fcm/send/token",
    "https://user:password@fcm.googleapis.com/fcm/send/token",
    "not-an-endpoint",
  ])("menolak endpoint yang bukan layanan push aman: %s", (alamat) => {
    expect(alamatEndpointPushValid(alamat)).toBe(false);
  });
});
