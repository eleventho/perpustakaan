import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { FaqCenter } from "@/components/public/faq-center";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Layanan & Ketentuan | BILIK BAZMA",
  description:
    "Informasi mandiri mengenai layanan perpustakaan BILIK, cara Ajuan Peminjaman, Antrean Buku FIFO, perpanjangan, denda keterlambatan, dan tata tertib.",
};

export default function LayananDanKetentuanPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header Mandiri Tanpa Storefront Navbar/Search/Footer */}
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-[min(calc(100%-32px),1040px)] items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-2.5 text-sm font-semibold text-primary hover:bg-primary-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>Kembali ke Beranda</span>
          </Link>

          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <BookOpen className="h-4 w-4 text-primary" />
            <span>BILIK BAZMA</span>
          </div>
        </div>
      </header>

      <main className="pb-16">
        <FaqCenter />
      </main>
    </div>
  );
}
