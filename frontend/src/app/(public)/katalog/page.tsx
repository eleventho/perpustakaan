import { redirect } from "next/navigation";

interface KatalogPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function KatalogPage({ searchParams }: KatalogPageProps) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
    else value?.forEach((entry) => params.append(key, entry));
  }

  const query = params.toString();
  redirect(query ? `/pencarian?${query}` : "/pencarian");
}
