"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookCard } from "@/components/book/book-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BookItem, CategoryItem } from "@/types/library";
import { cn } from "@/lib/utils";
import {
  buildCatalogSearchParams,
  parseCatalogPageResponse,
  type CatalogSort,
} from "@/lib/catalog-pagination";
import { DDC_CLASSES, isValidDdcCode } from "@/lib/ddc";
import {
  ChevronRight,
  RotateCcw,
  X,
  Search,
  AlertCircle,
  SlidersHorizontal,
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
  initialDdcClass: string;
  initialDdcCode: string;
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
  initialDdcClass,
  initialDdcCode,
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
  const [selectedDdcClass, setSelectedDdcClass] = React.useState(initialDdcClass);
  const [selectedDdcCode, setSelectedDdcCode] = React.useState(initialDdcCode);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = React.useState(false);
  const [draftCategory, setDraftCategory] = React.useState(initialCategory);
  const [draftAuthor, setDraftAuthor] = React.useState(initialAuthor);
  const [draftAvailable, setDraftAvailable] = React.useState(initialAvailableOnly);
  const [draftSort, setDraftSort] = React.useState(initialSort);
  const [draftDdcClass, setDraftDdcClass] = React.useState(initialDdcClass);
  const [draftDdcCode, setDraftDdcCode] = React.useState(initialDdcCode);
  const [ddcFilterError, setDdcFilterError] = React.useState<string | null>(null);

  const [isLoadingFilter, setIsLoadingFilter] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const loadMoreRef = React.useRef<HTMLDivElement | null>(null);
  const inFlightRef = React.useRef<string | null>(null);
  const paginationGenerationRef = React.useRef(0);
  const requestAbortRef = React.useRef<AbortController | null>(null);
  const filterDisclosureRef = React.useRef<HTMLDetailsElement | null>(null);

  React.useEffect(
    () => () => {
      requestAbortRef.current?.abort();
    },
    []
  );

  const pushFilterUrl = React.useCallback(
    (next: {
      kategori?: string;
      penulis?: string;
      tersedia?: boolean;
      sort?: CatalogSort;
      kelasDdc?: string;
      kodeDdc?: string;
    }) => {
      const cat = next.kategori ?? selectedCategory;
      const auth = next.penulis ?? selectedAuthor;
      const avail = next.tersedia ?? onlyAvailable;
      const srt = next.sort ?? sortBy;
      const ddcClass = next.kelasDdc ?? selectedDdcClass;
      const ddcCode = next.kodeDdc ?? selectedDdcCode;
      const params = buildCatalogSearchParams({
        q: initialQuery,
        kategori: cat,
        penulis: auth,
        tersedia: avail,
        sort: srt,
        kelasDdc: ddcClass,
        kodeDdc: ddcCode,
      });

      const qs = params.toString();
      paginationGenerationRef.current += 1;
      requestAbortRef.current?.abort();
      requestAbortRef.current = null;
      inFlightRef.current = null;
      setIsLoadingMore(false);
      setIsLoadingFilter(true);
      router.push(qs ? `/pencarian?${qs}` : "/pencarian", { scroll: false });
    },
    [
      initialQuery,
      selectedCategory,
      selectedAuthor,
      onlyAvailable,
      sortBy,
      selectedDdcClass,
      selectedDdcCode,
      router,
    ]
  );

  const handleLoadMore = React.useCallback(async () => {
    if (!hasMore || !nextCursor) return;
    const filters = {
      q: initialQuery,
      kategori: selectedCategory,
      penulis: selectedAuthor,
      tersedia: onlyAvailable,
      sort: sortBy,
      kelasDdc: selectedDdcClass,
      kodeDdc: selectedDdcCode,
    } satisfies Parameters<typeof buildCatalogSearchParams>[0];
    const queryKey = buildCatalogSearchParams(filters).toString();
    if (inFlightRef.current === queryKey) return;

    const requestGeneration = paginationGenerationRef.current;
    const controller = new AbortController();
    requestAbortRef.current = controller;
    inFlightRef.current = queryKey;
    setIsLoadingMore(true);
    setErrorMessage(null);

    try {
      const params = buildCatalogSearchParams({
        ...filters,
        cursor: nextCursor,
        limit: 12,
      });

      const res = await fetch(`/api/v1/katalog?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (controller.signal.aborted || requestGeneration !== paginationGenerationRef.current) return;
      if (!res.ok) {
        console.error("Katalog pagination merespons dengan status gagal:", res.status);
        setErrorMessage("Gagal memuat batch buku berikutnya. Silakan coba lagi.");
        return;
      }

      const page = parseCatalogPageResponse(await res.json());
      if (controller.signal.aborted || requestGeneration !== paginationGenerationRef.current) return;
      setBooks((prev) => {
        const existingIds = new Set(prev.map((b) => b.id));
        const deduped = page.data.filter((b) => !existingIds.has(b.id));
        return [...prev, ...deduped];
      });
      setTotal(page.pagination.total);
      setNextCursor(page.pagination.next_cursor);
      setHasMore(page.pagination.has_more);
    } catch (error) {
      if (controller.signal.aborted || requestGeneration !== paginationGenerationRef.current) return;
      console.error("Gagal memuat halaman katalog berikutnya:", error);
      setErrorMessage("Koneksi terputus saat memuat buku berikutnya.");
    } finally {
      if (inFlightRef.current === queryKey) {
        inFlightRef.current = null;
        if (!controller.signal.aborted) setIsLoadingMore(false);
      }
      if (requestAbortRef.current === controller) requestAbortRef.current = null;
    }
  }, [
    hasMore,
    nextCursor,
    initialQuery,
    selectedCategory,
    selectedAuthor,
    onlyAvailable,
    sortBy,
    selectedDdcClass,
    selectedDdcCode,
  ]);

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
    Boolean(selectedDdcClass) ||
    Boolean(selectedDdcCode) ||
    Boolean(initialQuery);

  const activeFilterCount =
    Number(selectedCategory !== "Semua" && selectedCategory !== "Semua Kategori") +
    Number(Boolean(selectedAuthor)) +
    Number(onlyAvailable) +
    Number(Boolean(selectedDdcClass || selectedDdcCode));
  const selectedCategoryName =
    categories.find((category) => category.slug === selectedCategory || category.nama === selectedCategory)?.nama ??
    (selectedCategory === "Semua" || selectedCategory === "Semua Kategori"
      ? "Semua Kategori"
      : selectedCategory);

  const syncFilterDraft = () => {
    setDraftCategory(selectedCategory);
    setDraftAuthor(selectedAuthor);
    setDraftAvailable(onlyAvailable);
    setDraftSort(sortBy);
    setDraftDdcClass(selectedDdcClass);
    setDraftDdcCode(selectedDdcCode);
  };

  const applyFilterDraft = (closeDisclosure = false) => {
    const ddcCode = draftDdcCode.trim();
    if (ddcCode && !isValidDdcCode(ddcCode)) {
      setDdcFilterError("Kode DDC harus berupa tiga digit dengan desimal opsional.");
      return;
    }
    setSelectedCategory(draftCategory);
    setSelectedAuthor(draftAuthor.trim());
    setOnlyAvailable(draftAvailable);
    setSortBy(draftSort);
    const ddcClass = ddcCode ? ddcCode[0] : draftDdcClass;
    setDdcFilterError(null);
    setSelectedDdcClass(ddcClass);
    setDraftDdcClass(ddcClass);
    setSelectedDdcCode(ddcCode);
    pushFilterUrl({
      kategori: draftCategory,
      penulis: draftAuthor.trim(),
      tersedia: draftAvailable,
      sort: draftSort,
      kelasDdc: ddcClass,
      kodeDdc: ddcCode,
    });
    setIsMobileFilterOpen(false);
    if (closeDisclosure && filterDisclosureRef.current) {
      filterDisclosureRef.current.open = false;
    }
  };

  const handleResetFilters = () => {
    paginationGenerationRef.current += 1;
    requestAbortRef.current?.abort();
    requestAbortRef.current = null;
    inFlightRef.current = null;
    setIsLoadingMore(false);
    setSelectedCategory("Semua");
    setSelectedAuthor("");
    setOnlyAvailable(false);
    setSortBy("relevan");
    setDraftCategory("Semua");
    setDraftAuthor("");
    setDraftAvailable(false);
    setDraftSort("relevan");
    setSelectedDdcClass("");
    setSelectedDdcCode("");
    setDraftDdcClass("");
    setDraftDdcCode("");
    setDdcFilterError(null);
    setIsMobileFilterOpen(false);
    router.push("/pencarian");
  };

  return (
    <div className="mx-auto w-[min(calc(100%-32px),1280px)] sm:w-[min(calc(100%-48px),1280px)] space-y-6">
      <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
        <Link href="/" className="hover:text-primary transition-colors font-medium">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-foreground">Pencarian Buku</span>
      </nav>

      <div className="grid grid-cols-1 xl:grid-cols-[240px_1fr] gap-4 xl:gap-6 items-start">
        {/* Sidebar Filter */}
        <aside className="hidden rounded-xl border border-border bg-card p-4 space-y-5 xl:sticky xl:top-20 xl:block">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-bold text-heading">Filter Pencarian</h2>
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

          <div className="space-y-2 border-t border-border pt-4">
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

          <form
            onSubmit={(event) => {
              event.preventDefault();
              const author = draftAuthor.trim();
              setSelectedAuthor(author);
              pushFilterUrl({ penulis: author });
            }}
            className="space-y-2 border-t border-border pt-4"
          >
            <label htmlFor="filter-author-sidebar" className="text-xs font-semibold text-heading">Penulis</label>
            <div className="flex gap-2">
              <input
                id="filter-author-sidebar"
                type="search"
                value={draftAuthor}
                onChange={(event) => setDraftAuthor(event.target.value)}
                placeholder="Nama penulis"
                className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <Button type="submit" variant="outline" size="icon" aria-label="Terapkan filter penulis" className="h-11 w-11 shrink-0">
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </form>

          <div className="space-y-2 border-t border-border pt-4">
            <label htmlFor="filter-ddc-class-sidebar" className="block text-xs font-semibold text-heading">
              Kelas DDC terverifikasi
            </label>
            <select
              id="filter-ddc-class-sidebar"
              value={selectedDdcClass}
              onChange={(event) => {
                const nextClass = event.target.value;
                const nextCode = selectedDdcCode.startsWith(nextClass) ? selectedDdcCode : "";
                setDdcFilterError(null);
                setSelectedDdcClass(nextClass);
                setDraftDdcClass(nextClass);
                setSelectedDdcCode(nextCode);
                setDraftDdcCode(nextCode);
                pushFilterUrl({ kelasDdc: nextClass, kodeDdc: nextCode });
              }}
              className="h-11 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="">Semua kelas DDC</option>
              {DDC_CLASSES.map((ddcClass) => (
                <option key={ddcClass.value} value={ddcClass.value}>{ddcClass.label}</option>
              ))}
            </select>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const code = draftDdcCode.trim();
                if (code && !isValidDdcCode(code)) {
                  setDdcFilterError("Kode DDC harus berupa tiga digit dengan desimal opsional.");
                  return;
                }
                const ddcClass = code ? code[0] : selectedDdcClass;
                setDdcFilterError(null);
                setSelectedDdcClass(ddcClass);
                setDraftDdcClass(ddcClass);
                setSelectedDdcCode(code);
                pushFilterUrl({ kelasDdc: ddcClass, kodeDdc: code });
              }}
              className="flex gap-2"
            >
              <label htmlFor="filter-ddc-code-sidebar" className="sr-only">Kode DDC terverifikasi</label>
              <input
                id="filter-ddc-code-sidebar"
                value={draftDdcCode}
                onChange={(event) => setDraftDdcCode(event.target.value)}
                placeholder="Kode persis, mis. 899.2213"
                inputMode="decimal"
                pattern="[0-9]{3}([.][0-9]{1,12})?"
                className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <Button type="submit" variant="outline" size="icon" aria-label="Terapkan filter kode DDC" className="h-11 w-11 shrink-0">
                <Search className="h-4 w-4" />
              </Button>
            </form>
            {ddcFilterError && <p role="alert" className="text-xs text-destructive">{ddcFilterError}</p>}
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

        {/* Area hasil pencarian */}
        <section className="min-w-0 space-y-4">
          <div className="xl:hidden">
            <div className="flex items-center gap-3 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  syncFilterDraft();
                  setIsMobileFilterOpen(true);
                }}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-haspopup="dialog"
                aria-label={`Buka filter katalog${activeFilterCount ? `, ${activeFilterCount} filter aktif` : ""}`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] text-primary-foreground">
                    {activeFilterCount}
                  </span>
                )}
              </button>
              <div className="min-w-0 text-xs text-muted-foreground">
                <p className="truncate font-medium text-foreground">{selectedCategoryName}</p>
                {onlyAvailable && <p className="truncate">Hanya yang tersedia</p>}
              </div>
            </div>

            <details
              ref={filterDisclosureRef}
              className="hidden rounded-xl border border-border bg-card md:block xl:hidden"
              onToggle={(event) => {
                if (event.currentTarget.open) syncFilterDraft();
              }}
            >
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <SlidersHorizontal className="h-4 w-4 text-primary" />
                  Filter Pencarian
                </span>
                <span className="min-w-0 truncate text-right text-xs text-muted-foreground">
                  {selectedCategoryName}
                  {onlyAvailable ? " · Tersedia" : ""}
                  {activeFilterCount > 0 ? ` · ${activeFilterCount} aktif` : ""}
                </span>
              </summary>
              <div className="grid gap-4 border-t border-border p-4 sm:grid-cols-2 xl:grid-cols-1">
                <div className="order-last space-y-1.5">
                  <label htmlFor="filter-category-compact" className="text-xs font-semibold text-foreground">Kategori</label>
                  <select
                    id="filter-category-compact"
                    value={draftCategory === "Semua Kategori" ? "Semua" : draftCategory}
                    onChange={(event) => setDraftCategory(event.target.value)}
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <option value="Semua">Semua Kategori</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.slug}>{category.nama}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="filter-author-compact" className="text-xs font-semibold text-foreground">Penulis</label>
                  <input
                    id="filter-author-compact"
                    type="search"
                    value={draftAuthor}
                    onChange={(event) => setDraftAuthor(event.target.value)}
                    placeholder="Nama penulis"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="filter-ddc-class-compact" className="text-xs font-semibold text-foreground">Kelas DDC terverifikasi</label>
                  <select
                    id="filter-ddc-class-compact"
                    value={draftDdcClass}
                    onChange={(event) => {
                      const nextClass = event.target.value;
                      setDraftDdcClass(nextClass);
                      setDdcFilterError(null);
                      if (draftDdcCode && !draftDdcCode.startsWith(nextClass)) setDraftDdcCode("");
                    }}
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <option value="">Semua kelas DDC</option>
                    {DDC_CLASSES.map((ddcClass) => (
                      <option key={ddcClass.value} value={ddcClass.value}>{ddcClass.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="filter-ddc-code-compact" className="text-xs font-semibold text-foreground">Kode DDC persis (opsional)</label>
                  <input
                    id="filter-ddc-code-compact"
                    value={draftDdcCode}
                    onChange={(event) => setDraftDdcCode(event.target.value)}
                    inputMode="decimal"
                    pattern="[0-9]{3}([.][0-9]{1,12})?"
                    placeholder="Contoh: 899.2213"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>
                {ddcFilterError && <p role="alert" className="text-xs text-destructive sm:col-span-2">{ddcFilterError}</p>}
                <label className="flex min-h-11 items-center gap-2.5 text-sm text-foreground">
                  <input type="checkbox" checked={draftAvailable} onChange={(event) => setDraftAvailable(event.target.checked)} className="h-4 w-4 rounded border-border accent-primary" />
                  Hanya yang tersedia
                </label>
                <div className="space-y-1.5">
                  <label htmlFor="filter-sort-compact" className="text-xs font-semibold text-foreground">Urutkan</label>
                  <select id="filter-sort-compact" value={draftSort} onChange={(event) => setDraftSort(event.target.value as typeof draftSort)} className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <option value="relevan">Paling relevan</option>
                    <option value="terbaru">Terbaru</option>
                    <option value="az">Judul A - Z</option>
                    <option value="za">Judul Z - A</option>
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2 sm:col-span-2">
                  {hasActiveFilters && <Button type="button" variant="ghost" onClick={handleResetFilters} className="min-h-11">Reset</Button>}
                  <Button type="button" onClick={() => applyFilterDraft(true)} className="min-h-11 px-5">Terapkan Filter</Button>
                </div>
              </div>
            </details>
          </div>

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

            <div className="hidden items-center gap-2 xl:flex">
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
                <option value="relevan">Paling relevan</option>
                <option value="terbaru">Terbaru</option>
                <option value="az">Judul A - Z</option>
                <option value="za">Judul Z - A</option>
              </select>
            </div>
          </div>

          {isLoadingFilter ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
              {Array.from({ length: 12 }).map((_, i) => (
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
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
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
                    <div className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                      {Array.from({ length: 12 }).map((_, i) => (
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

      <Dialog
        open={isMobileFilterOpen}
        onOpenChange={(open) => {
          setIsMobileFilterOpen(open);
        }}
      >
        <DialogContent
          showCloseButton={false}
          overlayClassName="backdrop-blur-none"
          className="fixed inset-x-0 bottom-0 left-0 top-auto z-[81] flex max-h-[88dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden overscroll-contain rounded-t-2xl border border-border bg-card p-0 shadow-lg sm:max-w-none sm:rounded-t-2xl lg:hidden"
        >
          <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/35" />
          <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-4">
            <div className="space-y-1">
              <DialogTitle className="text-base">Filter Pencarian</DialogTitle>
              <p className="text-xs text-muted-foreground">Atur kategori, penulis, DDC terverifikasi, ketersediaan, dan urutan buku.</p>
            </div>
            <DialogClose asChild>
              <button type="button" aria-label="Tutup filter" className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <X className="h-5 w-5" />
              </button>
            </DialogClose>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5">
            <div className="space-y-2">
              <label htmlFor="filter-category-mobile" className="text-sm font-semibold text-foreground">Kategori</label>
              <select
                id="filter-category-mobile"
                value={draftCategory === "Semua Kategori" ? "Semua" : draftCategory}
                onChange={(event) => setDraftCategory(event.target.value)}
                className="h-12 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="Semua">Semua Kategori</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.slug}>{category.nama} ({category.jumlah_judul})</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="filter-author-mobile" className="text-sm font-semibold text-foreground">Penulis</label>
              <input
                id="filter-author-mobile"
                type="search"
                value={draftAuthor}
                onChange={(event) => setDraftAuthor(event.target.value)}
                placeholder="Cari nama penulis"
                className="h-12 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="filter-ddc-class-mobile" className="text-sm font-semibold text-foreground">Kelas DDC terverifikasi</label>
              <select
                id="filter-ddc-class-mobile"
                value={draftDdcClass}
                onChange={(event) => {
                  const nextClass = event.target.value;
                  setDraftDdcClass(nextClass);
                  setDdcFilterError(null);
                  if (draftDdcCode && !draftDdcCode.startsWith(nextClass)) setDraftDdcCode("");
                }}
                className="h-12 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="">Semua kelas DDC</option>
                {DDC_CLASSES.map((ddcClass) => (
                  <option key={ddcClass.value} value={ddcClass.value}>{ddcClass.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="filter-ddc-code-mobile" className="text-sm font-semibold text-foreground">Kode DDC persis (opsional)</label>
              <input
                id="filter-ddc-code-mobile"
                value={draftDdcCode}
                onChange={(event) => setDraftDdcCode(event.target.value)}
                inputMode="decimal"
                pattern="[0-9]{3}([.][0-9]{1,12})?"
                placeholder="Contoh: 899.2213"
                className="h-12 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            {ddcFilterError && <p role="alert" className="text-xs text-destructive">{ddcFilterError}</p>}

            <div className="space-y-2">
              <label htmlFor="filter-sort-mobile" className="text-sm font-semibold text-foreground">Urutkan</label>
              <select id="filter-sort-mobile" value={draftSort} onChange={(event) => setDraftSort(event.target.value as typeof draftSort)} className="h-12 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <option value="relevan">Paling relevan</option>
                <option value="terbaru">Terbaru</option>
                <option value="az">Judul A - Z</option>
                <option value="za">Judul Z - A</option>
              </select>
            </div>

            <label className="flex min-h-12 items-center gap-3 rounded-lg border border-border px-3 text-sm font-medium text-foreground">
              <input type="checkbox" checked={draftAvailable} onChange={(event) => setDraftAvailable(event.target.checked)} className="h-5 w-5 rounded border-border accent-primary" />
              Hanya yang tersedia
            </label>
          </div>

          <div className="flex shrink-0 items-center gap-3 border-t border-border bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button type="button" variant="outline" onClick={handleResetFilters} className="h-12 flex-1">Reset</Button>
            <Button type="button" onClick={() => applyFilterDraft()} className="h-12 flex-[2]">Terapkan Filter</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
