"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { History, Search } from "lucide-react";

interface TransaksiRow {
  id: string;
  status: string;
  jalur: string;
  nama_peminjam: string;
  nomor_induk: string;
  keterangan_warga: string;
  judul_buku: string;
  kode_barcode: string;
  tanggal_pinjam: string;
  tanggal_jatuh_tempo: string;
  tanggal_kembali: string | null;
  denda_total: number;
}

export default function RiwayatTransaksiPage() {
  const [items, setItems] = React.useState<TransaksiRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/v1/admin/peminjaman", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.pinjaman) setItems(data.pinjaman);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const filtered = items.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.nama_peminjam.toLowerCase().includes(q) ||
      item.nomor_induk.toLowerCase().includes(q) ||
      item.judul_buku.toLowerCase().includes(q) ||
      item.kode_barcode.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <History className="h-7 w-7 text-primary" />
          <span>Riwayat Transaksi</span>
        </h1>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama peminjam, buku, atau barcode..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Peminjam</th>
                <th className="py-3 px-4">Buku &amp; Barcode</th>
                <th className="py-3 px-4">Tgl Pinjam</th>
                <th className="py-3 px-4">Jatuh Tempo</th>
                <th className="py-3 px-4">Denda</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Belum ada riwayat transaksi.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4">
                      <div className="font-bold text-heading">{item.nama_peminjam}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {item.nomor_induk} · {item.keterangan_warga}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-foreground">{item.judul_buku}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">
                        {item.kode_barcode}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">
                      {new Date(item.tanggal_pinjam).toLocaleDateString("id-ID")}
                    </td>
                    <td className="py-3 px-4 font-medium text-foreground">
                      {new Date(item.tanggal_jatuh_tempo).toLocaleDateString("id-ID")}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {item.denda_total > 0 ? (
                        <span className="text-destructive font-bold">
                          Rp {item.denda_total.toLocaleString("id-ID")}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Rp 0</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={
                          item.status === "terlambat"
                            ? "destructive"
                            : item.status === "selesai"
                              ? "secondary"
                              : "outline"
                        }
                        className="capitalize text-[11px]"
                      >
                        {item.status}
                      </Badge>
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
