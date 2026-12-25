import { Prisma, StatusEksemplar, StatusTemuanOpname } from "@prisma/client";
import { prisma } from "@/server/prisma";
import { normalizeOpnameStatus } from "@/lib/opname-validation";
import type {
  OpnameDetailItem,
  OpnameHasilAkhir,
  OpnameRingkasan,
  OpnameSesiDetail,
  OpnameSesiSummary,
} from "@/types/opname";

export type TxClient = Prisma.TransactionClient;

const ACTIVE_LOAN_STATUSES = ["aktif", "terlambat"] as const;

export function mapTemuanToHasil(
  temuan: StatusTemuanOpname | null,
  sudahDipindai: boolean,
  isFinalized: boolean
): OpnameHasilAkhir | null {
  if (!sudahDipindai) {
    return isFinalized ? "hilang" : null;
  }
  if (temuan === "rusak") return "rusak";
  if (temuan === "hilang") return "hilang";
  return "tersedia";
}

export function hitungRingkasanDetail(
  rows: Array<{
    status_sistem_awal: StatusEksemplar;
    status_fisik_temuan: StatusTemuanOpname | null;
    sudah_dipindai: boolean;
  }>,
  isFinalized: boolean
): OpnameRingkasan {
  let total_terverifikasi = 0;
  let total_tersedia = 0;
  let total_rusak = 0;
  let total_hilang = 0;
  let jumlah_perubahan_status = 0;

  for (const row of rows) {
    if (row.sudah_dipindai) {
      total_terverifikasi += 1;
    }
    const hasil = mapTemuanToHasil(
      row.status_fisik_temuan,
      row.sudah_dipindai,
      isFinalized
    );
    if (hasil === "tersedia") {
      total_tersedia += 1;
      if (row.status_sistem_awal !== "tersedia") jumlah_perubahan_status += 1;
    } else if (hasil === "rusak") {
      total_rusak += 1;
      if (row.status_sistem_awal !== "rusak") jumlah_perubahan_status += 1;
    } else if (hasil === "hilang") {
      total_hilang += 1;
      if (row.status_sistem_awal !== "hilang") jumlah_perubahan_status += 1;
    }
  }

  const total_eksemplar = rows.length;
  const total_belum_terverifikasi = total_eksemplar - total_terverifikasi;

  return {
    total_eksemplar,
    total_terverifikasi,
    total_belum_terverifikasi,
    total_tersedia,
    total_rusak,
    total_hilang,
    jumlah_perubahan_status,
  };
}

export async function hitungPeminjamanAktif(client: TxClient | typeof prisma = prisma): Promise<number> {
  return client.pinjaman.count({
    where: {
      status: { in: [...ACTIVE_LOAN_STATUSES] },
    },
  });
}

export async function listOpnameSesiSummaries(): Promise<OpnameSesiSummary[]> {
  const sesiList = await prisma.opnameSesi.findMany({
    orderBy: { dibuat_pada: "desc" },
    include: {
      petugas: { select: { nama_lengkap: true } },
      dikonfirmasi_oleh: { select: { nama_lengkap: true } },
      dibatalkan_oleh: { select: { nama_lengkap: true } },
      detail: {
        select: {
          status_sistem_awal: true,
          status_fisik_temuan: true,
          sudah_dipindai: true,
        },
      },
    },
  });

  return sesiList.map((s) => {
    const normalizedStatus = normalizeOpnameStatus(s.status);
    const isFinalized =
      normalizedStatus === "menunggu_konfirmasi" ||
      normalizedStatus === "dikonfirmasi";
    return {
      id: s.id,
      kode_sesi: s.kode_sesi,
      judul: s.judul,
      status: normalizedStatus,
      raw_status: s.status,
      petugas_id: s.petugas_id,
      petugas_nama: s.petugas.nama_lengkap,
      dikonfirmasi_oleh_nama: s.dikonfirmasi_oleh?.nama_lengkap ?? null,
      dibatalkan_oleh_nama: s.dibatalkan_oleh?.nama_lengkap ?? null,
      alasan_batal: s.alasan_batal,
      pesan_commit: s.pesan_commit,
      punya_kode_akses: Boolean(s.kode_akses_hash),
      dibuat_pada: s.dibuat_pada.toISOString(),
      dimulai_pada: s.dimulai_pada.toISOString(),
      diselesaikan_pada: s.diselesaikan_pada?.toISOString() ?? null,
      dikonfirmasi_pada:
        s.dikonfirmasi_pada?.toISOString() ??
        s.disahkan_pada?.toISOString() ??
        null,
      dibatalkan_pada: s.dibatalkan_pada?.toISOString() ?? null,
      ringkasan: hitungRingkasanDetail(s.detail, isFinalized),
    };
  });
}

export async function getOpnameSesiDetail(sesiId: string): Promise<OpnameSesiDetail | null> {
  const s = await prisma.opnameSesi.findUnique({
    where: { id: sesiId },
    include: {
      petugas: { select: { nama_lengkap: true } },
      dikonfirmasi_oleh: { select: { nama_lengkap: true } },
      dibatalkan_oleh: { select: { nama_lengkap: true } },
      detail: {
        include: {
          eksemplar: {
            select: {
              kode_barcode: true,
              buku_id: true,
              lokasi_rak: true,
              buku: { select: { judul: true, penulis: true, cover_url: true } },
            },
          },
          dipindai_oleh: {
            select: { nama_lengkap: true },
          },
        },
        orderBy: [
          { kode_barcode_snapshot: "asc" },
          { id: "asc" },
        ],
      },
    },
  });

  if (!s) return null;

  const normalizedStatus = normalizeOpnameStatus(s.status);
  const isFinalized =
    normalizedStatus === "menunggu_konfirmasi" ||
    normalizedStatus === "dikonfirmasi";

  const detail: OpnameDetailItem[] = s.detail.map((d) => ({
    id: d.id,
    eksemplar_id: d.eksemplar_id,
    kode_barcode: d.kode_barcode_snapshot || d.eksemplar.kode_barcode,
    buku_id: d.buku_id_snapshot || d.eksemplar.buku_id,
    judul_buku: d.judul_buku_snapshot || d.eksemplar.buku.judul,
    penulis_buku:
      d.penulis_buku_snapshot || d.eksemplar.buku.penulis,
    cover_url: d.cover_url_snapshot || d.eksemplar.buku.cover_url,
    lokasi_rak: d.lokasi_rak_snapshot || d.eksemplar.lokasi_rak,
    status_sistem_awal: d.status_sistem_awal,
    status_fisik_temuan: mapTemuanToHasil(
      d.status_fisik_temuan,
      d.sudah_dipindai,
      isFinalized
    ),
    sudah_dipindai: d.sudah_dipindai,
    dipindai_oleh_id: d.dipindai_oleh_id,
    dipindai_oleh_nama: d.dipindai_oleh?.nama_lengkap ?? null,
    dipindai_pada: d.dipindai_pada?.toISOString() ?? null,
  }));

  return {
    id: s.id,
    kode_sesi: s.kode_sesi,
    judul: s.judul,
    status: normalizedStatus,
    raw_status: s.status,
    petugas_id: s.petugas_id,
    petugas_nama: s.petugas.nama_lengkap,
    dikonfirmasi_oleh_nama: s.dikonfirmasi_oleh?.nama_lengkap ?? null,
    dibatalkan_oleh_nama: s.dibatalkan_oleh?.nama_lengkap ?? null,
    alasan_batal: s.alasan_batal,
    pesan_commit: s.pesan_commit,
    punya_kode_akses: Boolean(s.kode_akses_hash),
    dibuat_pada: s.dibuat_pada.toISOString(),
    dimulai_pada: s.dimulai_pada.toISOString(),
    diselesaikan_pada: s.diselesaikan_pada?.toISOString() ?? null,
    dikonfirmasi_pada:
      s.dikonfirmasi_pada?.toISOString() ??
      s.disahkan_pada?.toISOString() ??
      null,
    dibatalkan_pada: s.dibatalkan_pada?.toISOString() ?? null,
    ringkasan: hitungRingkasanDetail(s.detail, isFinalized),
    detail,
  };
}
