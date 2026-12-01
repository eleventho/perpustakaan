"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MOCK_BOOK_COPIES } from "@/mocks";
import { ClipboardCheck, QrCode, CheckCircle2, AlertCircle } from "lucide-react";

export default function StockOpnamePage() {
  const [checkedList, setCheckedList] = React.useState<Record<string, boolean>>({
    "BK-0001": true,
    "BK-0002": true,
    "BK-0003": true,
  });

  const totalCopies = MOCK_BOOK_COPIES.length;
  const verifiedCount = Object.values(checkedList).filter(Boolean).length;
  const progressPercent = Math.round((verifiedCount / totalCopies) * 100);

  const toggleCheck = (barcode: string) => {
    setCheckedList((prev) => ({ ...prev, [barcode]: !prev[barcode] }));
  };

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
        <span className="text-foreground font-medium">Stock Opname</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <ClipboardCheck className="h-7 w-7 text-primary" />
            <span>Stock Opname &amp; Audit Inventaris</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Verifikasi fisik berkala untuk mencocokkan keberadaan eksemplar di rak dengan catatan basis data.
          </p>
        </div>
      </div>

      {/* Progress Box */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-heading">Progres Stock Opname Periode Berjalan</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {verifiedCount} dari {totalCopies} eksemplar telah diverifikasi ({progressPercent}%)
            </p>
          </div>
          <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
            Audit Aktif
          </Badge>
        </div>

        <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Tabel Checklist */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4 w-12 text-center">Status</th>
                <th className="py-3 px-4">Barcode</th>
                <th className="py-3 px-4">Judul Koleksi</th>
                <th className="py-3 px-4">Lokasi Rak</th>
                <th className="py-3 px-4">Status Sistem</th>
                <th className="py-3 px-4 text-right">Aksi Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {MOCK_BOOK_COPIES.map((item) => {
                const isChecked = !!checkedList[item.barcode];
                return (
                  <tr key={item.barcode} className="hover:bg-muted/40 transition-colors">
                    <td className="py-3 px-4 text-center">
                      {isChecked ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 inline" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-muted-foreground inline" />
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-foreground">
                      {item.barcode}
                    </td>
                    <td className="py-3 px-4 font-semibold text-heading">
                      {item.buku_judul}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">
                      {item.nomor_panggil}
                    </td>
                    <td className="py-3 px-4 capitalize text-muted-foreground">
                      {item.status}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        type="button"
                        variant={isChecked ? "outline" : "default"}
                        size="sm"
                        onClick={() => toggleCheck(item.barcode)}
                        className="h-7 text-[11px] font-semibold"
                      >
                        {isChecked ? "Batal Verifikasi" : "Tandai Ditemukan"}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
