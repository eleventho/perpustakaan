import * as React from "react";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { HomeAmbientAscii } from "@/components/layout/home-ambient-ascii";
import { BannerCarousel } from "@/components/home/banner-carousel";
import { CategoryChips } from "@/components/home/category-chips";
import { BookRow } from "@/components/home/book-row";
import { ReviewCarousel } from "@/components/home/review-carousel";
import { SocialProfileLinks } from "@/components/home/social-profile-links";
import { PublicCatalogRealtimeSync } from "@/components/catalog/public-catalog-realtime-sync";
import {
  getCachedCatalogCategories,
  getHomepageDiscoveryData,
  getPaginatedCatalog,
  type HomepageDiscoveryData,
} from "@/server/catalog";
import { ambilSesiAktif } from "@/server/auth";
import type { CategoryItem } from "@/types/library";

export const dynamic = "force-dynamic";

function SectionSkeleton({
  count = 6,
  carousel = false,
}: {
  count?: number;
  carousel?: boolean;
}) {
  const columns = count > 6 ? "xl:grid-cols-7" : "xl:grid-cols-6";
  const layoutClass = carousel
    ? "flex gap-3 overflow-hidden"
    : `grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 ${columns} gap-3 sm:gap-4`;

  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-6 w-44 animate-pulse rounded-md bg-muted" />
      <div className={layoutClass}>
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className={carousel ? "w-[180px] shrink-0 space-y-2" : "space-y-2"}>
            <div className="aspect-[2/3] rounded-xl bg-muted" />
            <div className="h-4 w-4/5 rounded bg-muted" />
            <div className="h-3 w-3/5 rounded bg-muted/70" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function PopularSection({
  discoveryPromise,
}: {
  discoveryPromise: Promise<HomepageDiscoveryData>;
}) {
  const discovery = await discoveryPromise;
  if (discovery.popularBooks.length === 0) return null;

  return (
    <BookRow
      title="Buku Terpopuler"
      books={discovery.popularBooks}
      viewAllHref="/pencarian"
    />
  );
}

async function CategoriesSection({
  categoriesPromise,
}: {
  categoriesPromise: Promise<CategoryItem[]>;
}) {
  const categories = await categoriesPromise;
  return <CategoryChips categories={categories} />;
}

async function LatestBooksSection({
  latestBooksPromise,
}: {
  latestBooksPromise: ReturnType<typeof getPaginatedCatalog> | Promise<Awaited<ReturnType<typeof getPaginatedCatalog>>>;
}) {
  const result = await latestBooksPromise;
  if (result.books.length === 0) return null;
  return (
    <BookRow
      title="Buku Terbaru"
      books={result.books}
      viewAllHref="/pencarian?sort=terbaru"
    />
  );
}

async function OtherBooksSection({
  userIdPromise,
  discoveryPromise,
  latestBooksPromise,
}: {
  userIdPromise: Promise<string | null>;
  discoveryPromise: Promise<HomepageDiscoveryData>;
  latestBooksPromise: ReturnType<typeof getPaginatedCatalog> | Promise<Awaited<ReturnType<typeof getPaginatedCatalog>>>;
}) {
  const [userId, discovery, latest] = await Promise.all([
    userIdPromise,
    discoveryPromise,
    latestBooksPromise,
  ]);
  const excludedIds = [
    ...new Set([
      ...discovery.popularBookIds,
      ...latest.books.map((book) => book.id),
    ]),
  ];
  const result = await getPaginatedCatalog({
    excludeIds: excludedIds,
    limit: 24,
    userId,
  });
  if (result.books.length === 0) return null;

  return (
    <BookRow
      title="Lainnya"
      books={result.books}
      viewAllHref="/pencarian"
    />
  );
}

async function ReviewsSection({
  discoveryPromise,
}: {
  discoveryPromise: Promise<HomepageDiscoveryData>;
}) {
  const discovery = await discoveryPromise;
  return <ReviewCarousel reviews={discovery.featuredReviews} />;
}

export default async function HomePage() {
  const sesiPromise = ambilSesiAktif();
  const userIdPromise = sesiPromise.then((session) => session?.pengguna.id ?? null);
  const discoveryPromise = userIdPromise.then((userId) => getHomepageDiscoveryData(userId));
  const categoriesPromise = getCachedCatalogCategories();
  const latestBooksPromise = Promise.all([userIdPromise, discoveryPromise]).then(
    async ([userId, discovery]) => {
      return getPaginatedCatalog({
        excludeIds: discovery.popularBookIds,
        limit: 8,
        sort: "terbaru",
        userId,
      });
    }
  );

  return (
    <div className="relative flex min-h-screen min-w-0 flex-col bg-background text-foreground">
      <HomeAmbientAscii />

      <div className="relative z-10 flex min-h-screen min-w-0 flex-col">
        <PublicCatalogRealtimeSync />
        <UtilityBar />
        <Header />

        <main className="min-w-0 flex-1 pb-24 pt-0 md:py-7">
          <div className="mx-auto w-[min(calc(100%-32px),1280px)] space-y-7 sm:w-[min(calc(100%-48px),1280px)] sm:space-y-9">
            <BannerCarousel />

            <React.Suspense fallback={<div aria-hidden="true" className="h-10" />}>
              <CategoriesSection categoriesPromise={categoriesPromise} />
            </React.Suspense>

            <React.Suspense fallback={<SectionSkeleton count={10} carousel />}>
              <PopularSection discoveryPromise={discoveryPromise} />
            </React.Suspense>

            <React.Suspense fallback={<SectionSkeleton count={8} carousel />}>
              <LatestBooksSection latestBooksPromise={latestBooksPromise} />
            </React.Suspense>

            <React.Suspense fallback={<SectionSkeleton count={12} />}>
              <OtherBooksSection
                userIdPromise={userIdPromise}
                discoveryPromise={discoveryPromise}
                latestBooksPromise={latestBooksPromise}
              />
            </React.Suspense>

            <SocialProfileLinks />

            <React.Suspense fallback={<SectionSkeleton count={3} carousel />}>
              <ReviewsSection discoveryPromise={discoveryPromise} />
            </React.Suspense>
          </div>
        </main>

        <Footer />
        <MobileNav />
      </div>
    </div>
  );
}
