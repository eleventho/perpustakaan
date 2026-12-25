import { Prisma } from "@prisma/client";
import { metric } from "@vercel/functions";
import {
  buatKodeTransaksi,
  buatKodeTransaksiHistoris,
} from "@/server/kode-transaksi";

export async function kunciBukuSirkulasi(
  tx: Prisma.TransactionClient,
  buku_id: string
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM buku WHERE id = ${buku_id} FOR UPDATE`;
}

/**
 * Sub-rutin atomik promosi antrean FIFO saat 1 eksemplar layak ('baik') menjadi bebas.
 * Melakukan validasi ulang kelayakan anggota (status blokir, denda aktif, pinjaman/reservasi aktif)
 * sebelum mengubah antrean menjadi pengajuan 'siap_diambil'.
 */
async function jalankanPromosiAntreanFIFO(
  tx: Prisma.TransactionClient,
  buku_id: string,
  eksemplar_id: string
) {
  await kunciBukuSirkulasi(tx, buku_id);

  const pinjamanAktif = await tx.pinjaman.findFirst({
    where: {
      eksemplar_id,
      status: { in: ["aktif", "terlambat"] },
    },
    select: { id: true },
  });
  if (pinjamanAktif) {
    metric("sirkulasi.antrean.promosi_ditolak", 1, {
      alasan: "pinjaman_aktif",
    });
    throw new Error(
      `Eksemplar ${eksemplar_id} masih memiliki pinjaman aktif dan tidak dapat dipromosikan.`
    );
  }

  const kandidatList = await tx.reservasi.findMany({
    where: {
      buku_id,
      jenis: "antre",
      status: "menunggu",
    },
    orderBy: [{ created_at: "asc" }, { id: "asc" }],
    include: {
      buku: true,
      pengguna: true,
    },
  });

  const kebijakan = await tx.kebijakanSistem.findFirst();
  const batasJam = kebijakan?.batas_pengambilan_jam ?? 24;

  for (const kandidat of kandidatList) {
    let alasanBatal: string | null = null;

    if (!kandidat.pengguna || kandidat.pengguna.deleted_at) {
      alasanBatal = "Akun anggota sudah tidak aktif.";
    } else if (kandidat.pengguna.status_blokir !== "normal") {
      alasanBatal = "Akun Anda sedang dalam status blokir.";
    } else {
      const [dendaAktifCount, pinjamanAktifCount, reservasiSiapCount] = await Promise.all([
        tx.denda.count({
          where: {
            pinjaman: { pengguna_id: kandidat.pengguna_id },
            status: "belum_lunas",
            nominal: { gt: 0 },
          },
        }),
        tx.pinjaman.count({
          where: {
            pengguna_id: kandidat.pengguna_id,
            status: { in: ["aktif", "terlambat"] },
          },
        }),
        tx.reservasi.count({
          where: {
            pengguna_id: kandidat.pengguna_id,
            status: "siap_diambil",
            id: { not: kandidat.id },
          },
        }),
      ]);

      if (dendaAktifCount > 0) {
        alasanBatal = "Masih terdapat denda yang belum lunas.";
      } else if (pinjamanAktifCount > 0 || reservasiSiapCount > 0) {
        alasanBatal = "Anda masih memiliki peminjaman atau reservasi aktif lainnya.";
      }
    }

    if (alasanBatal) {
      await tx.reservasi.update({
        where: { id: kandidat.id },
        data: { status: "batal", alasan_batal: alasanBatal },
      });

      if (kandidat.pengguna && !kandidat.pengguna.deleted_at) {
        await tx.notifikasi.create({
          data: {
            pengguna_id: kandidat.pengguna_id,
            target_peran: "warga",
            judul: "Antrean Buku Dibatalkan Otomatis",
            pesan: `Antrean Anda untuk buku "${kandidat.buku.judul}" (${kandidat.kode_antrean ?? kandidat.kode_reservasi}) dibatalkan otomatis saat giliran tiba: ${alasanBatal}`,
            tautan: "/profil?tab=antrean",
          },
        });
      }
      continue;
    }

    const waktu_tenggat = new Date(Date.now() + batasJam * 60 * 60 * 1000);

    await tx.eksemplar.update({
      where: { id: eksemplar_id },
      data: { status: "direservasi" },
    });

    const kodeAntrean =
      kandidat.kode_antrean ??
      (kandidat.kode_reservasi.startsWith("ANT-")
        ? kandidat.kode_reservasi
        : buatKodeTransaksiHistoris("ANT", kandidat.created_at, kandidat.id));
    const dipromosikan = await tx.reservasi.update({
      where: { id: kandidat.id },
      data: {
        ...(kandidat.kode_reservasi.startsWith("ANT-")
          ? { kode_reservasi: buatKodeTransaksi("RSV") }
          : {}),
        kode_antrean: kodeAntrean,
        eksemplar_id,
        jenis: "pengajuan",
        status: "siap_diambil",
        waktu_tenggat,
      },
    });

    await tx.notifikasi.create({
      data: {
        pengguna_id: kandidat.pengguna_id,
        target_peran: "warga",
        judul: "Antrean Menjadi Pengajuan Peminjaman",
        pesan: `Antrean Anda untuk buku "${kandidat.buku.judul}" mendapat giliran. Pengajuan peminjaman siap diambil dalam ${batasJam} jam dengan kode ${dipromosikan.kode_reservasi}. Kode antrean: ${dipromosikan.kode_antrean ?? kandidat.kode_reservasi}.`,
        tautan: "/profil?tab=peminjaman&subtab=pengajuan",
      },
    });

    const admins = await tx.pengguna.findMany({
      where: {
        deleted_at: null,
        OR: [
          { is_admin_master: true },
          { peran: { hasSome: ["admin", "admin_master"] } },
        ],
      },
      select: { id: true },
    });

    if (admins.length > 0) {
      await tx.notifikasi.createMany({
        data: admins.map((adm) => ({
          pengguna_id: adm.id,
          target_peran: "admin",
          judul: "Antrean FIFO Menjadi Pengajuan",
          pesan: `${kandidat.pengguna.nama_lengkap} (${kandidat.pengguna.nomor_induk}) mendapat giliran buku "${kandidat.buku.judul}" (${dipromosikan.kode_reservasi}; antrean ${dipromosikan.kode_antrean ?? kandidat.kode_reservasi}).`,
          tautan: `/admin/sirkulasi?warga=${kandidat.pengguna_id}&reservasi=${dipromosikan.id}`,
        })),
      });
    }

    return dipromosikan;
  }

  await tx.eksemplar.update({
    where: { id: eksemplar_id },
    data: { status: "tersedia" },
  });
  return null;
}

export async function promosikanAntreanFIFO(
  tx: Prisma.TransactionClient,
  buku_id: string,
  eksemplar_id: string
) {
  const mulai = performance.now();

  try {
    const hasil = await jalankanPromosiAntreanFIFO(tx, buku_id, eksemplar_id);
    metric("sirkulasi.antrean.promosi", 1, {
      outcome: hasil ? "dipromosikan" : "tidak_ada_kandidat",
    });
    return hasil;
  } catch (error) {
    metric("sirkulasi.antrean.promosi", 1, { outcome: "gagal" });
    throw error;
  } finally {
    metric("sirkulasi.antrean.promosi_duration_ms", performance.now() - mulai);
  }
}
