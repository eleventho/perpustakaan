import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export default function KebijakanPrivasiPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="hidden lg:block">
        <UtilityBar />
        <Header />
      </div>

      {/* Mobile Fullscreen Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center bg-card px-2 pt-[env(safe-area-inset-top,0px)] shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)] lg:hidden">
        <div className="flex items-center gap-1">
          <Link
            href="/profil"
            aria-label="Kembali ke Akun"
            className="flex h-11 w-11 items-center justify-center rounded-full text-foreground hover:bg-muted"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-base font-bold text-heading">Kebijakan Privasi</h1>
        </div>
      </header>

      <main className="flex-1 py-5 md:py-10">
        <div className="mx-auto w-[min(calc(100%-32px),860px)] space-y-6">
          <div className="hidden lg:block space-y-1 border-b border-border pb-4">
            <h1 className="text-2xl font-bold text-heading">Kebijakan Privasi BILIK</h1>
            <p className="text-xs text-muted-foreground">
              Pengelolaan Data Warga Sekolah SMK TI BAZMA
            </p>
          </div>

          <section className="space-y-4 rounded-xl border border-border bg-card p-5 text-xs sm:text-sm leading-relaxed text-foreground/90">
            <div className="space-y-1.5">
              <h2 className="font-bold text-heading">1. Data yang Dikumpulkan</h2>
              <p>
                BILIK menyimpan data identitas akademik (nama lengkap, nomor induk, kelas/jabatan),
                email opsional, foto profil, serta riwayat sirkulasi peminjaman dan kunjungan perpustakaan.
              </p>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-bold text-heading">2. Penggunaan Data</h2>
              <p>
                Data digunakan semata-mata untuk operasional layanan perpustakaan sekolah: validasi akun,
                antrean buku, pengingat tenggat pengambilan/pengembalian, dan statistik literasi internal.
              </p>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-bold text-heading">3. Keamanan Akses</h2>
              <p>
                Sesi akun dilindungi cookie terenkripsi dan kata sandi tersimpan dalam bentuk hash.
                Warga disarankan mengganti kata sandi secara berkala melalui menu Akun.
              </p>
            </div>
          </section>
        </div>
      </main>

      <Footer desktopOnly />
    </div>
  );
}
