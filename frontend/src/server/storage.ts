import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const BUCKET_SAMPUL_BUKU = "sampul_buku";
export const BUCKET_FOTO_PROFIL = "foto_profil";
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

let serviceClient: SupabaseClient | null = null;

function getSupabaseAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Konfigurasi Supabase Storage belum lengkap.");
  }
  if (!serviceClient) {
    serviceClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return serviceClient;
}

async function ensurePublicBucket(client: SupabaseClient, bucketName: string) {
  const { data: buckets, error } = await client.storage.listBuckets();
  if (error) {
    throw new Error(`Gagal memeriksa bucket ${bucketName}: ${error.message}`);
  }
  const exists = buckets?.some((b) => b.name === bucketName);
  if (!exists) {
    const { error: createErr } = await client.storage.createBucket(bucketName, {
      public: true,
      fileSizeLimit: MAX_IMAGE_BYTES,
      allowedMimeTypes: [...ALLOWED_IMAGE_TYPES],
    });
    if (createErr && !createErr.message.toLowerCase().includes("already exists")) {
      throw new Error(`Gagal membuat bucket ${bucketName}: ${createErr.message}`);
    }
  }
}

export function extractStoragePathFromUrl(publicUrl: string | null | undefined, bucketName: string): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${bucketName}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length).split("?")[0]);
}

export async function uploadImageToBucket(params: {
  bucket: string;
  objectPath: string;
  fileBuffer: Buffer;
  contentType: string;
}): Promise<string> {
  const client = getSupabaseAdminClient();
  await ensurePublicBucket(client, params.bucket);

  const { error: uploadError } = await client.storage
    .from(params.bucket)
    .upload(params.objectPath, params.fileBuffer, {
      contentType: params.contentType,
      upsert: true,
      cacheControl: "3600",
    });

  if (uploadError) {
    throw new Error(`Gagal mengunggah gambar: ${uploadError.message}`);
  }

  const { data } = client.storage.from(params.bucket).getPublicUrl(params.objectPath);
  return data.publicUrl;
}

export async function deleteImageFromBucket(bucket: string, objectPath: string | null | undefined): Promise<void> {
  if (!objectPath) return;
  try {
    const client = getSupabaseAdminClient();
    await client.storage.from(bucket).remove([objectPath]);
  } catch (err) {
    console.warn(`Gagal menghapus file ${objectPath} dari bucket ${bucket}:`, err);
  }
}
