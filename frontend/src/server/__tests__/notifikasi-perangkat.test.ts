import { describe, expect, it } from "vitest";
import {
  alamatEndpointPushValid,
  buatMuatanNotifikasiPerangkat,
} from "@/server/notifikasi-perangkat";

describe("buatMuatanNotifikasiPerangkat", () => {
  it("mengirim judul, isi, dan tautan sesuai notifikasi", () => {
    const muatan = JSON.parse(
      buatMuatanNotifikasiPerangkat({
        id: "notifikasi-1",
        judul: "Buku berhasil dipinjam",
        pesan: "Jatuh tempo pengembalian buku adalah besok.",
        tautan: "/profil?tab=peminjaman",
      })
    );

    expect(muatan).toEqual({
      id: "notifikasi-1",
      judul: "Buku berhasil dipinjam",
      pesan: "Jatuh tempo pengembalian buku adalah besok.",
      tautan: "/profil?tab=peminjaman",
    });
  });

  it("membatasi teks dan hanya memakai tautan lokal", () => {
    const muatan = JSON.parse(
      buatMuatanNotifikasiPerangkat({
        id: "notifikasi-2",
        judul: ` ${"J".repeat(90)} `,
        pesan: ` ${"P".repeat(190)} `,
        tautan: "//attacker.example",
      })
    );

    expect(muatan.judul).toBe("J".repeat(80));
    expect(muatan.pesan).toBe("P".repeat(180));
    expect(muatan.tautan).toBe("/notifikasi");
  });
});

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
