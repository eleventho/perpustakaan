import { prisma } from "@/server/prisma";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { invalidateCatalogCache } from "@/server/catalog";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { tentukanTahapPengingatPengajuan } from "@/lib/pengingat-pengajuan";
import { catatAuditCommit } from "@/server/audit";
import { catatPelanggaranPengajuan } from "@/server/pelanggaran-pengajuan";

const JAM_DALAM_MS = 60 * 60 * 1000;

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
      async (tx) => {
        await tx.$queryRaw`
          SELECT pg_advisory_xact_lock(hashtext(${id}), hashtext('pengingat_reservasi'))
        `;

        let reservasi = await tx.reservasi.findUnique({
          where: { id },
          include: { buku: { select: { judul: true } } },
        });
        if (
          !reservasi ||
          reservasi.status !== "siap_diambil" ||
          !reservasi.waktu_tenggat
        ) {
          return null;
        }

        const waktuSekarang = new Date();
        if (reservasi.waktu_tenggat.getTime() <= waktuSekarang.getTime()) {
          await kunciBukuSirkulasi(tx, reservasi.buku_id);
          reservasi = await tx.reservasi.findUnique({
            where: { id },
            include: { buku: { select: { judul: true } } },
          });
          if (
            !reservasi ||
            reservasi.status !== "siap_diambil" ||
            !reservasi.waktu_tenggat ||
            reservasi.waktu_tenggat.getTime() > new Date().getTime()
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
            sekarang: waktuSekarang,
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
              judul: "Pengajuan Peminjaman Kedaluwarsa",
              pesan: `Batas waktu pengambilan buku "${reservasi.buku.judul}" telah berakhir. Eksemplar dikembalikan ke sirkulasi.`,
              tautan: `/profil/peminjaman/${reservasi.id}`,
            },
          });

          return {
            jenis: "kedaluwarsa" as const,
            pengguna_id: reservasi.pengguna_id,
            reservasi_id: reservasi.id,
            eksemplar_id: eksemplarId,
            notifikasi_id: notifikasi.id,
            dipromosikan,
            pelanggaran,
          };
        }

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
          jenis: "pengingat" as const,
          pengguna_id: reservasi.pengguna_id,
          reservasi_id: reservasi.id,
          notifikasi_id: notifikasi.id,
        };
      },
      { isolationLevel: "Serializable" }
    );

    if (!hasil) continue;

    if (hasil.jenis === "kedaluwarsa") {
      reservasiKedaluwarsa += 1;
      if (hasil.pelanggaran.tercatat) pelanggaranTercatat += 1;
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
        blokirSementaraDiterapkan += 1;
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
