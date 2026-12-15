import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export default function SyaratKetentuanPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="hidden md:block">
        <UtilityBar />
        <Header />
      </div>

      {/* Mobile Fullscreen Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center bg-card px-2 pt-[env(safe-area-inset-top,0px)] shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)] md:hidden">
        <div className="flex items-center gap-1">
          <Link
            href="/profil"
            aria-label="Kembali ke Akun"
            className="flex h-11 w-11 items-center justify-center rounded-full text-foreground hover:bg-muted"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-base font-bold text-heading">Syarat &amp; Ketentuan</h1>
        </div>
      </header>

      <main className="flex-1 py-5 md:py-10">
        <div className="mx-auto w-[min(calc(100%-32px),860px)] space-y-6">
          <div className="hidden md:block space-y-1 border-b border-border pb-4">
            <h1 className="text-2xl font-bold text-heading">Syarat &amp; Ketentuan Layanan BILIK</h1>
            <p className="text-xs text-muted-foreground">
              Perpustakaan Digital SMK TI BAZMA
            </p>
          </div>

          <section className="space-y-4 rounded-xl border border-border bg-card p-5 text-xs sm:text-sm leading-relaxed text-foreground/90">
            <div className="space-y-1.5">
              <h2 className="font-bold text-heading">1. Keanggotaan &amp; Batas Pinjaman</h2>
              <p>
                Setiap warga sekolah aktif dapat mengajukan peminjaman maksimal 1 judul buku aktif
                dalam satu waktu, dengan masa pinjam standar sesuai kebijakan perpustakaan.
              </p>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-bold text-heading">2. Pengajuan &amp; Batas Pengambilan 24 Jam</h2>
              <p>
                Buku yang berstatus siap diambil wajib diambil di meja sirkulasi perpustakaan maksimal
                24 jam setelah pengajuan disiapkan. Pengajuan yang melewati tenggat akan otomatis dibatalkan.
              </p>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-bold text-heading">3. Antrean Buku (FIFO)</h2>
              <p>
                Antrean buku diproses sesuai urutan pendaftaran (First-In, First-Out). Warga pada urutan
                teratas akan otomatis dipromosikan ketika eksemplar kembali tersedia.
              </p>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-bold text-heading">4. Keterlambatan &amp; Tanggung Jawab</h2>
              <p>
                Pengembalian melewati jatuh tempo dikenakan denda keterlambatan sesuai ketentuan sekolah
                dan membatasi pengajuan baru hingga pinjaman serta denda diselesaikan.
              </p>
            </div>
          </section>
        </div>
      </main>

      <Footer desktopOnly />
    </div>
  );
}
