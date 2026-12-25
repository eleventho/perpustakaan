import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";

export default function WargaLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <UtilityBar />
      <Header />
      <main
        className="flex-1 mx-auto w-[min(calc(100%-32px),1120px)] sm:w-[min(calc(100%-48px),1120px)] py-6 pb-24 md:py-8 space-y-6"
        aria-busy="true"
        aria-label="Memuat halaman warga"
      >
        <div className="h-7 w-52 rounded-md bg-muted animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="h-64 rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="h-14 w-14 rounded-full bg-muted animate-pulse" />
            <div className="h-4 w-3/4 rounded bg-muted animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-muted/70 animate-pulse" />
          </div>
          <div className="md:col-span-3 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 rounded-xl border border-border bg-card animate-pulse" />
            ))}
          </div>
        </div>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
