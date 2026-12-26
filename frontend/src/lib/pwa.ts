export type PlatformPemasanganPwa = "android" | "iphone" | "lainnya";

export function tentukanPlatformPemasanganPwa(
  identitasPeramban: string
): PlatformPemasanganPwa {
  if (/android/i.test(identitasPeramban)) return "android";
  if (/iPhone|iPod/i.test(identitasPeramban)) return "iphone";
  return "lainnya";
}

export function perambanMenunjukkanPonsel(identitasPeramban: string): boolean {
  return (
    /iPhone|iPod/i.test(identitasPeramban) ||
    /Android.*Mobile/i.test(identitasPeramban)
  );
}

export function pemindaiOpnameTersedia(
  identitasPeramban: string,
  aplikasiTerpasang: boolean
): boolean {
  return aplikasiTerpasang && perambanMenunjukkanPonsel(identitasPeramban);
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
  return (
    typeof navigator !== "undefined" &&
    pemindaiOpnameTersedia(navigator.userAgent, aplikasiPwaMandiri())
  );
}
