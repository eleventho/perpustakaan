"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { TabRiwayatMembaca } from "@/components/profile/tab-riwayat-membaca";
import { useAuth } from "@/lib/auth-context";

export default function RiwayatLiterasiPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/masuk?next=/profil/literasi");
    }
  }, [isLoading, router, user]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="hidden lg:block">
        <UtilityBar />
        <Header />
      </div>

      <header className="sticky top-0 z-30 flex h-14 items-center bg-card px-2 pt-[env(safe-area-inset-top,0px)] shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)] lg:hidden">
        <Link
          href="/profil?tab=literasi"
          aria-label="Kembali ke Pekan Literasi"
          className="flex h-11 w-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-bold tracking-tight text-heading">Riwayat Pekan Literasi</h1>
      </header>

      <main className="flex-1 py-4 pb-10 md:py-8">
        <div className="mx-auto w-[min(calc(100%-24px),1280px)] space-y-5 sm:w-[min(calc(100%-48px),1280px)]">
          <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
            <Link href="/" className="hover:text-foreground">Beranda</Link>
            <span>/</span>
            <Link href="/profil" className="hover:text-foreground">Profil</Link>
            <span>/</span>
            <span className="font-medium text-foreground">Pekan Literasi</span>
          </nav>

          <header className="hidden items-center gap-2.5 border-b border-border pb-5 lg:flex">
            <BookOpen className="h-7 w-7 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">
              Riwayat Pekan Literasi
            </h1>
          </header>

          {isLoading ? (
            <div className="flex justify-center py-16" role="status">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
            </div>
          ) : (
            <TabRiwayatMembaca />
          )}
        </div>
      </main>

      <Footer desktopOnly />
    </div>
  );
}
