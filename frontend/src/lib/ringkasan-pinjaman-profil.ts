import type { UserLoanItem, UserQueueItem } from "@/types/profile";

export function hitungRingkasanPinjamanProfil(
  pinjaman: readonly Pick<UserLoanItem, "status">[],
  reservasi: readonly Pick<UserQueueItem, "jenis" | "status">[]
) {
  const reservasiAktif = reservasi.filter(
    ({ status }) => status === "menunggu" || status === "siap_diambil"
  );

  return {
    pinjaman:
      pinjaman.filter(({ status }) => status !== "kembali").length +
      reservasiAktif.filter(({ jenis }) => jenis === "pengajuan").length,
    antrean: reservasiAktif.filter(({ jenis }) => jenis === "antre").length,
  };
}
