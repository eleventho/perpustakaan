import { describe, expect, it } from "vitest";
import { normalisasi_uid_rfid } from "../uid-rfid";

describe("normalisasi_uid_rfid", () => {
  it("menyamakan UID yang dipisahkan spasi, titik dua, atau tanda hubung", () => {
    expect(normalisasi_uid_rfid("04 A1 B2 C3")).toBe("04A1B2C3");
    expect(normalisasi_uid_rfid("04:a1:b2:c3")).toBe("04A1B2C3");
    expect(normalisasi_uid_rfid("04-a1-b2-c3")).toBe("04A1B2C3");
  });

  it("menerima UID dengan panjang 4 sampai 10 byte", () => {
    expect(normalisasi_uid_rfid("04A1B2C3D4E5F6")).toBe("04A1B2C3D4E5F6");
    expect(normalisasi_uid_rfid("04A1B2C3D4E5F6070809")).toBe(
      "04A1B2C3D4E5F6070809"
    );
  });

  it("menolak nomor induk, UUID token, dan format UID yang tidak valid", () => {
    expect(normalisasi_uid_rfid("1234567")).toBeNull();
    expect(normalisasi_uid_rfid("8f17a8b2-508d-40d8-9bd4-4c9b7f45a2b1")).toBeNull();
    expect(normalisasi_uid_rfid("C5 B1 40")).toBeNull();
  });
});
