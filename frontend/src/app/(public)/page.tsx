import * as React from "react";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { HomeAmbientAscii } from "@/components/layout/home-ambient-ascii";
import { BannerCarousel } from "@/components/home/banner-carousel";
import { CategoryChips } from "@/components/home/category-chips";
import { BookRow } from "@/components/home/book-row";
import { LainnyaGrid } from "@/components/home/lainnya-grid";
import { PublicCatalogRealtimeSync } from "@/components/catalog/public-catalog-realtime-sync";
import { getPaginatedCatalog } from "@/server/catalog";
import { ambilSesiAktif } from "@/server/auth";

export const dynamic = "force-dynamic";

function SectionSkeleton({ count = 6, carousel = false }: { count?: number; carousel?: boolean }) {
  const columns = count > 6 ? "xl:grid-cols-7" : "xl:grid-cols-6";
  const layoutClass = carousel
    ? "flex gap-3 overflow-hidden"
    : `grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 ${columns} gap-3 sm:gap-4`;

  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-6 w-44 rounded-md bg-muted animate-pulse" />
      <div className={layoutClass}>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className={carousel ? "w-[180px] shrink-0 space-y-2" : "space-y-2"}>
            <div className="aspect-[2/3] rounded-xl bg-muted animate-pulse" />
            <div className="h-4 w-4/5 rounded bg-muted animate-pulse" />
            <div className="h-3 w-3/5 rounded bg-muted/70 animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function PilihanUntukAndaSection({
  featuredBooksPromise,
}: {
  featuredBooksPromise: ReturnType<typeof getPaginatedCatalog>;
}) {
  const result = await featuredBooksPromise;
  if (result.books.length === 0) return null;

  return (
    <BookRow
      title="Pilihan untuk Anda"
      books={result.books}
      viewAllHref="/pencarian"
    />
  );
}

async function LainnyaSection({
  userId,
  featuredBooksPromise,
}: {
  userId: string | null;
  featuredBooksPromise: ReturnType<typeof getPaginatedCatalog>;
}) {
  const featured = await featuredBooksPromise;
  const excludeIds = featured.books.map((b) => b.id);

  const lainnya = await getPaginatedCatalog({
    excludeIds,
    limit: 24,
    userId,
  });
  const kunciKetersediaan = lainnya.books
    .map(
      (buku) =>
        `${buku.id}:${buku.eksemplar_tersedia}:${buku.total_eksemplar}:${buku.jumlah_antrean ?? 0}:${buku.maks_antrean ?? 0}`
    )
    .join("|");

  return (
    <LainnyaGrid
      key={kunciKetersediaan}
      initialBooks={lainnya.books}
      initialCursor={lainnya.nextCursor}
      initialHasMore={lainnya.hasMore}
      excludeIds={excludeIds}
      isAuthenticated={Boolean(userId)}
    />
  );
}

export default async function HomePage() {
  const sesiPromise = ambilSesiAktif();
  const userIdPromise = sesiPromise.then((s) => s?.pengguna.id ?? null);

  // Query 12 pilihan unggulan dipakai bersama oleh PilihanUntukAndaSection & LainnyaSection
  const featuredPromise = userIdPromise.then((userId) =>
    getPaginatedCatalog({
      tersediaOnly: true,
      limit: 12,
      userId,
    })
  );

  return (
    <div className="relative flex min-h-screen flex-col bg-background text-foreground">
      <HomeAmbientAscii />

      <div className="relative z-10 flex min-h-screen flex-col">
        <PublicCatalogRealtimeSync />
        <UtilityBar />
        <Header />

        <main className="flex-1 pt-0 pb-24 md:py-7">
          <div className="mx-auto w-[min(calc(100%-32px),1280px)] sm:w-[min(calc(100%-48px),1280px)] space-y-7 sm:space-y-9">
            <BannerCarousel />
            <CategoryChips />

            <React.Suspense fallback={<SectionSkeleton count={12} carousel />}>
              <PilihanUntukAndaSection featuredBooksPromise={featuredPromise} />
            </React.Suspense>

            <React.Suspense fallback={<SectionSkeleton count={12} />}>
              <LainnyaWrapper userIdPromise={userIdPromise} featuredPromise={featuredPromise} />
            </React.Suspense>
          </div>
        </main>

        <Footer />
        <MobileNav />
      </div>
    </div>
  );
}

async function LainnyaWrapper({
  userIdPromise,
  featuredPromise,
}: {
  userIdPromise: Promise<string | null>;
  featuredPromise: ReturnType<typeof getPaginatedCatalog>;
}) {
  const userId = await userIdPromise;
  return <LainnyaSection userId={userId} featuredBooksPromise={featuredPromise} />;
}
