export function normalisasiSlugBuku(judul: string): string {
  const slug = judul
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("id-ID")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "buku";
}

export async function buatSlugBukuUnik(
  judul: string,
  slugSudahDipakai: (slug: string) => Promise<boolean>
): Promise<string> {
  const slugDasar = normalisasiSlugBuku(judul);
  let slug = slugDasar;
  let nomor = 2;

  while (await slugSudahDipakai(slug)) {
    slug = `${slugDasar}-${nomor}`;
    nomor += 1;
  }

  return slug;
}
