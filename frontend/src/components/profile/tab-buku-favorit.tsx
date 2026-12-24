"use client";

import * as React from "react";
import Link from "next/link";
import { Heart, ChevronDown, Check } from "lucide-react";
import type { BookItem } from "@/types/library";
import { BookCard } from "@/components/book/book-card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type FavoriteBookItem = BookItem & { favorited_at?: string };
type SortOrder = "terbaru" | "terlama";

const PREVIEW_LIMIT = 10;

interface TabBukuFavoritProps {
  initialBooks: BookItem[];
  totalBooks: number;
  onRefresh?: (sortOrder: SortOrder) => Promise<void> | void;
}

export function TabBukuFavorit({
  initialBooks,
  totalBooks,
  onRefresh,
}: TabBukuFavoritProps) {
  const [removedIds, setRemovedIds] = React.useState<Set<string>>(() => new Set());
  const [sortOrder, setSortOrder] = React.useState<SortOrder>("terbaru");

  const sortedBooks = React.useMemo(() => {
    const list: FavoriteBookItem[] = initialBooks.filter(
      (item) => !removedIds.has(item.id)
    );
    if (sortOrder === "terlama") {
      list.sort((a, b) => {
        const ta = a.favorited_at ? new Date(a.favorited_at).getTime() : 0;
        const tb = b.favorited_at ? new Date(b.favorited_at).getTime() : 0;
        return ta - tb;
      });
    } else {
      list.sort((a, b) => {
        const ta = a.favorited_at ? new Date(a.favorited_at).getTime() : 0;
        const tb = b.favorited_at ? new Date(b.favorited_at).getTime() : 0;
        return tb - ta;
      });
    }
    return list;
  }, [initialBooks, removedIds, sortOrder]);

  const displayedBooks = sortedBooks.slice(0, PREVIEW_LIMIT);

  const handleFavoriteChange = React.useCallback(
    async (bookId: string, isFavorit: boolean) => {
      setRemovedIds((prev) => {
        const next = new Set(prev);
        if (isFavorit) {
          next.delete(bookId);
        } else {
          next.add(bookId);
        }
        return next;
      });
      if (onRefresh) {
        await onRefresh(sortOrder);
      }
    },
    [onRefresh, sortOrder]
  );

  const handleSortChange = React.useCallback(
    async (nextSort: SortOrder) => {
      setSortOrder(nextSort);
      if (onRefresh) await onRefresh(nextSort);
    },
    [onRefresh]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="hidden lg:block">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-heading">
            Favorit
          </h2>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="group inline-flex min-h-[40px] items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] group-data-[state=open]:rotate-180" />
              <span>
                {sortOrder === "terbaru" ? "Terbaru Disimpan" : "Terlama Disimpan"}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuItem
              onClick={() => void handleSortChange("terbaru")}
              className="flex min-h-[40px] cursor-pointer items-center justify-between text-xs font-medium"
            >
              <span>Terbaru Disimpan</span>
              {sortOrder === "terbaru" && (
                <Check className="h-3.5 w-3.5 text-primary" />
              )}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => void handleSortChange("terlama")}
              className="flex min-h-[40px] cursor-pointer items-center justify-between text-xs font-medium"
            >
              <span>Terlama Disimpan</span>
              {sortOrder === "terlama" && (
                <Check className="h-3.5 w-3.5 text-primary" />
              )}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {sortedBooks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card px-6 py-16 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Heart className="h-5 w-5 text-muted-foreground" />
          </div>
          <h3 className="text-base font-semibold text-heading">
            Belum ada buku favorit
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Simpan buku yang ingin Anda pinjam nanti dengan menekan ikon hati di halaman katalog atau detail buku.
          </p>
          <Button asChild className="mt-5 min-h-[44px]">
            <Link href="/">Jelajahi Katalog</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-3.5">
            {displayedBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                layout="vertical"
                onFavoriteChange={handleFavoriteChange}
              />
            ))}
          </div>

          {totalBooks > PREVIEW_LIMIT && (
            <div className="pt-2 flex justify-center">
              <Button
                asChild
                variant="outline"
                className="min-h-[44px] min-w-[220px] font-semibold border-border bg-card hover:bg-muted/60"
              >
                <Link href="/favorit">Muat Lebih Banyak</Link>
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
