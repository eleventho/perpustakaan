import type { Prisma } from "@prisma/client";
import type { JabatanWarga } from "@/lib/pengguna";

interface DataUlasanUntukSnapshot {
  id: string;
  rating: number;
  komentar: string;
  created_at: Date;
  pengguna: {
    id: string;
    nama_lengkap: string;
    nomor_induk: string;
    jabatan: JabatanWarga;
    kelas: string;
    jurusan: string;
    foto_url: string | null;
  };
  buku: {
    id: string;
    slug: string;
    judul: string;
    penulis: string;
    isbn: string | null;
    nomor_panggil: string | null;
    cover_url: string;
  };
}

export interface SnapshotUlasan {
  ulasan: {
    id: string;
    rating: number;
    komentar: string;
    created_at: string;
  };
  pembuat: {
    id: string;
    nama_lengkap: string;
    nomor_induk: string;
    jabatan: JabatanWarga;
    kelas: string;
    jurusan: string;
    foto_url: string | null;
  };
  buku: {
    id: string;
    slug: string;
    judul: string;
    penulis: string;
    isbn: string | null;
    nomor_panggil: string | null;
    cover_url: string;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isStringOrNull(value: unknown): value is string | null {
  return value === null || isString(value);
}

function isJabatanWarga(value: unknown): value is JabatanWarga {
  return value === "siswa" || value === "guru" || value === "staf";
}

export function buatSnapshotUlasan(ulasan: DataUlasanUntukSnapshot): Prisma.InputJsonValue {
  return {
    ulasan: {
      id: ulasan.id,
      rating: ulasan.rating,
      komentar: ulasan.komentar,
      created_at: ulasan.created_at.toISOString(),
    },
    pembuat: {
      id: ulasan.pengguna.id,
      nama_lengkap: ulasan.pengguna.nama_lengkap,
      nomor_induk: ulasan.pengguna.nomor_induk,
      jabatan: ulasan.pengguna.jabatan,
      kelas: ulasan.pengguna.kelas,
      jurusan: ulasan.pengguna.jurusan,
      foto_url: ulasan.pengguna.foto_url ?? "",
    },
    buku: {
      id: ulasan.buku.id,
      slug: ulasan.buku.slug,
      judul: ulasan.buku.judul,
      penulis: ulasan.buku.penulis,
      isbn: ulasan.buku.isbn,
      nomor_panggil: ulasan.buku.nomor_panggil ?? "",
      cover_url: ulasan.buku.cover_url,
    },
  };
}

export function bacaSnapshotUlasan(value: Prisma.JsonValue | null): SnapshotUlasan | null {
  if (!isRecord(value)) return null;

  const ulasan = value.ulasan;
  const pembuat = value.pembuat;
  const buku = value.buku;
  if (!isRecord(ulasan) || !isRecord(pembuat) || !isRecord(buku)) return null;

  if (
    !isString(ulasan.id) ||
    !Number.isInteger(ulasan.rating) ||
    typeof ulasan.rating !== "number" ||
    ulasan.rating < 1 ||
    ulasan.rating > 5 ||
    !isString(ulasan.komentar) ||
    !isString(ulasan.created_at) ||
    !isString(pembuat.id) ||
    !isString(pembuat.nama_lengkap) ||
    !isString(pembuat.nomor_induk) ||
    !isJabatanWarga(pembuat.jabatan) ||
    !isString(pembuat.kelas) ||
    !isString(pembuat.jurusan) ||
    !isStringOrNull(pembuat.foto_url) ||
    !isString(buku.id) ||
    !isString(buku.slug) ||
    !isString(buku.judul) ||
    !isString(buku.penulis) ||
    !isStringOrNull(buku.isbn) ||
    !isStringOrNull(buku.nomor_panggil) ||
    !isString(buku.cover_url)
  ) {
    return null;
  }

  return {
    ulasan: {
      id: ulasan.id,
      rating: ulasan.rating,
      komentar: ulasan.komentar,
      created_at: ulasan.created_at,
    },
    pembuat: {
      id: pembuat.id,
      nama_lengkap: pembuat.nama_lengkap,
      nomor_induk: pembuat.nomor_induk,
      jabatan: pembuat.jabatan,
      kelas: pembuat.kelas,
      jurusan: pembuat.jurusan,
      foto_url: pembuat.foto_url || null,
    },
    buku: {
      id: buku.id,
      slug: buku.slug,
      judul: buku.judul,
      penulis: buku.penulis,
      isbn: buku.isbn,
      nomor_panggil: buku.nomor_panggil || null,
      cover_url: buku.cover_url,
    },
  };
}
