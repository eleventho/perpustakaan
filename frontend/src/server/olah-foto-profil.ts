import sharp, { type Metadata } from "sharp";
import { ALLOWED_IMAGE_TYPES } from "@/server/storage";

const BATAS_PIXEL_FOTO_PROFIL = 20_000_000;
const UKURAN_FOTO_PROFIL = 400;

export type AlasanKesalahanFotoProfil =
  | "format_tidak_didukung"
  | "gambar_rusak"
  | "dimensi_terlalu_besar";

export class KesalahanFotoProfil extends Error {
  constructor(readonly alasan: AlasanKesalahanFotoProfil) {
    super(alasan);
    this.name = "KesalahanFotoProfil";
  }
}

function mime_dari_format(format: string | undefined): string | null {
  switch (format) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    default:
      return null;
  }
}

export async function olah_foto_profil(
  isi_berkas: Buffer,
  mime_dinyatakan: string
): Promise<Buffer> {
  if (!ALLOWED_IMAGE_TYPES.some((mime) => mime === mime_dinyatakan)) {
    throw new KesalahanFotoProfil("format_tidak_didukung");
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(isi_berkas, { failOn: "error" }).metadata();
  } catch {
    throw new KesalahanFotoProfil("gambar_rusak");
  }

  const mime_asli = mime_dari_format(metadata.format);
  if (!mime_asli || mime_asli !== mime_dinyatakan) {
    throw new KesalahanFotoProfil("format_tidak_didukung");
  }

  if (
    !metadata.width ||
    !metadata.height ||
    metadata.width * metadata.height > BATAS_PIXEL_FOTO_PROFIL
  ) {
    throw new KesalahanFotoProfil("dimensi_terlalu_besar");
  }

  try {
    return await sharp(isi_berkas, {
      failOn: "error",
      limitInputPixels: BATAS_PIXEL_FOTO_PROFIL,
    })
      .rotate()
      .resize(UKURAN_FOTO_PROFIL, UKURAN_FOTO_PROFIL, {
        fit: "cover",
        position: "centre",
      })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new KesalahanFotoProfil("gambar_rusak");
  }
}
