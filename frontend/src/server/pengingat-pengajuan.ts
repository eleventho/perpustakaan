import { Prisma } from "@prisma/client";
import { prisma } from "@/server/prisma";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { invalidateCatalogCache } from "@/server/catalog";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { tentukanTahapPengingatPengajuan } from "@/lib/pengingat-pengajuan";
import { catatAuditCommit } from "@/server/audit";
import { catatPelanggaranPengajuan } from "@/server/pelanggaran-pengajuan";
import { metric } from "@vercel/functions";

const JAM_DALAM_MS = 60 * 60 * 1000;

export type HasilKedaluwarsa = {
  jenis: "kedaluwarsa";
  pengguna_id: string;
  reservasi_id: string;
  eksemplar_id: string | null;
  notifikasi_id: string;
  dipromosikan: Awaited<ReturnType<typeof promosikanAntreanFIFO>>;
  pelanggaran: Awaited<ReturnType<typeof catatPelanggaranPengajuan>>;
};

type HasilPemrosesanPengajuan =
  | HasilKedaluwarsa
  | {
      jenis: "pengingat";
      pengguna_id: string;
      reservasi_id: string;
      notifikasi_id: string;
    }
  | null;

async function prosesReservasiDalamTransaksi(
  tx: Prisma.TransactionClient,
  id: string,
  opsi: {
    pengguna_id?: string;
    hanya_kedaluwarsa?: boolean;
    sekarang?: Date;
  } = {}
): Promise<HasilPemrosesanPengajuan> {
  const awal = await tx.reservasi.findUnique({
    where: { id },
    select: { buku_id: true },
  });
  if (!awal) return null;

  await kunciBukuSirkulasi(tx, awal.buku_id);
  await tx.$queryRaw<{ locked: boolean }[]>`
    SELECT pg_advisory_xact_lock(
      hashtext(${id}),
      hashtext('pengingat_reservasi')
    ) IS NULL AS locked
  `;

  let reservasi = await tx.reservasi.findUnique({
    where: { id },
    include: { buku: { select: { judul: true } } },
  });
  if (
    !reservasi ||
    (opsi.pengguna_id && reservasi.pengguna_id !== opsi.pengguna_id) ||
    reservasi.status !== "siap_diambil" ||
    !reservasi.waktu_tenggat
  ) {
    return null;
  }

  const sekarang = opsi.sekarang ?? new Date();
  if (reservasi.waktu_tenggat.getTime() <= sekarang.getTime()) {
    reservasi = await tx.reservasi.findUnique({
      where: { id },
      include: { buku: { select: { judul: true } } },
    });
    const waktuKedaluwarsa = sekarang;
    if (
      !reservasi ||
      (opsi.pengguna_id && reservasi.pengguna_id !== opsi.pengguna_id) ||
      reservasi.status !== "siap_diambil" ||
      !reservasi.waktu_tenggat ||
      reservasi.waktu_tenggat.getTime() > waktuKedaluwarsa.getTime()
    ) {
      return null;
    }

    await tx.reservasi.update({
      where: { id },
      data: {
        status: "kedaluwarsa",
        alasan_batal: "Batas waktu pengambilan telah berakhir.",
      },
    });
    const pelanggaran = await catatPelanggaranPengajuan(tx, {
      pengguna_id: reservasi.pengguna_id,
      reservasi_id: reservasi.id,
      sekarang: waktuKedaluwarsa,
    });
    await catatAuditCommit(tx, {
      konteks_peran: "sistem_cron",
      aksi: "reservasi_kedaluwarsa",
      pesan_commit: `Pengajuan ${reservasi.kode_reservasi} untuk buku "${reservasi.buku.judul}" kedaluwarsa.`,
      tabel: "reservasi",
      entitas_id: reservasi.id,
      data_lama: { status: "siap_diambil" },
      data_baru: { status: "kedaluwarsa" },
    });

    const eksemplarId = reservasi.eksemplar_id;
    const dipromosikan = eksemplarId
      ? await promosikanAntreanFIFO(tx, reservasi.buku_id, eksemplarId)
      : null;
    const notifikasi = await tx.notifikasi.create({
      data: {
        pengguna_id: reservasi.pengguna_id,
        target_peran: "warga",
        judul: "Pengajuan Peminjaman Dibatalkan",
        pesan: `Pengajuan peminjaman buku "${reservasi.buku.judul}" dibatalkan karena batas waktu pengambilan telah berakhir.`,
        tautan: `/profil/peminjaman/${reservasi.id}`,
      },
    });

    return {
      jenis: "kedaluwarsa",
      pengguna_id: reservasi.pengguna_id,
      reservasi_id: reservasi.id,
      eksemplar_id: eksemplarId,
      notifikasi_id: notifikasi.id,
      dipromosikan,
      pelanggaran,
    };
  }

  if (opsi.hanya_kedaluwarsa) return null;

  const tahap = tentukanTahapPengingatPengajuan(
    reservasi.waktu_tenggat,
    new Date(),
    reservasi.created_at
  );
  if (!tahap) return null;

  const judul = `Pengingat Pengambilan Buku (${tahap} Jam Tersisa)`;
  const tautan = `/profil/peminjaman/${reservasi.id}`;
  const sudahAda = await tx.notifikasi.findFirst({
    where: {
      pengguna_id: reservasi.pengguna_id,
      target_peran: "warga",
      judul,
      tautan,
    },
    select: { id: true },
  });
  if (sudahAda) return null;

  const notifikasi = await tx.notifikasi.create({
    data: {
      pengguna_id: reservasi.pengguna_id,
      target_peran: "warga",
      judul,
      pesan: `Pengajuan peminjaman buku "${reservasi.buku.judul}" masih menunggu diambil. Sisa waktu pengambilan sekitar ${tahap} jam.`,
      tautan,
    },
  });

  return {
    jenis: "pengingat",
    pengguna_id: reservasi.pengguna_id,
    reservasi_id: reservasi.id,
    notifikasi_id: notifikasi.id,
  };
}

function terbitkanKedaluwarsa(
  hasil: HasilKedaluwarsa,
  invalidasiKatalog = true
) {
  emitRealtimeEvent({
    topic: "reservasi",
    action: "updated",
    pengguna_id: hasil.pengguna_id,
    entity_id: hasil.reservasi_id,
  });
  emitRealtimeEvent({
    topic: "notifikasi",
    action: "created",
    pengguna_id: hasil.pengguna_id,
    target_peran: "warga",
    entity_id: hasil.notifikasi_id,
  });
  if (hasil.eksemplar_id) {
    emitRealtimeEvent({
      topic: "eksemplar",
      action: "updated",
      entity_id: hasil.eksemplar_id,
    });
  }
  if (hasil.dipromosikan) {
    emitPromosiAntrean(
      hasil.dipromosikan.pengguna_id,
      hasil.dipromosikan.id,
      hasil.dipromosikan.eksemplar_id
    );
  }
  if (hasil.pelanggaran.blokir_diperbarui) {
    emitRealtimeEvent({
      topic: "pengguna",
      action: "updated",
      pengguna_id: hasil.pengguna_id,
      entity_id: hasil.pengguna_id,
    });
    if (hasil.pelanggaran.notifikasi_id) {
      emitRealtimeEvent({
        topic: "notifikasi",
        action: "created",
        pengguna_id: hasil.pengguna_id,
        target_peran: "warga",
        entity_id: hasil.pelanggaran.notifikasi_id,
      });
    }
  }
  if (invalidasiKatalog) invalidateCatalogCache();
}

export function terbitkanKedaluwarsaBatch(hasil: HasilKedaluwarsa[]) {
  for (const item of hasil) {
    terbitkanKedaluwarsa(item, false);
  }
  if (hasil.length > 0) {
    metric("reservasi.kedaluwarsa.saat_aksi", hasil.length, {
      outcome: "diproses",
    });
    invalidateCatalogCache();
  }
}

export async function prosesPengajuanKedaluwarsaMenjelangAksi(
  tx: Prisma.TransactionClient,
  cakupan: { pengguna_id?: string; buku_id?: string },
  sekarang = new Date()
): Promise<HasilKedaluwarsa[]> {
  if (!cakupan.pengguna_id && !cakupan.buku_id) {
    throw new Error("Cakupan pemeriksaan kedaluwarsa wajib berisi pengguna_id atau buku_id.");
  }

  const or = [
    ...(cakupan.pengguna_id ? [{ pengguna_id: cakupan.pengguna_id }] : []),
    ...(cakupan.buku_id ? [{ buku_id: cakupan.buku_id }] : []),
  ];
  const reservasiKedaluwarsa = await tx.reservasi.findMany({
    where: {
      status: "siap_diambil",
      waktu_tenggat: { lte: sekarang },
      OR: or,
    },
    orderBy: [{ buku_id: "asc" }, { waktu_tenggat: "asc" }, { id: "asc" }],
    select: { id: true, buku_id: true },
  });

  const bukuIds = new Set([
    ...(cakupan.buku_id ? [cakupan.buku_id] : []),
    ...reservasiKedaluwarsa.map((reservasi) => reservasi.buku_id),
  ]);
  for (const buku_id of [...bukuIds].sort()) {
    await kunciBukuSirkulasi(tx, buku_id);
  }

  const hasil: HasilKedaluwarsa[] = [];
  for (const reservasi of reservasiKedaluwarsa) {
    const item = await prosesReservasiDalamTransaksi(tx, reservasi.id, {
      hanya_kedaluwarsa: true,
      sekarang,
    });
    if (item?.jenis === "kedaluwarsa") hasil.push(item);
  }
  return hasil;
}

export async function prosesKedaluwarsaPengajuan(
  reservasi_id: string,
  pengguna_id: string
): Promise<HasilKedaluwarsa | null> {
  const hasil = await prisma.$transaction(
    (tx) =>
      prosesReservasiDalamTransaksi(tx, reservasi_id, {
        pengguna_id,
        hanya_kedaluwarsa: true,
      }),
    { isolationLevel: "Serializable", timeout: 15_000 }
  );
  if (hasil?.jenis !== "kedaluwarsa") return null;

  terbitkanKedaluwarsaBatch([hasil]);
  return hasil;
}

async function prosesBlokirBerakhir(sekarang: Date) {
  const kebijakan = await prisma.kebijakanSistem.findUnique({ where: { id: "default" } });
  const blokirPermanenSetelah = kebijakan?.blokir_permanen_setelah ?? 3;
  const penggunaDiblokir = await prisma.pengguna.findMany({
    where: {
      status_blokir: "blokir_sementara",
      blokir_hingga: { lte: sekarang },
    },
    select: { id: true },
  });
  let blokirBerakhir = 0;
  let blokirPermanen = 0;

  for (const { id } of penggunaDiblokir) {
    const hasil = await prisma.$transaction(async (tx) => {
      const pengguna = await tx.pengguna.findUnique({
        where: { id },
        select: { jumlah_blokir_sementara: true },
      });
      if (!pengguna) return null;

      const menjadiPermanen = pengguna.jumlah_blokir_sementara >= blokirPermanenSetelah;
      const diperbarui = await tx.pengguna.updateMany({
        where: {
          id,
          status_blokir: "blokir_sementara",
          blokir_hingga: { lte: sekarang },
        },
        data: {
          status_blokir: menjadiPermanen ? "blokir_permanen" : "normal",
          blokir_hingga: null,
        },
      });
      if (diperbarui.count === 0) return null;

      const notifikasi = await tx.notifikasi.create({
        data: {
          pengguna_id: id,
          target_peran: "warga",
          judul: menjadiPermanen
            ? "Akun Diblokir Permanen"
            : "Masa Blokir Berakhir",
          pesan: menjadiPermanen
            ? `Akun diblokir permanen setelah ${blokirPermanenSetelah} kali menjalani blokir sementara. Hubungi Admin untuk meminta peninjauan.`
            : "Masa blokir akun telah berakhir. Anda dapat mengajukan peminjaman kembali.",
          tautan: "/profil?tab=pelanggaran",
        },
      });

      return {
        pengguna_id: id,
        notifikasi_id: notifikasi.id,
        menjadiPermanen,
      };
    });

    if (!hasil) continue;

    blokirBerakhir += 1;
    if (hasil.menjadiPermanen) blokirPermanen += 1;
    emitRealtimeEvent({
      topic: "pengguna",
      action: "updated",
      pengguna_id: hasil.pengguna_id,
      entity_id: hasil.pengguna_id,
    });
    emitRealtimeEvent({
      topic: "notifikasi",
      action: "created",
      pengguna_id: hasil.pengguna_id,
      target_peran: "warga",
      entity_id: hasil.notifikasi_id,
    });
  }

  return { blokir_berakhir: blokirBerakhir, blokir_permanen: blokirPermanen };
}

export async function prosesPengingatPengajuan() {
  const sekarang = new Date();
  const blokirSelesai = await prosesBlokirBerakhir(sekarang);
  const batasPemeriksaan = new Date(sekarang.getTime() + 18 * JAM_DALAM_MS);
  const reservasiAktif = await prisma.reservasi.findMany({
    where: {
      status: "siap_diambil",
      waktu_tenggat: { lte: batasPemeriksaan },
    },
    select: { id: true },
  });

  let pengingatTerkirim = 0;
  let reservasiKedaluwarsa = 0;
  let pelanggaranTercatat = 0;
  let blokirSementaraDiterapkan = 0;

  for (const { id } of reservasiAktif) {
    const hasil = await prisma.$transaction(
      (tx) => prosesReservasiDalamTransaksi(tx, id),
      { isolationLevel: "Serializable" }
    );

    if (!hasil) continue;

    if (hasil.jenis === "kedaluwarsa") {
      reservasiKedaluwarsa += 1;
      if (hasil.pelanggaran.tercatat) pelanggaranTercatat += 1;
      terbitkanKedaluwarsa(hasil, false);
      if (hasil.pelanggaran.blokir_diperbarui) {
        blokirSementaraDiterapkan += 1;
      }
    } else {
      pengingatTerkirim += 1;
      emitRealtimeEvent({
        topic: "notifikasi",
        action: "created",
        pengguna_id: hasil.pengguna_id,
        target_peran: "warga",
        entity_id: hasil.notifikasi_id,
      });
    }
  }

  if (reservasiKedaluwarsa > 0) invalidateCatalogCache();

  return {
    pengingat_terkirim: pengingatTerkirim,
    reservasi_kedaluwarsa: reservasiKedaluwarsa,
    pelanggaran_pengajuan_tercatat: pelanggaranTercatat,
    blokir_sementara_diterapkan: blokirSementaraDiterapkan,
    ...blokirSelesai,
  };
}
