const ORIGIN_INTERNAL = "https://bilik.invalid";

export function tentukanTujuanLokal(nilai: string | null): string {
  if (
    !nilai ||
    !nilai.startsWith("/") ||
    nilai.startsWith("//") ||
    nilai.includes("\\") ||
    /[\u0000-\u001f]/.test(nilai)
  ) {
    return "/";
  }

  try {
    const tujuan = new URL(nilai, ORIGIN_INTERNAL);
    if (tujuan.origin !== ORIGIN_INTERNAL) return "/";
    return `${tujuan.pathname}${tujuan.search}${tujuan.hash}`;
  } catch {
    return "/";
  }
}
