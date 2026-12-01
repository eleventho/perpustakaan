"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MOCK_CIRCULATION_ITEMS } from "@/mocks";
import { BookMarked, Search, ArrowRight, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function DaftarPeminjamanPage() {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"semua" | "aktif" | "terlambat">("semua");

  const items = MOCK_CIRCULATION_ITEMS.filter((item) => {
    if (statusFilter === "aktif" && item.status !== "aktif") return false;
    if (statusFilter === "terlambat" && item.status !== "terlambat") return false;
    const matchSearch =
      item.nama_peminjam.toLowerCase().includes(search.toLowerCase()) ||
      item.identitas_peminjam.toLowerCase().includes(search.toLowerCase()) ||
      item.judul_buku.toLowerCase().includes(search.toLowerCase()) ||
      item.nomor_induk_eksemplar.toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const totalAktif = MOCK_CIRCULATION_ITEMS.filter((i) => i.status === "aktif").length;
  const totalTerlambat = MOCK_CIRCULATION_ITEMS.filter((i) => i.status === "terlambat").length;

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
        <span className="text-foreground font-medium">Daftar Peminjaman</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <BookMarked className="h-7 w-7 text-primary" />
            <span>Daftar Peminjaman Aktif</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitoring seluruh sirkulasi peminjaman buku fisik yang sedang berlangsung di tangan warga.
          </p>
        </div>

        <Button asChild className="gap-2 text-xs font-semibold">
          <Link href="/admin/sirkulasi?tab=peminjaman">
            <span>Buka Meja Sirkulasi</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      {/* Ringkasan Status */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Peminjaman Aktif
          </span>
          <div className="text-2xl font-extrabold text-heading">{totalAktif}</div>
          <p className="text-[11px] text-muted-foreground">Buku sedang dipinjam warga</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Terlambat Kembali
          </span>
          <div className="text-2xl font-extrabold text-destructive">{totalTerlambat}</div>
          <p className="text-[11px] text-muted-foreground">Melewati batas tenggat waktu</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tingkat Kepatuhan
          </span>
          <div className="text-2xl font-extrabold text-emerald-600">
            {totalAktif > 0 ? `${Math.round(((totalAktif - totalTerlambat) / totalAktif) * 100)}%` : "100%"}
          </div>
          <p className="text-[11px] text-muted-foreground">Berdasarkan ketepatan waktu</p>
        </div>
      </div>

      {/* Filter & Tabel Data */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama warga, NISN, judul buku, atau nomor eksemplar..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-loan-status" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              Status:
            </label>
            <select
              id="filter-loan-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "semua" | "aktif" | "terlambat")}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
            >
              <option value="semua">Semua Status</option>
              <option value="aktif">Aktif ({totalAktif})</option>
              <option value="terlambat">Terlambat ({totalTerlambat})</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">No. Transaksi</th>
                <th className="py-3 px-4">Peminjam</th>
                <th className="py-3 px-4">Judul Buku &amp; Barcode</th>
                <th className="py-3 px-4">Tgl Pinjam</th>
                <th className="py-3 px-4">Jatuh Tempo</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    Tidak ada transaksi peminjaman yang cocok.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-foreground">
                      {item.nomor_transaksi}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-heading">{item.nama_peminjam}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {item.identitas_peminjam} • {item.kelas_atau_unit}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-foreground">{item.judul_buku}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">
                        {item.nomor_induk_eksemplar}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">{item.tanggal_pinjam}</td>
                    <td className="py-3 px-4 font-semibold text-foreground">
                      {item.tanggal_jatuh_tempo}
                    </td>
                    <td className="py-3 px-4">
                      {item.status === "aktif" && (
                        <Badge variant="outline" className="text-emerald-700 border-emerald-500/30 bg-emerald-500/10 text-[11px]">
                          Aktif
                        </Badge>
                      )}
                      {item.status === "terlambat" && (
                        <Badge variant="destructive" className="text-[11px]">
                          Terlambat ({item.keterlambatan_hari}h)
                        </Badge>
                      )}
                      {item.status === "menunggu_booking" && (
                        <Badge className="bg-primary/10 text-primary border-primary/20 text-[11px]">
                          Pengajuan
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button asChild variant="ghost" size="sm" className="h-7 text-[11px] text-primary">
                        <Link href="/admin/sirkulasi?tab=kembali">
                          Proses Kembali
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
