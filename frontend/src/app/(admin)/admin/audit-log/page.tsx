"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { FileText, Search } from "lucide-react";

interface AuditRow {
  id: string;
  kode_commit: string;
  aksi: string;
  pesan_commit: string;
  konteks_peran: string;
  tabel: string;
  pelaku_nama: string;
  pelaku_nomor_induk: string;
  created_at: string;
}

export default function AuditLogPage() {
  const [logs, setLogs] = React.useState<AuditRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/v1/admin/audit-log", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.data) setLogs(data.data);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const filtered = logs.filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      l.kode_commit.toLowerCase().includes(q) ||
      l.pesan_commit.toLowerCase().includes(q) ||
      l.pelaku_nama.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <FileText className="h-7 w-7 text-primary" />
          <span>Audit Log</span>
        </h1>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode commit, pesan, atau pelaku..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Commit</th>
                <th className="py-3 px-4">Aksi &amp; Pesan</th>
                <th className="py-3 px-4">Pelaku</th>
                <th className="py-3 px-4">Waktu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-muted-foreground">
                    Belum ada catatan audit.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4 font-mono font-bold text-primary">
                      {l.kode_commit}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-heading">{l.pesan_commit}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {l.tabel} · {l.aksi}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{l.pelaku_nama}</div>
                      <Badge variant="outline" className="text-[10px]">
                        {l.konteks_peran}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">
                      {new Date(l.created_at).toLocaleString("id-ID")}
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
