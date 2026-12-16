import { prisma } from "@/server/prisma";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { invalidateCatalogCache } from "@/server/catalog";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { tentukanTahapPengingatPengajuan } from "@/lib/pengingat-pengajuan";
import { catatAuditCommit } from "@/server/audit";

const JAM_DALAM_MS = 60 * 60 * 1000;

export async function prosesPengingatPengajuan() {
  const batasPemeriksaan = new Date(Date.now() + 18 * JAM_DALAM_MS);
  const reservasiAktif = await prisma.reservasi.findMany({
    where: {
      status: "siap_diambil",
      waktu_tenggat: { lte: batasPemeriksaan },
    },
    select: { id: true },
  });

  let pengingatTerkirim = 0;
  let reservasiKedaluwarsa = 0;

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
              alasan_batal: "Batas waktu pengambilan 24 jam telah berakhir.",
            },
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
          };
        }

        const tahap = tentukanTahapPengingatPengajuan(
          reservasi.waktu_tenggat,
          new Date()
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

  return { pengingat_terkirim: pengingatTerkirim, reservasi_kedaluwarsa: reservasiKedaluwarsa };
}
