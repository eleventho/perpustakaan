"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  const [konteksFilter, setKonteksFilter] = React.useState("semua");
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ limit: "25" });
      if (search.trim()) params.set("q", search.trim());
      if (konteksFilter !== "semua") params.set("konteks", konteksFilter);

      fetch(`/api/v1/admin/audit-log?${params.toString()}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled || !data) return;
          setLogs(Array.isArray(data.data) ? data.data : []);
          setNextCursor(data.pagination?.next_cursor ?? null);
          setHasMore(Boolean(data.pagination?.has_more));
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, konteksFilter]);

  const handleLoadMore = async () => {
    if (!hasMore || !nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const params = new URLSearchParams({ limit: "25", cursor: nextCursor });
      if (search.trim()) params.set("q", search.trim());
      if (konteksFilter !== "semua") params.set("konteks", konteksFilter);

      const res = await fetch(`/api/v1/admin/audit-log?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const incoming: AuditRow[] = Array.isArray(data.data) ? data.data : [];
      setLogs((prev) => {
        const seen = new Set(prev.map((l) => l.id));
        return [...prev, ...incoming.filter((l) => !seen.has(l.id))];
      });
      setNextCursor(data.pagination?.next_cursor ?? null);
      setHasMore(Boolean(data.pagination?.has_more));
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <FileText className="h-7 w-7 text-primary" />
          <span>Audit Log</span>
        </h1>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode commit, aksi, atau pesan..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs"
            />
          </div>
          <select
            aria-label="Filter konteks peran"
            value={konteksFilter}
            onChange={(e) => setKonteksFilter(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
          >
            <option value="semua">Semua Konteks</option>
            <option value="warga">Warga</option>
            <option value="admin">Admin</option>
            <option value="admin_master">Super Admin</option>
            <option value="sistem_cron">Sistem Cron</option>
          </select>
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
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-muted-foreground">
                    Belum ada catatan audit.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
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

        {hasMore && (
          <div className="flex justify-center pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLoadMore}
              disabled={isLoadingMore}
              className="min-h-[44px]"
            >
              {isLoadingMore ? "Memuat..." : "Muat Lebih Banyak"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
