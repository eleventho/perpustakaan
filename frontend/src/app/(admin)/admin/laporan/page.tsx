"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BarChart3, TrendingUp, Users, BookOpen, Download } from "lucide-react";

export default function LaporanStatistikPage() {
  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/admin" className="hover:text-foreground transition-colors">
          Beranda Admin
        </Link>
        <span>/</span>
        <span className="text-muted-foreground">Pengelolaan</span>
        <span>/</span>
        <span className="text-foreground font-medium">Laporan &amp; Statistik</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <BarChart3 className="h-7 w-7 text-primary" />
            <span>Laporan &amp; Analisis Statistik Perpustakaan</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Ringkasan analitik perputaran sirkulasi buku, tingkat keterlambatan, dan buku terpopuler di lingkungan SMK TI BAZMA.
          </p>
        </div>
      </div>

      {/* Metrik Analitik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Sirkulasi Bulan Ini
          </span>
          <div className="text-2xl font-extrabold text-heading">142 Transaksi</div>
          <p className="text-[11px] text-emerald-600 font-semibold">+18% dari bulan lalu</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Warga Aktif Meminjam
          </span>
          <div className="text-2xl font-extrabold text-primary">87 Warga</div>
          <p className="text-[11px] text-muted-foreground">Siswa dan tenaga pendidik</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Rata-rata Durasi Pinjam
          </span>
          <div className="text-2xl font-extrabold text-heading">5.4 Hari</div>
          <p className="text-[11px] text-muted-foreground">Batas standar 7 hari</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Kategori Terfavorit
          </span>
          <div className="text-2xl font-extrabold text-heading">Rekayasa SIJA</div>
          <p className="text-[11px] text-muted-foreground">42% total sirkulasi</p>
        </div>
      </div>

      {/* Tabel Buku Terpopuler */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h2 className="text-sm font-bold text-heading">5 Buku Paling Sering Dipinjam</h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Peringkat</th>
                <th className="py-3 px-4">Judul Koleksi Buku</th>
                <th className="py-3 px-4">Penulis</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4 text-right">Frekuensi Pinjam</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              <tr className="hover:bg-muted/40 transition-colors">
                <td className="py-3 px-4 font-bold text-primary">#1</td>
                <td className="py-3 px-4 font-bold text-heading">Bumi</td>
                <td className="py-3 px-4 text-muted-foreground">Tere Liye</td>
                <td className="py-3 px-4">Sastra &amp; Bahasa</td>
                <td className="py-3 px-4 text-right font-bold text-foreground">34 kali</td>
              </tr>
              <tr className="hover:bg-muted/40 transition-colors">
                <td className="py-3 px-4 font-bold text-primary">#2</td>
                <td className="py-3 px-4 font-bold text-heading">Pemrograman Web Modern</td>
                <td className="py-3 px-4 text-muted-foreground">Tim Guru SIJA</td>
                <td className="py-3 px-4">Teknologi &amp; SIJA</td>
                <td className="py-3 px-4 text-right font-bold text-foreground">29 kali</td>
              </tr>
              <tr className="hover:bg-muted/40 transition-colors">
                <td className="py-3 px-4 font-bold text-primary">#3</td>
                <td className="py-3 px-4 font-bold text-heading">Laskar Pelangi</td>
                <td className="py-3 px-4 text-muted-foreground">Andrea Hirata</td>
                <td className="py-3 px-4">Sastra &amp; Bahasa</td>
                <td className="py-3 px-4 text-right font-bold text-foreground">26 kali</td>
              </tr>
              <tr className="hover:bg-muted/40 transition-colors">
                <td className="py-3 px-4 font-bold text-primary">#4</td>
                <td className="py-3 px-4 font-bold text-heading">Jaringan Komputer &amp; Cloud</td>
                <td className="py-3 px-4 text-muted-foreground">Dr. Iwan Prasetyo</td>
                <td className="py-3 px-4">Teknologi &amp; SIJA</td>
                <td className="py-3 px-4 text-right font-bold text-foreground">22 kali</td>
              </tr>
              <tr className="hover:bg-muted/40 transition-colors">
                <td className="py-3 px-4 font-bold text-primary">#5</td>
                <td className="py-3 px-4 font-bold text-heading">The Psychology of Money</td>
                <td className="py-3 px-4 text-muted-foreground">Morgan Housel</td>
                <td className="py-3 px-4">Pengembangan Diri</td>
                <td className="py-3 px-4 text-right font-bold text-foreground">19 kali</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
