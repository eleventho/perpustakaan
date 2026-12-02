"use client";

import * as React from "react";
import { UserAvatar } from "@/components/media/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Trophy, Search } from "lucide-react";

interface PeminjamanRow {
  nama_peminjam: string;
  nomor_induk: string;
  kelas_atau_jabatan: string;
  judul_buku: string;
  status: string;
}

export default function LiterasiAdminPage() {
  const [pinjaman, setPinjaman] = React.useState<PeminjamanRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/v1/admin/peminjaman", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.pinjaman) setPinjaman(data.pinjaman);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const leaderboard = React.useMemo(() => {
    const map = new Map<
      string,
      { nama: string; nomor_induk: string; kelas: string; total: number; selesai: number }
    >();
    for (const p of pinjaman) {
      const existing = map.get(p.nomor_induk);
      if (existing) {
        existing.total += 1;
        if (p.status === "selesai") existing.selesai += 1;
      } else {
        map.set(p.nomor_induk, {
          nama: p.nama_peminjam,
          nomor_induk: p.nomor_induk,
          kelas: p.kelas_atau_jabatan,
          total: 1,
          selesai: p.status === "selesai" ? 1 : 0,
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .filter((r) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return r.nama.toLowerCase().includes(q) || r.nomor_induk.toLowerCase().includes(q);
      });
  }, [pinjaman, search]);

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <Trophy className="h-7 w-7 text-primary" />
          <span>Rekap Literasi Warga</span>
        </h1>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau Nomor Induk..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Warga</th>
                <th className="py-3 px-4">Nomor Induk</th>
                <th className="py-3 px-4">Kelas / Jabatan</th>
                <th className="py-3 px-4">Total Peminjaman</th>
                <th className="py-3 px-4">Selesai Dibaca</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted-foreground">
                    Belum ada aktivitas peminjaman tercatat.
                  </td>
                </tr>
              ) : (
                leaderboard.map((r) => (
                  <tr key={r.nomor_induk} className="hover:bg-muted/40">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar nama={r.nama} size={32} />
                        <span className="font-bold text-heading">{r.nama}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">{r.nomor_induk}</td>
                    <td className="py-3 px-4 text-muted-foreground">{r.kelas}</td>
                    <td className="py-3 px-4 font-semibold">{r.total} buku</td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="text-[11px]">
                        {r.selesai} selesai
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
