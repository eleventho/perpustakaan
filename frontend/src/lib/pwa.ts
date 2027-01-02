export type PlatformPemasanganPwa = "android" | "iphone" | "lainnya";

export function tentukanPlatformPemasanganPwa(
  identitasPeramban: string
): PlatformPemasanganPwa {
  if (/android/i.test(identitasPeramban)) return "android";
  if (/iPhone|iPod/i.test(identitasPeramban)) return "iphone";
  return "lainnya";
}

export function perangkatPonselAtauTablet(
  identitasPeramban: string,
  platform: string,
  jumlahSentuhan: number
): boolean {
  if (/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(identitasPeramban)) {
    return true;
  }
  return platform === "MacIntel" && jumlahSentuhan > 1;
}

export function izinNotifikasiAwalPerluDitampilkan(
  aplikasiTerpasang: boolean,
  pilihanSudahDisimpan: boolean
): boolean {
  return aplikasiTerpasang && !pilihanSudahDisimpan;
}

export function aplikasiPwaMandiri(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }

  const iosStandalone =
    "standalone" in navigator && navigator.standalone === true;
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone;
}

export function izinPerangkatAwalPerluDitampilkan(
  penggunaMasuk: boolean,
  aplikasiTerpasang: boolean,
  pilihanSudahDisimpan: boolean
): boolean {
  return penggunaMasuk && aplikasiTerpasang && !pilihanSudahDisimpan;
}

export function dapatGunakanPemindaiOpname(): boolean {
  return aplikasiPwaMandiri();
}
