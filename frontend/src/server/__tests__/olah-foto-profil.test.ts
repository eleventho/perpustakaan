import { describe, expect, it } from "vitest";
import sharp from "sharp";
import {
  KesalahanFotoProfil,
  olah_foto_profil,
} from "@/server/olah-foto-profil";

describe("olah_foto_profil", () => {
  it("mengubah gambar yang valid menjadi WEBP persegi 400 piksel", async () => {
    const masukan = await sharp({
      create: {
        width: 640,
        height: 480,
        channels: 3,
        background: { r: 12, g: 34, b: 56 },
      },
    })
      .webp()
      .toBuffer();

    const hasil = await olah_foto_profil(masukan, "image/webp");
    const metadata = await sharp(hasil).metadata();

    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(400);
    expect(metadata.height).toBe(400);
  });

  it("menolak format MIME yang berbeda dari isi gambar", async () => {
    const masukan = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 3,
        background: { r: 12, g: 34, b: 56 },
      },
    })
      .png()
      .toBuffer();

    await expect(olah_foto_profil(masukan, "image/jpeg")).rejects.toMatchObject({
      alasan: "format_tidak_didukung",
    });
  });

  it("menolak berkas yang bukan gambar yang dapat dibaca", async () => {
    await expect(
      olah_foto_profil(Buffer.from("bukan gambar"), "image/png")
    ).rejects.toBeInstanceOf(KesalahanFotoProfil);
  });

  it("menolak gambar yang melampaui batas piksel", async () => {
    const masukan = await sharp({
      create: {
        width: 4_480,
        height: 4_480,
        channels: 3,
        background: { r: 12, g: 34, b: 56 },
      },
    })
      .png()
      .toBuffer();

    await expect(olah_foto_profil(masukan, "image/png")).rejects.toMatchObject({
      alasan: "dimensi_terlalu_besar",
    });
  });
});
