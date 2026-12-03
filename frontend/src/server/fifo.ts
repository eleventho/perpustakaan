import { Prisma } from "@prisma/client";

/**
 * Sub-rutin atomik promosi antrean FIFO saat 1 eksemplar layak ('baik') menjadi bebas.
 * Melakukan validasi ulang kelayakan anggota (status blokir, denda aktif, pinjaman/reservasi aktif)
 * sebelum mempromosikan kandidat ke status 'siap_diambil'.
 */
export async function promosikanAntreanFIFO(
  tx: Prisma.TransactionClient,
  buku_id: string,
  eksemplar_id: string
) {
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
            pesan: `Antrean Anda untuk buku "${kandidat.buku.judul}" (${kandidat.kode_reservasi}) dibatalkan otomatis saat giliran tiba: ${alasanBatal}`,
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

    const dipromosikan = await tx.reservasi.update({
      where: { id: kandidat.id },
      data: {
        eksemplar_id,
        status: "siap_diambil",
        waktu_tenggat,
      },
    });

    await tx.notifikasi.create({
      data: {
        pengguna_id: kandidat.pengguna_id,
        target_peran: "warga",
        judul: "Antrean Anda Siap Diambil",
        pesan: `Buku "${kandidat.buku.judul}" kini tersedia untuk Anda (${dipromosikan.kode_reservasi}). Ambil di perpustakaan dalam ${batasJam} jam.`,
        tautan: "/profil?tab=antrean",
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
          judul: "Antrean FIFO Siap Diambil",
          pesan: `${kandidat.pengguna.nama_lengkap} (${kandidat.pengguna.nomor_induk}) mendapat giliran buku "${kandidat.buku.judul}" (${dipromosikan.kode_reservasi}).`,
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
