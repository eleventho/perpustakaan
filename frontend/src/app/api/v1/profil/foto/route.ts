import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { KesalahanFotoProfil, olah_foto_profil } from "@/server/olah-foto-profil";
import {
  ALLOWED_IMAGE_TYPES,
  BUCKET_FOTO_PROFIL,
  MAX_IMAGE_BYTES,
  deleteImageFromBucket,
  extractStoragePathFromUrl,
  uploadImageToBucket,
} from "@/server/storage";

export async function POST(request: NextRequest) {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return problemResponse(422, "VALIDATION_ERROR", "Berkas Tidak Ditemukan", "Pilih gambar foto profil terlebih dahulu.");
    }

    if (!ALLOWED_IMAGE_TYPES.some((mime) => mime === file.type)) {
      return problemResponse(422, "INVALID_FILE_TYPE", "Format Tidak Didukung", "Format gambar harus JPG, PNG, atau WEBP.");
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return problemResponse(422, "FILE_TOO_LARGE", "Ukuran Terlalu Besar", "Ukuran foto profil maksimal 2 MB.");
    }

    const arrayBuffer = await file.arrayBuffer();
    let fileBuffer: Buffer;
    try {
      fileBuffer = await olah_foto_profil(Buffer.from(arrayBuffer), file.type);
    } catch (err) {
      if (err instanceof KesalahanFotoProfil) {
        const detail =
          err.alasan === "dimensi_terlalu_besar"
            ? "Dimensi gambar terlalu besar."
            : err.alasan === "gambar_rusak"
              ? "Berkas gambar rusak atau tidak dapat diproses."
              : "Isi berkas tidak sesuai dengan format gambar yang dipilih.";
        const kode =
          err.alasan === "dimensi_terlalu_besar"
            ? "DIMENSI_GAMBAR_TERLALU_BESAR"
            : err.alasan === "gambar_rusak"
              ? "BERKAS_GAMBAR_RUSAK"
              : "FORMAT_GAMBAR_TIDAK_SESUAI";
        return problemResponse(422, kode, "Foto Tidak Valid", detail);
      }
      throw err;
    }

    const objectPath = `${sesi.pengguna.id}/${Date.now()}-${randomUUID().slice(0, 8)}.webp`;
    const publicUrl = await uploadImageToBucket({
      bucket: BUCKET_FOTO_PROFIL,
      objectPath,
      fileBuffer,
      contentType: "image/webp",
    });

    const previousPath = extractStoragePathFromUrl(sesi.pengguna.foto_url, BUCKET_FOTO_PROFIL);

    await prisma.pengguna.update({
      where: { id: sesi.pengguna.id },
      data: { foto_url: publicUrl },
    });

    if (previousPath && previousPath !== objectPath) {
      await deleteImageFromBucket(BUCKET_FOTO_PROFIL, previousPath);
    }

    return NextResponse.json({ foto_url: publicUrl });
  } catch (err) {
    console.error("Profil foto POST error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Gagal Mengunggah Foto", "Terjadi kesalahan saat menyimpan foto profil.");
  }
}

export async function DELETE() {
  try {
    const sesi = await ambilSesiAktif();
    if (!sesi) {
      return problemResponse(401, "UNAUTHORIZED", "Belum Masuk", "Silakan masuk terlebih dahulu.");
    }

    const previousPath = extractStoragePathFromUrl(sesi.pengguna.foto_url, BUCKET_FOTO_PROFIL);

    await prisma.pengguna.update({
      where: { id: sesi.pengguna.id },
      data: { foto_url: null },
    });

    await deleteImageFromBucket(BUCKET_FOTO_PROFIL, previousPath);

    return NextResponse.json({ foto_url: null });
  } catch (err) {
    console.error("Profil foto DELETE error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Gagal Menghapus Foto", "Terjadi kesalahan saat menghapus foto profil.");
  }
}
