import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";

export default function PublicLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <UtilityBar />
      <Header />
      <main
        className="flex-1 mx-auto w-[min(calc(100%-32px),1280px)] sm:w-[min(calc(100%-48px),1280px)] py-8 pb-24 md:pb-8 space-y-8"
        aria-busy="true"
        aria-label="Memuat katalog"
      >
        <div className="h-44 sm:h-56 w-full rounded-2xl bg-muted animate-pulse" />
        <div className="space-y-4">
          <div className="h-6 w-48 rounded-md bg-muted animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-2.5">
                <div className="aspect-[2/3] w-full rounded-xl bg-muted animate-pulse" />
                <div className="h-4 w-4/5 rounded bg-muted animate-pulse" />
                <div className="h-3 w-3/5 rounded bg-muted/70 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
