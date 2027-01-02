import type { Metadata } from "next";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { CatalogExplorer } from "@/components/catalog/catalog-explorer";
import { PublicCatalogRealtimeSync } from "@/components/catalog/public-catalog-realtime-sync";
import { getPaginatedCatalog } from "@/server/catalog";
import { ambilSesiAktif } from "@/server/auth";

export const metadata: Metadata = {
  title: "Pencarian Buku | BILIK BAZMA",
  description:
    "Temukan buku perpustakaan digital SMK TI BAZMA berdasarkan kategori, penulis, dan ketersediaan.",
};

interface PencarianPageProps {
  searchParams: Promise<{
    q?: string;
    kategori?: string;
    penulis?: string;
    tersedia?: string;
    sort?: string;
    kelas_ddc?: string;
    kode_ddc?: string;
  }>;
}

export default async function PencarianPage({ searchParams }: PencarianPageProps) {
  const sp = await searchParams;
  const q = (sp.q || "").trim();
  const kategori = (sp.kategori || "Semua").trim();
  const penulis = (sp.penulis || "").trim();
  const tersediaOnly = sp.tersedia === "true";
  const kelasDdc = (sp.kelas_ddc || "").trim();
  const kodeDdc = (sp.kode_ddc || "").trim();
  const sort =
    sp.sort === "az" || sp.sort === "za" || sp.sort === "terbaru" ? sp.sort : "relevan";

  const sesi = await ambilSesiAktif();
  const initial = await getPaginatedCatalog({
    q,
    kategori,
    penulis,
    tersediaOnly,
    kelasDdc,
    kodeDdc,
    sort,
    limit: 12,
    userId: sesi?.pengguna.id ?? null,
  });
  const kunciKetersediaan = initial.books
    .map(
      (buku) =>
        `${buku.id}:${buku.eksemplar_tersedia}:${buku.total_eksemplar}:${buku.jumlah_antrean ?? 0}:${buku.maks_antrean ?? 0}`
    )
    .join("|");
  const kunciKatalog = JSON.stringify({
    q,
    kategori,
    penulis,
    tersediaOnly,
    kelasDdc,
    kodeDdc,
    sort,
    total: initial.total,
    ketersediaan: kunciKetersediaan,
  });

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicCatalogRealtimeSync />
      <UtilityBar />
      <Header />
      <main className="flex-1 py-6 pb-24 md:py-8">
        <CatalogExplorer
          key={kunciKatalog}
          initialBooks={initial.books}
          categories={initial.categories}
          initialTotal={initial.total}
          initialCursor={initial.nextCursor}
          initialHasMore={initial.hasMore}
          initialQuery={q}
          initialCategory={kategori}
          initialAuthor={penulis}
          initialAvailableOnly={tersediaOnly}
          initialSort={sort}
          initialDdcClass={kelasDdc}
          initialDdcCode={kodeDdc}
        />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
