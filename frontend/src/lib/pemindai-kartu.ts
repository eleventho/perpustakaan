export interface KeadaanPemindaiKartu {
  nilai: string;
  waktu_terakhir: number;
}

export interface HasilPemindaiKartu {
  buffer: KeadaanPemindaiKartu;
  kode_kartu: string | null;
}

const BATAS_ANTAR_TOMBOL_MS = 50;
const PANJANG_MINIMUM_KODE = 2;
const PANJANG_MAKSIMUM_KODE = 128;

export function olah_tombol_pemindai(
  keadaan: KeadaanPemindaiKartu,
  tombol: string,
  waktu: number
): HasilPemindaiKartu {
  if (tombol === "Enter") {
    const kode_kartu =
      keadaan.nilai.length >= PANJANG_MINIMUM_KODE &&
      waktu - keadaan.waktu_terakhir <= BATAS_ANTAR_TOMBOL_MS
        ? keadaan.nilai
        : null;

    return {
      buffer: { nilai: "", waktu_terakhir: 0 },
      kode_kartu,
    };
  }

  if (tombol.length !== 1) {
    return { buffer: keadaan, kode_kartu: null };
  }

  if (/\s/u.test(tombol)) {
    return {
      buffer: { nilai: "", waktu_terakhir: 0 },
      kode_kartu: null,
    };
  }

  const nilai =
    waktu - keadaan.waktu_terakhir <= BATAS_ANTAR_TOMBOL_MS
      ? keadaan.nilai + tombol
      : tombol;

  if (nilai.length > PANJANG_MAKSIMUM_KODE) {
    return {
      buffer: { nilai: "", waktu_terakhir: 0 },
      kode_kartu: null,
    };
  }

  return {
    buffer: { nilai, waktu_terakhir: waktu },
    kode_kartu: null,
  };
}
