"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Boxes, Search } from "lucide-react";

interface EksemplarRow {
  id: string;
  kode_barcode: string;
  lokasi_rak: string;
  status: string;
  judul_buku: string;
  nomor_panggil: string;
}

export default function EksemplarPage() {
  const [items, setItems] = React.useState<EksemplarRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/v1/admin/eksemplar", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.data) setItems(data.data);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const filtered = items.filter((c) => {
    if (statusFilter !== "semua" && c.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.kode_barcode.toLowerCase().includes(q) ||
      c.judul_buku.toLowerCase().includes(q) ||
      c.lokasi_rak.toLowerCase().includes(q)
    );
  });

  const totalAvailable = items.filter((c) => c.status === "tersedia").length;
  const totalLoaned = items.filter((c) => c.status === "dipinjam").length;

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <Boxes className="h-7 w-7 text-primary" />
          <span>Eksemplar Fisik</span>
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Eksemplar
          </span>
          <div className="text-2xl font-extrabold text-heading">{items.length}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tersedia
          </span>
          <div className="text-2xl font-extrabold text-emerald-600">{totalAvailable}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Sedang Dipinjam
          </span>
          <div className="text-2xl font-extrabold text-primary">{totalLoaned}</div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari barcode, judul buku, atau rak..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
          >
            <option value="semua">Semua Status</option>
            <option value="tersedia">Tersedia</option>
            <option value="direservasi">Direservasi</option>
            <option value="dipinjam">Dipinjam</option>
            <option value="rusak">Rusak</option>
            <option value="hilang">Hilang</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Barcode</th>
                <th className="py-3 px-4">Judul Buku</th>
                <th className="py-3 px-4">Lokasi Rak</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4 font-mono font-bold text-foreground">
                      {item.kode_barcode}
                    </td>
                    <td className="py-3 px-4 font-semibold text-heading">{item.judul_buku}</td>
                    <td className="py-3 px-4 text-muted-foreground">{item.lokasi_rak}</td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="capitalize text-[11px]">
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
