"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { MOCK_AUDIT_LOGS } from "@/mocks";
import { FileText, Search, ShieldCheck } from "lucide-react";

export default function AuditLogPage() {
  const [search, setSearch] = React.useState("");
  const [filterType, setFilterType] = React.useState<string>("semua");

  const filtered = MOCK_AUDIT_LOGS.filter((log) => {
    if (filterType !== "semua" && log.tipe !== filterType) return false;
    return (
      log.aktor.toLowerCase().includes(search.toLowerCase()) ||
      log.aksi.toLowerCase().includes(search.toLowerCase()) ||
      log.target.toLowerCase().includes(search.toLowerCase())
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
        <span className="text-muted-foreground">Sistem</span>
        <span>/</span>
        <span className="text-foreground font-medium">Audit Log</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <FileText className="h-7 w-7 text-primary" />
            <span>Audit Log Sistem Perpustakaan</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Rekam jejak tidak dapat diubah (immutable trail) dari seluruh tindakan operasional, sirkulasi, eksemplar, dan hak akses.
          </p>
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
              placeholder="Cari aktor, aksi, atau target perubahan..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-audit-type" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              Tipe:
            </label>
            <select
              id="filter-audit-type"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
            >
              <option value="semua">Semua Tipe</option>
              <option value="sirkulasi">Sirkulasi</option>
              <option value="eksemplar">Eksemplar</option>
              <option value="sistem">Sistem &amp; Hak Akses</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Aktor Pengelola</th>
                <th className="py-3 px-4">Tindakan / Aksi</th>
                <th className="py-3 px-4">Target / Entitas</th>
                <th className="py-3 px-4">Kategori</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                  <td className="py-3 px-4 font-mono text-muted-foreground whitespace-nowrap">
                    {item.waktu}
                  </td>
                  <td className="py-3 px-4 font-bold text-heading">
                    {item.aktor}
                  </td>
                  <td className="py-3 px-4 font-medium text-foreground">
                    {item.aksi}
                  </td>
                  <td className="py-3 px-4 text-muted-foreground">
                    {item.target}
                  </td>
                  <td className="py-3 px-4">
                    <Badge variant="outline" className="capitalize text-[11px]">
                      {item.tipe}
                    </Badge>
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
