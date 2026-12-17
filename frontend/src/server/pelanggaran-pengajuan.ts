import type { Prisma } from "@prisma/client";

const BATAS_HARI_PELANGGARAN = 30;
const DURASI_BLOKIR_HARI = 7;
const AMBANG_PELANGGARAN = 3;
const MILIDETIK_PER_HARI = 24 * 60 * 60 * 1000;

interface KondisiBlokirPengajuan {
  jumlah_30_hari: number;
  jumlah_sejak_blokir: number;
  status_blokir: string;
}

interface CatatPelanggaranPengajuanParams {
  pengguna_id: string;
  reservasi_id: string;
  sekarang?: Date;
}

export function perluMemblokirSementara({
  jumlah_30_hari,
  jumlah_sejak_blokir,
  status_blokir,
}: KondisiBlokirPengajuan) {
  return (
    status_blokir === "normal" &&
    jumlah_30_hari >= AMBANG_PELANGGARAN &&
    jumlah_sejak_blokir >= AMBANG_PELANGGARAN
  );
}

export async function catatPelanggaranPengajuan(
  tx: Prisma.TransactionClient,
  { pengguna_id, reservasi_id, sekarang = new Date() }: CatatPelanggaranPengajuanParams
) {
  await tx.$queryRaw`
    SELECT pg_advisory_xact_lock(hashtext(${pengguna_id}), hashtext('pelanggaran_pengajuan'))
  `;

  const dibuat = await tx.pelanggaranPengajuan.createMany({
    data: { pengguna_id, reservasi_id, tercatat_pada: sekarang },
    skipDuplicates: true,
  });
  if (dibuat.count === 0) {
    return { tercatat: false, blokir_diperbarui: false, notifikasi_id: null };
  }

  const pengguna = await tx.pengguna.update({
    where: { id: pengguna_id },
    data: { no_show_count: { increment: 1 } },
    select: {
      status_blokir: true,
      jumlah_blokir_sementara: true,
      no_show_blokir_terakhir_pada: true,
    },
  });

  const batasWaktu = new Date(
    sekarang.getTime() - BATAS_HARI_PELANGGARAN * MILIDETIK_PER_HARI
  );
  const filterTanggal = { gte: batasWaktu };
  const jumlah30Hari = await tx.pelanggaranPengajuan.count({
    where: { pengguna_id, tercatat_pada: filterTanggal },
  });
  const jumlahSejakBlokir = await tx.pelanggaranPengajuan.count({
    where: {
      pengguna_id,
      tercatat_pada: {
        gte: batasWaktu,
        ...(pengguna.no_show_blokir_terakhir_pada
          ? { gt: pengguna.no_show_blokir_terakhir_pada }
          : {}),
      },
    },
  });

  if (
    !perluMemblokirSementara({
      jumlah_30_hari: jumlah30Hari,
      jumlah_sejak_blokir: jumlahSejakBlokir,
      status_blokir: pengguna.status_blokir,
    })
  ) {
    return { tercatat: true, blokir_diperbarui: false, notifikasi_id: null };
  }

  const blokirHingga = new Date(
    sekarang.getTime() + DURASI_BLOKIR_HARI * MILIDETIK_PER_HARI
  );
  const diperbarui = await tx.pengguna.updateMany({
    where: { id: pengguna_id, status_blokir: "normal" },
    data: {
      status_blokir: "blokir_sementara",
      blokir_hingga: blokirHingga,
      jumlah_blokir_sementara: { increment: 1 },
      no_show_blokir_terakhir_pada: sekarang,
    },
  });
  if (diperbarui.count === 0) {
    return { tercatat: true, blokir_diperbarui: false, notifikasi_id: null };
  }

  const notifikasi = await tx.notifikasi.create({
    data: {
      pengguna_id,
      target_peran: "warga",
      judul: "Akun Diblokir Sementara",
      pesan: `Akun Anda diblokir selama 7 hari karena 3 pengajuan peminjaman tidak diambil dalam 30 hari.`,
      tautan: "/profil?tab=pelanggaran",
    },
  });

  return {
    tercatat: true,
    blokir_diperbarui: true,
    notifikasi_id: notifikasi.id,
  };
}
