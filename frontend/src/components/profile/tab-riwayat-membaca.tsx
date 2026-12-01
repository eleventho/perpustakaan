"use client";

import * as React from "react";
import Link from "next/link";
import { BookCover } from "@/components/media/book-cover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BookOpen, Sparkles, CheckCircle2, Calendar } from "lucide-react";

type HistoryCategory = "ebook" | "pekan-literasi";

export interface EbookHistoryItem {
  id: string;
  bukuId: string;
  judul: string;
  penulis: string;
  kategori: string;
  coverUrl: string;
  terakhirDibaca: string;
}

export interface PekanLiterasiHistoryItem {
  id: string;
  bukuId: string;
  judul: string;
  penulis: string;
  kategori: string;
  coverUrl: string;
  tanggalTercatat: string;
  status: "Read";
}

interface TabRiwayatMembacaProps {
  ebookHistory?: EbookHistoryItem[];
  pekanLiterasiHistory?: PekanLiterasiHistoryItem[];
}

export function TabRiwayatMembaca({
  ebookHistory = [],
  pekanLiterasiHistory = [],
}: TabRiwayatMembacaProps) {
  const [activeCategory, setActiveCategory] = React.useState<HistoryCategory>("ebook");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-heading">
          Riwayat Membaca
        </h2>
      </div>

      {/* Kategori Utama Riwayat Membaca */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory("ebook")}
          className={cn(
            "px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer",
            activeCategory === "ebook"
              ? "bg-primary text-primary-foreground shadow-2xs"
              : "bg-card text-secondary-text hover:text-heading border border-border"
          )}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Riwayat E-Book ({ebookHistory.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveCategory("pekan-literasi")}
          className={cn(
            "px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer",
            activeCategory === "pekan-literasi"
              ? "bg-primary text-primary-foreground shadow-2xs"
              : "bg-card text-secondary-text hover:text-heading border border-border"
          )}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Riwayat Pekan Literasi ({pekanLiterasiHistory.length})</span>
        </button>
      </div>

      {/* Konten Kategori: Riwayat E-Book */}
      {activeCategory === "ebook" && (
        <div className="bg-card rounded-xl border border-border p-5 sm:p-6 shadow-xs">
          {ebookHistory.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <BookOpen className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-heading">
                  Belum Ada Riwayat E-Book
                </p>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Daftar buku digital yang Anda baca melalui fitur E-Book akan tercatat secara otomatis di sini.
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-2">
                <Link href="/pencarian">Jelajahi Koleksi Buku</Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {ebookHistory.map((item) => (
                <div
                  key={item.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-14 sm:w-16 shrink-0 shadow-2xs rounded overflow-hidden">
                      <BookCover
                        src={item.coverUrl}
                        judul={item.judul}
                        kategoriSlug={item.kategori
                          .toLowerCase()
                          .replace(/ & /g, "-")
                          .replace(/\s+/g, "-")}
                        className="rounded-xs"
                      />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                        {item.kategori}
                      </span>
                      <h3 className="text-sm font-bold text-heading leading-snug line-clamp-1">
                        {item.judul}
                      </h3>
                      <p className="text-xs text-muted-foreground">{item.penulis}</p>
                      <div className="flex items-center gap-1 text-xs text-secondary-text pt-0.5">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        <span>Terakhir dibaca: {item.terakhirDibaca}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Konten Kategori: Riwayat Pekan Literasi */}
      {activeCategory === "pekan-literasi" && (
        <div className="bg-card rounded-xl border border-border p-5 sm:p-6 shadow-xs">
          {pekanLiterasiHistory.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-heading">
                  Belum Ada Riwayat Pekan Literasi
                </p>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Buku yang tercatat telah dibaca dalam program Pekan Literasi akan muncul di sini dengan status Read.
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-2">
                <Link href="/pencarian">Jelajahi Koleksi Buku</Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {pekanLiterasiHistory.map((item) => (
                <div
                  key={item.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-14 sm:w-16 shrink-0 shadow-2xs rounded overflow-hidden">
                      <BookCover
                        src={item.coverUrl}
                        judul={item.judul}
                        kategoriSlug={item.kategori
                          .toLowerCase()
                          .replace(/ & /g, "-")
                          .replace(/\s+/g, "-")}
                        className="rounded-xs"
                      />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                        {item.kategori}
                      </span>
                      <h3 className="text-sm font-bold text-heading leading-snug line-clamp-1">
                        {item.judul}
                      </h3>
                      <p className="text-xs text-muted-foreground">{item.penulis}</p>
                      <div className="flex items-center gap-1 text-xs text-secondary-text pt-0.5">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        <span>Tercatat: {item.tanggalTercatat}</span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{item.status}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
