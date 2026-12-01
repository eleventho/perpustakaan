"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MOCK_CIRCULATION_ITEMS, MOCK_MEMBERS } from "@/mocks";
import { AlertTriangle, Search, ArrowRight, RotateCcw } from "lucide-react";

export default function DendaPelanggaranPage() {
  const [search, setSearch] = React.useState("");

  const itemsWithFine = MOCK_CIRCULATION_ITEMS.filter((i) => i.denda > 0);
  const totalDendaNominal = itemsWithFine.reduce((sum, i) => sum + i.denda, 0);

  const filtered = itemsWithFine.filter((i) =>
    i.nama_peminjam.toLowerCase().includes(search.toLowerCase()) ||
    i.identitas_peminjam.toLowerCase().includes(search.toLowerCase()) ||
    i.judul_buku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/admin" className="hover:text-foreground transition-colors">
          Beranda Admin
        </Link>
        <span>/</span>
        <span className="text-muted-foreground">Sirkulasi</span>
        <span>/</span>
        <span className="text-foreground font-medium">Denda &amp; Pelanggaran</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <AlertTriangle className="h-7 w-7 text-destructive" />
            <span>Denda &amp; Pelanggaran Sirkulasi</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Rekapitulasi denda keterlambatan pengembalian buku dan penanganan sanksi akun warga.
          </p>
        </div>

        <Button asChild className="gap-2 text-xs font-semibold">
          <Link href="/admin/sirkulasi?tab=kembali">
            <span>Pelunasan di Meja Sirkulasi</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      {/* Ringkasan Finansial Denda */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-destructive">
            Total Denda Tertunggak
          </span>
          <div className="text-2xl font-extrabold text-destructive">
            Rp {totalDendaNominal.toLocaleString("id-ID")}
          </div>
          <p className="text-[11px] text-muted-foreground">Belum diselesaikan oleh warga</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Warga Berdenda
          </span>
          <div className="text-2xl font-extrabold text-heading">{itemsWithFine.length}</div>
          <p className="text-[11px] text-muted-foreground">Memiliki tunggakan aktif</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tarif Denda Keterlambatan
          </span>
          <div className="text-2xl font-extrabold text-primary">Rp 1.000</div>
          <p className="text-[11px] text-muted-foreground">Per buku per hari terlambat</p>
        </div>
      </div>

      {/* Filter & Tabel Data */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama warga, NISN, atau judul buku..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Nama Warga</th>
                <th className="py-3 px-4">NISN / NIP</th>
                <th className="py-3 px-4">Judul Buku</th>
                <th className="py-3 px-4">Keterlambatan</th>
                <th className="py-3 px-4">Nominal Denda</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Tidak ada tunggakan denda keterlambatan yang ditemukan.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                    <td className="py-3 px-4 font-bold text-heading">
                      {item.nama_peminjam}
                    </td>
                    <td className="py-3 px-4 font-mono text-muted-foreground">
                      {item.identitas_peminjam}
                    </td>
                    <td className="py-3 px-4 text-foreground">
                      {item.judul_buku}
                    </td>
                    <td className="py-3 px-4 text-destructive font-semibold">
                      {item.keterlambatan_hari} Hari
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-destructive">
                      Rp {item.denda.toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button asChild variant="outline" size="sm" className="h-7 text-[11px] gap-1.5">
                        <Link href="/admin/sirkulasi?tab=kembali">
                          <RotateCcw className="h-3 w-3" />
                          <span>Lunasi</span>
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
