import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { BannerCarousel } from "@/components/home/banner-carousel";
import { CategoryChips } from "@/components/home/category-chips";
import { BookRow } from "@/components/home/book-row";
import { getCatalogData } from "@/server/catalog";
import { ambilSesiAktif } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sesi = await ambilSesiAktif();
  const { books } = await getCatalogData(sesi?.pengguna.id ?? null);

  const featuredTitles = ["Laskar Pelangi", "Bumi", "Hujan", "Laut Bercerita", "Gadis Kretek"];
  const newBooks = featuredTitles
    .map((title) => books.find((b) => b.judul === title))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  const featuredIds = new Set(newBooks.map((b) => b.id));
  const personalizedBooks = books.filter((b) => !featuredIds.has(b.id));

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <UtilityBar />
      <Header />

      <main className="flex-1 py-5 sm:py-7">
        <div className="mx-auto w-[min(calc(100%-32px),1280px)] sm:w-[min(calc(100%-48px),1280px)] space-y-7 sm:space-y-9">
          <BannerCarousel />
          <CategoryChips />

          <BookRow
            title="Buku Terkini"
            books={newBooks.length > 0 ? newBooks : books.slice(0, 5)}
            viewAllHref="/pencarian?filter=baru"
          />

          <BookRow
            title="Pilihan untuk Anda"
            books={personalizedBooks.length > 0 ? personalizedBooks : books.slice(0, 6)}
            viewAllHref="/pencarian?filter=pilihan"
          />
        </div>
      </main>

      <Footer />
      <MobileNav />
    </div>
  );
}
