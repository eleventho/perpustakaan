import type { Metadata } from "next";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { CatalogExplorer } from "@/components/catalog/catalog-explorer";
import { getPaginatedCatalog } from "@/server/catalog";
import { ambilSesiAktif } from "@/server/auth";

export const metadata: Metadata = {
  title: "Katalog Buku | BILIK BAZMA",
  description:
    "Telusuri koleksi buku perpustakaan digital SMK TI BAZMA dengan pencarian cepat, filter kategori, dan pemuatan bertahap.",
};

interface KatalogPageProps {
  searchParams: Promise<{
    q?: string;
    kategori?: string;
    penulis?: string;
    tersedia?: string;
    sort?: string;
  }>;
}

export default async function KatalogPage({ searchParams }: KatalogPageProps) {
  const sp = await searchParams;
  const q = (sp.q || "").trim();
  const kategori = (sp.kategori || "Semua").trim();
  const penulis = (sp.penulis || "").trim();
  const tersediaOnly = sp.tersedia === "true";
  const sort =
    sp.sort === "az" || sp.sort === "za" || sp.sort === "terbaru" ? sp.sort : "relevan";

  const sesi = await ambilSesiAktif();
  const initial = await getPaginatedCatalog({
    q,
    kategori,
    penulis,
    tersediaOnly,
    sort,
    limit: 12,
    userId: sesi?.pengguna.id ?? null,
  });

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <UtilityBar />
      <Header />
      <main className="flex-1 py-6 pb-24 md:py-8">
        <CatalogExplorer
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
        />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
