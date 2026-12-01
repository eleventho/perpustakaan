"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { MOCK_CIRCULATION_ITEMS } from "@/mocks";
import { History, Search, ArrowRight, Download } from "lucide-react";

export default function RiwayatTransaksiPage() {
  const [search, setSearch] = React.useState("");

  const filtered = MOCK_CIRCULATION_ITEMS.filter((item) => {
    return (
      item.nomor_transaksi.toLowerCase().includes(search.toLowerCase()) ||
      item.nama_peminjam.toLowerCase().includes(search.toLowerCase()) ||
      item.identitas_peminjam.toLowerCase().includes(search.toLowerCase()) ||
      item.judul_buku.toLowerCase().includes(search.toLowerCase())
    );
  });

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
        <span className="text-foreground font-medium">Riwayat Transaksi</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <History className="h-7 w-7 text-primary" />
            <span>Riwayat Seluruh Transaksi Sirkulasi</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Arsip lengkap histori peminjaman, perpanjangan, pengembalian, dan penyelesaian denda.
          </p>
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
            placeholder="Cari transaksi berdasarkan kode, nama peminjam, atau judul buku..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">No. Transaksi</th>
                <th className="py-3 px-4">Peminjam</th>
                <th className="py-3 px-4">Koleksi Buku</th>
                <th className="py-3 px-4">Tgl Pinjam</th>
                <th className="py-3 px-4">Tgl Kembali / Tempo</th>
                <th className="py-3 px-4">Denda</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {filtered.map((item) => (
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
                  <td className="py-3 px-4 font-medium text-foreground">
                    {item.tanggal_jatuh_tempo}
                  </td>
                  <td className="py-3 px-4 font-mono">
                    {item.denda > 0 ? (
                      <span className="text-destructive font-bold">
                        Rp {item.denda.toLocaleString("id-ID")}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Rp 0</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {item.status === "aktif" && (
                      <Badge variant="outline" className="text-emerald-700 border-emerald-500/30 bg-emerald-500/10 text-[11px]">
                        Aktif
                      </Badge>
                    )}
                    {item.status === "terlambat" && (
                      <Badge variant="destructive" className="text-[11px]">
                        Terlambat
                      </Badge>
                    )}
                    {item.status !== "aktif" && item.status !== "terlambat" && item.status !== "menunggu_booking" && (
                      <Badge variant="secondary" className="text-[11px]">
                        Selesai
                      </Badge>
                    )}
                    {item.status === "menunggu_booking" && (
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-[11px]">
                        Reservasi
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
