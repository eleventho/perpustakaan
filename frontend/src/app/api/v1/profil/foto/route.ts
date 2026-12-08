import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/server/prisma";
import { ambilSesiAktif } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import {
  ALLOWED_IMAGE_TYPES,
  BUCKET_FOTO_PROFIL,
  MAX_IMAGE_BYTES,
  deleteImageFromBucket,
  extractStoragePathFromUrl,
  uploadImageToBucket,
} from "@/server/storage";

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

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

    if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
      return problemResponse(422, "INVALID_FILE_TYPE", "Format Tidak Didukung", "Format gambar harus JPG, PNG, atau WEBP.");
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return problemResponse(422, "FILE_TOO_LARGE", "Ukuran Terlalu Besar", "Ukuran foto profil maksimal 2 MB.");
    }

    const ext = EXT_BY_MIME[file.type] || "webp";
    const objectPath = `${sesi.pengguna.id}/${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();
    const publicUrl = await uploadImageToBucket({
      bucket: BUCKET_FOTO_PROFIL,
      objectPath,
      fileBuffer: Buffer.from(arrayBuffer),
      contentType: file.type,
    });

    const previousPath = extractStoragePathFromUrl(
      (sesi.pengguna as { foto_url?: string | null }).foto_url,
      BUCKET_FOTO_PROFIL
    );

    await prisma.pengguna.update({
      where: { id: sesi.pengguna.id },
      data: { foto_url: publicUrl } as Record<string, unknown>,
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

    const previousPath = extractStoragePathFromUrl(
      (sesi.pengguna as { foto_url?: string | null }).foto_url,
      BUCKET_FOTO_PROFIL
    );

    await prisma.pengguna.update({
      where: { id: sesi.pengguna.id },
      data: { foto_url: null } as Record<string, unknown>,
    });

    await deleteImageFromBucket(BUCKET_FOTO_PROFIL, previousPath);

    return NextResponse.json({ foto_url: null });
  } catch (err) {
    console.error("Profil foto DELETE error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Gagal Menghapus Foto", "Terjadi kesalahan saat menghapus foto profil.");
  }
}
