import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { AmbientAsciiBackground } from "@/components/layout/ambient-ascii-background";
import { FaqCenter } from "@/components/public/faq-center";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Layanan & Ketentuan | BILIK BAZMA",
  description:
    "Informasi mandiri mengenai layanan perpustakaan BILIK, cara Ajuan Peminjaman, Antrean Buku FIFO, perpanjangan, denda keterlambatan, dan tata tertib.",
};

export default function LayananDanKetentuanPage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <AmbientAsciiBackground />

      <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-md shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)] pt-[env(safe-area-inset-top,0px)]">
        <div className="mx-auto flex h-14 w-[min(calc(100%-24px),1040px)] items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-sm font-semibold text-heading hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" />
            <span className="lg:hidden">Layanan &amp; Ketentuan</span>
            <span className="hidden lg:inline text-primary">Kembali ke Beranda</span>
          </Link>

          <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <BookOpen className="h-4 w-4 text-primary" />
            <span>BILIK BAZMA</span>
          </div>
        </div>
      </header>

      <main className="relative z-10 pb-16">
        <FaqCenter />
      </main>
    </div>
  );
}
