"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { BookCard } from "@/components/book/book-card";
import { Button } from "@/components/ui/button";
import type { BookItem } from "@/types/library";

interface LainnyaGridProps {
  initialBooks: BookItem[];
  initialCursor: string | null;
  initialHasMore: boolean;
  excludeIds: string[];
  isAuthenticated?: boolean;
}

export function LainnyaGrid({
  initialBooks,
  initialCursor,
  initialHasMore,
  excludeIds,
  isAuthenticated = false,
}: LainnyaGridProps) {
  const [books, setBooks] = React.useState<BookItem[]>(initialBooks);
  const [nextCursor, setNextCursor] = React.useState<string | null>(initialCursor);
  const [hasMore, setHasMore] = React.useState<boolean>(initialHasMore);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const inFlightRef = React.useRef(false);

  const handleLoadMore = async () => {
    if (!hasMore || !nextCursor || inFlightRef.current) return;
    inFlightRef.current = true;
    setIsLoadingMore(true);
    setErrorMessage(null);

    try {
      const params = new URLSearchParams({
        cursor: nextCursor,
        limit: "96",
      });
      if (excludeIds.length > 0) {
        params.set("exclude", excludeIds.join(","));
      }

      const res = await fetch(`/api/v1/katalog?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setErrorMessage("Gagal memuat buku berikutnya. Silakan coba lagi.");
        return;
      }

      const json = await res.json();
      const incoming: BookItem[] = Array.isArray(json?.data) ? json.data : [];

      setBooks((prev) => {
        const seen = new Set(prev.map((b) => b.id));
        const unique = incoming.filter((b) => !seen.has(b.id));
        return [...prev, ...unique];
      });
      setNextCursor(json?.pagination?.next_cursor ?? null);
      setHasMore(Boolean(json?.pagination?.has_more));
    } catch {
      setErrorMessage("Koneksi terputus saat memuat buku berikutnya.");
    } finally {
      inFlightRef.current = false;
      setIsLoadingMore(false);
    }
  };

  if (books.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="lainnya-heading" className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <h2 id="lainnya-heading" className="text-lg sm:text-xl font-bold tracking-tight text-heading">
          Lainnya
        </h2>
      </div>

      {/* Kelipatan 6 kolom pada layar lebar agar baris penuh rata ala e-commerce */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
        {books.map((book) => (
          <BookCard key={book.id} book={book} layout="vertical" />
        ))}
      </div>

      {isLoadingMore && (
        <div
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4"
          aria-busy="true"
          aria-label="Memuat buku berikutnya"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-[2/3] rounded-xl bg-muted animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-muted animate-pulse" />
              <div className="h-3 w-3/5 rounded bg-muted/70 animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {errorMessage && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMessage}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={handleLoadMore}>
            Coba Lagi
          </Button>
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center pt-2">
          {isAuthenticated ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleLoadMore}
              disabled={isLoadingMore}
              className="min-h-[44px] min-w-[220px] font-semibold"
            >
              {isLoadingMore ? "Memuat..." : "Muat Lebih Banyak"}
            </Button>
          ) : (
            <Button
              asChild
              variant="outline"
              className="min-h-[44px] min-w-[220px] font-semibold"
            >
              <Link href="/masuk?next=/">Login untuk Lihat Lainnya</Link>
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
