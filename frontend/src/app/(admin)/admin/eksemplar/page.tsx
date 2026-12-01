"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MOCK_BOOK_COPIES } from "@/mocks";
import { Boxes, Search, Plus, QrCode } from "lucide-react";

export default function EksemplarPage() {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("semua");

  const filtered = MOCK_BOOK_COPIES.filter((c) => {
    if (statusFilter !== "semua" && c.status !== statusFilter) return false;
    return (
      c.barcode.toLowerCase().includes(search.toLowerCase()) ||
      c.buku_judul.toLowerCase().includes(search.toLowerCase()) ||
      c.nomor_panggil.toLowerCase().includes(search.toLowerCase())
    );
  });

  const totalCopies = MOCK_BOOK_COPIES.length;
  const totalAvailable = MOCK_BOOK_COPIES.filter((c) => c.status === "tersedia").length;
  const totalLoaned = MOCK_BOOK_COPIES.filter((c) => c.status === "dipinjam").length;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/admin" className="hover:text-foreground transition-colors">
          Beranda Admin
        </Link>
        <span>/</span>
        <span className="text-muted-foreground">Koleksi</span>
        <span>/</span>
        <span className="text-foreground font-medium">Eksemplar Fisik</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <Boxes className="h-7 w-7 text-primary" />
            <span>Manajemen Eksemplar Fisik</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Inventarisasi setiap unit fisik buku perpustakaan lengkap dengan nomor barcode, lokasi rak, dan kondisi fisik.
          </p>
        </div>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Eksemplar
          </span>
          <div className="text-2xl font-extrabold text-heading">{totalCopies}</div>
          <p className="text-[11px] text-muted-foreground">Unit buku tercatat di sistem</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tersedia di Rak
          </span>
          <div className="text-2xl font-extrabold text-emerald-600">{totalAvailable}</div>
          <p className="text-[11px] text-muted-foreground">Siap dipinjam atau disisihkan</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Sedang Dipinjam
          </span>
          <div className="text-2xl font-extrabold text-primary">{totalLoaned}</div>
          <p className="text-[11px] text-muted-foreground">Sedang berada di tangan warga</p>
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
              placeholder="Cari barcode eksemplar, judul buku, atau rak..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-copy-status" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              Status:
            </label>
            <select
              id="filter-copy-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
            >
              <option value="semua">Semua Status</option>
              <option value="tersedia">Tersedia ({totalAvailable})</option>
              <option value="dipinjam">Dipinjam ({totalLoaned})</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Barcode / No. Induk</th>
                <th className="py-3 px-4">Judul Koleksi</th>
                <th className="py-3 px-4">Lokasi Rak</th>
                <th className="py-3 px-4">Kondisi Fisik</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {filtered.map((item) => (
                <tr key={item.barcode} className="hover:bg-muted/40 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-foreground">
                    {item.barcode}
                  </td>
                  <td className="py-3 px-4 font-semibold text-heading">
                    {item.buku_judul}
                  </td>
                  <td className="py-3 px-4 text-muted-foreground">
                    {item.nomor_panggil}
                  </td>
                  <td className="py-3 px-4">
                    <span className="capitalize text-foreground font-medium">
                      {item.status === "tersedia" ? "Baik" : "Digunakan"}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {item.status === "tersedia" ? (
                      <Badge variant="outline" className="text-emerald-700 border-emerald-500/30 bg-emerald-500/10 text-[11px]">
                        Tersedia
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[11px]">
                        {item.status}
                      </Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
