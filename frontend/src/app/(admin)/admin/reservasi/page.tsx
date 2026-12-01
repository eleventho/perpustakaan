"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MOCK_CIRCULATION_ITEMS } from "@/mocks";
import { Clock, Search, ArrowRight, CheckCircle2, QrCode } from "lucide-react";

export default function AntreanReservasiPage() {
  const [search, setSearch] = React.useState("");

  const pendingReservations = MOCK_CIRCULATION_ITEMS.filter(
    (item) => item.status === "menunggu_booking"
  );

  const filtered = pendingReservations.filter((item) => {
    return (
      item.nama_peminjam.toLowerCase().includes(search.toLowerCase()) ||
      item.identitas_peminjam.toLowerCase().includes(search.toLowerCase()) ||
      item.judul_buku.toLowerCase().includes(search.toLowerCase()) ||
      (item.kode_booking && item.kode_booking.toLowerCase().includes(search.toLowerCase()))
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
        <span className="text-foreground font-medium">Antrean &amp; Reservasi</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <Clock className="h-7 w-7 text-primary" />
            <span>Antrean &amp; Reservasi Buku</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Kelola pengajuan reservasi buku online warga yang telah disisihkan di rak sirkulasi dan siap diambil.
          </p>
        </div>

        <Button asChild className="gap-2 text-xs font-semibold">
          <Link href="/admin/sirkulasi?tab=peminjaman">
            <span>Buka Meja Sirkulasi</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      {/* Info Card */}
      <div className="rounded-xl border border-primary/20 bg-primary-soft/40 p-4 flex items-start gap-3">
        <Clock className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <div className="space-y-0.5 text-xs text-muted-foreground leading-relaxed">
          <p className="font-semibold text-heading">Ketentuan Penyisihan Buku Reservasi</p>
          <p>
            Buku yang diajukan peminjamannya secara online oleh warga disisihkan selama maksimal 24 jam di rak sirkulasi.
            Jika tidak diambil melewati batas tenggat, sistem otomatis membatalkan reservasi dan mengembalikan eksemplar ke status tersedia.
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
            placeholder="Cari kode booking, nama peminjam, atau judul buku..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Kode Booking</th>
                <th className="py-3 px-4">Nama Pemohon</th>
                <th className="py-3 px-4">Judul Buku Disisihkan</th>
                <th className="py-3 px-4">Batas Pengambilan</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Tidak ada antrean atau reservasi aktif saat ini.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-primary">
                      {item.kode_booking || "BKG-202611-0042"}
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
                        Barcode: {item.nomor_induk_eksemplar}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">
                      <div className="font-semibold text-amber-700">16 jam tersisa</div>
                      <div className="text-[10px] text-muted-foreground">21 Nov 2026, 14:30 WIB</div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-[11px]">
                        Siap Diambil
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button asChild size="sm" className="h-7 text-[11px] font-semibold gap-1.5">
                        <Link href="/admin/sirkulasi?tab=peminjaman">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Serahkan Buku</span>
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
