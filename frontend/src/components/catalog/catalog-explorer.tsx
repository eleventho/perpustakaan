"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookCard } from "@/components/book/book-card";
import { Button } from "@/components/ui/button";
import type { BookItem, CategoryItem } from "@/types/library";
import { cn } from "@/lib/utils";
import {
  ChevronRight,
  RotateCcw,
  X,
  Search,
  AlertCircle,
} from "lucide-react";

interface CatalogExplorerProps {
  initialBooks: BookItem[];
  categories: CategoryItem[];
  initialTotal: number;
  initialCursor: string | null;
  initialHasMore: boolean;
  initialQuery: string;
  initialCategory: string;
  initialAuthor: string;
  initialAvailableOnly: boolean;
  initialSort: "relevan" | "terbaru" | "az" | "za";
}

export function CatalogExplorer({
  initialBooks,
  categories,
  initialTotal,
  initialCursor,
  initialHasMore,
  initialQuery,
  initialCategory,
  initialAuthor,
  initialAvailableOnly,
  initialSort,
}: CatalogExplorerProps) {
  const router = useRouter();
  const [books, setBooks] = React.useState<BookItem[]>(initialBooks);
  const [total, setTotal] = React.useState(initialTotal);
  const [nextCursor, setNextCursor] = React.useState<string | null>(initialCursor);
  const [hasMore, setHasMore] = React.useState(initialHasMore);

  const [selectedCategory, setSelectedCategory] = React.useState(initialCategory);
  const [selectedAuthor, setSelectedAuthor] = React.useState(initialAuthor);
  const [onlyAvailable, setOnlyAvailable] = React.useState(initialAvailableOnly);
  const [sortBy, setSortBy] = React.useState<"relevan" | "terbaru" | "az" | "za">(initialSort);

  const [isLoadingFilter, setIsLoadingFilter] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const loadMoreRef = React.useRef<HTMLDivElement | null>(null);
  const inFlightRef = React.useRef(false);

  // Sinkronkan state ketika props dari Server Component berubah (mis. navigasi back/forward atau search navbar)
  const [prevInitialKey, setPrevInitialKey] = React.useState(
    `${initialQuery}|${initialCategory}|${initialAuthor}|${initialAvailableOnly}|${initialSort}|${initialTotal}`
  );
  const currentInitialKey = `${initialQuery}|${initialCategory}|${initialAuthor}|${initialAvailableOnly}|${initialSort}|${initialTotal}`;
  if (currentInitialKey !== prevInitialKey) {
    setPrevInitialKey(currentInitialKey);
    setBooks(initialBooks);
    setTotal(initialTotal);
    setNextCursor(initialCursor);
    setHasMore(initialHasMore);
    setSelectedCategory(initialCategory);
    setSelectedAuthor(initialAuthor);
    setOnlyAvailable(initialAvailableOnly);
    setSortBy(initialSort);
    setIsLoadingFilter(false);
    setErrorMessage(null);
  }

  const pushFilterUrl = React.useCallback(
    (next: {
      kategori?: string;
      penulis?: string;
      tersedia?: boolean;
      sort?: string;
    }) => {
      const params = new URLSearchParams();
      if (initialQuery) params.set("q", initialQuery);
      const cat = next.kategori ?? selectedCategory;
      const auth = next.penulis ?? selectedAuthor;
      const avail = next.tersedia ?? onlyAvailable;
      const srt = next.sort ?? sortBy;

      if (cat && cat !== "Semua") params.set("kategori", cat);
      if (auth) params.set("penulis", auth);
      if (avail) params.set("tersedia", "true");
      if (srt && srt !== "relevan") params.set("sort", srt);

      const qs = params.toString();
      setIsLoadingFilter(true);
      router.push(qs ? `/katalog?${qs}` : "/katalog", { scroll: false });
    },
    [initialQuery, selectedCategory, selectedAuthor, onlyAvailable, sortBy, router]
  );

  const handleLoadMore = React.useCallback(async () => {
    if (!hasMore || !nextCursor || inFlightRef.current) return;
    inFlightRef.current = true;
    setIsLoadingMore(true);
    setErrorMessage(null);

    try {
      const params = new URLSearchParams();
      if (initialQuery) params.set("q", initialQuery);
      if (selectedCategory && selectedCategory !== "Semua") {
        params.set("kategori", selectedCategory);
      }
      if (selectedAuthor) params.set("penulis", selectedAuthor);
      if (onlyAvailable) params.set("tersedia", "true");
      if (sortBy !== "relevan") params.set("sort", sortBy);
      params.set("cursor", nextCursor);
      params.set("limit", "12");

      const res = await fetch(`/api/v1/katalog?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setErrorMessage("Gagal memuat batch buku berikutnya. Silakan coba lagi.");
        return;
      }

      const json = await res.json();
      const incoming: BookItem[] = Array.isArray(json?.data) ? json.data : [];
      setBooks((prev) => {
        const existingIds = new Set(prev.map((b) => b.id));
        const deduped = incoming.filter((b) => !existingIds.has(b.id));
        return [...prev, ...deduped];
      });
      setNextCursor(json?.pagination?.next_cursor ?? null);
      setHasMore(Boolean(json?.pagination?.has_more));
    } catch {
      setErrorMessage("Koneksi terputus saat memuat buku berikutnya.");
    } finally {
      inFlightRef.current = false;
      setIsLoadingMore(false);
    }
  }, [hasMore, nextCursor, initialQuery, selectedCategory, selectedAuthor, onlyAvailable, sortBy]);

  React.useEffect(() => {
    if (!hasMore || !loadMoreRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          handleLoadMore();
        }
      },
      { rootMargin: "220px" }
    );
    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [hasMore, handleLoadMore]);

  const hasActiveFilters =
    (selectedCategory !== "Semua" && selectedCategory !== "Semua Kategori") ||
    onlyAvailable ||
    Boolean(selectedAuthor) ||
    Boolean(initialQuery);

  const handleResetFilters = () => {
    setSelectedCategory("Semua");
    setSelectedAuthor("");
    setOnlyAvailable(false);
    setSortBy("relevan");
    router.push("/katalog");
  };

  return (
    <div className="mx-auto w-[min(calc(100%-32px),1600px)] sm:w-[min(calc(100%-48px),1600px)] space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-primary transition-colors font-medium">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-foreground">Katalog Buku</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
        {/* Sidebar Filter */}
        <aside className="rounded-xl border border-border bg-card p-4 space-y-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-bold text-heading">Filter Katalog</h2>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-heading">Kategori</div>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("Semua");
                  pushFilterUrl({ kategori: "Semua" });
                }}
                className={cn(
                  "flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                  selectedCategory === "Semua"
                    ? "bg-primary-soft font-semibold text-primary"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <span>Semua Kategori</span>
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    pushFilterUrl({ kategori: cat.slug });
                  }}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                    selectedCategory === cat.slug || selectedCategory === cat.nama
                      ? "bg-primary-soft font-semibold text-primary"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  <span className="truncate">{cat.nama}</span>
                  <span className="text-[11px] opacity-70">{cat.jumlah_judul}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-border pt-4 space-y-2">
            <label className="flex items-center gap-2.5 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => {
                  const val = e.target.checked;
                  setOnlyAvailable(val);
                  pushFilterUrl({ tersedia: val });
                }}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>Hanya yang tersedia</span>
            </label>
          </div>
        </aside>

        {/* Area Hasil Katalog */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm text-muted-foreground">
                Menampilkan <strong className="text-heading">{books.length}</strong> dari{" "}
                <strong className="text-heading">{total}</strong> judul buku
                {initialQuery && (
                  <>
                    {" "}untuk <strong className="text-primary">&quot;{initialQuery}&quot;</strong>
                  </>
                )}
              </p>
              {selectedAuthor && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-medium text-primary">
                  <span>Penulis: {selectedAuthor}</span>
                  <button
                    type="button"
                    aria-label="Hapus filter penulis"
                    onClick={() => {
                      setSelectedAuthor("");
                      pushFilterUrl({ penulis: "" });
                    }}
                    className="hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="katalog-sort" className="text-xs text-muted-foreground">
                Urutkan:
              </label>
              <select
                id="katalog-sort"
                value={sortBy}
                onChange={(e) => {
                  const nextSort = e.target.value as "relevan" | "terbaru" | "az" | "za";
                  setSortBy(nextSort);
                  pushFilterUrl({ sort: nextSort });
                }}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
              >
                <option value="relevan">Terbaru</option>
                <option value="az">Judul A - Z</option>
                <option value="za">Judul Z - A</option>
              </select>
            </div>
          </div>

          {isLoadingFilter ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-7 gap-3 sm:gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="aspect-[2/3] rounded-xl bg-muted animate-pulse" />
                  <div className="h-4 w-4/5 rounded bg-muted animate-pulse" />
                  <div className="h-3 w-3/5 rounded bg-muted/70 animate-pulse" />
                </div>
              ))}
            </div>
          ) : books.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Search className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-heading">Buku tidak ditemukan</h3>
                <p className="text-xs text-muted-foreground">
                  Tidak ada koleksi yang cocok dengan pencarian atau filter Anda.
                </p>
              </div>
              {hasActiveFilters && (
                <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                  Reset Filter Pencarian
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-7 gap-3 sm:gap-4">
                {books.map((book) => (
                  <BookCard key={book.id} book={book} layout="vertical" />
                ))}
              </div>

              {errorMessage && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive">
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
                <div
                  ref={loadMoreRef}
                  className="flex flex-col items-center justify-center gap-3 border-t border-border pt-5 text-xs text-muted-foreground"
                >
                  {isLoadingMore && (
                    <div className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-7 gap-3">
                      {Array.from({ length: 7 }).map((_, i) => (
                        <div key={i} className="aspect-[2/3] rounded-xl bg-muted animate-pulse" />
                      ))}
                    </div>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isLoadingMore}
                    onClick={handleLoadMore}
                    className="min-h-[44px]"
                  >
                    {isLoadingMore ? "Memuat batch berikutnya..." : "Muat Lebih Banyak"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
