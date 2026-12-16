"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BookCard } from "@/components/book/book-card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth-context";
import type { BookItem } from "@/types/library";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Heart, HeartCrack } from "lucide-react";

type FavoriteBookItem = BookItem & { favorited_at?: string };
type SortOrder = "terbaru" | "terlama";

export default function FavoritPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [favoriteBooks, setFavoriteBooks] = React.useState<FavoriteBookItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [sortOrder, setSortOrder] = React.useState<SortOrder>("terbaru");

  const userId = user?.id;
  React.useEffect(() => {
    if (!authLoading && !userId) {
      router.replace("/masuk?next=/favorit");
      return;
    }
    if (authLoading || !userId) return;

    let cancelled = false;
    fetch("/api/v1/favorit", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.data && Array.isArray(data.data)) {
          setFavoriteBooks(data.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, authLoading, router]);

  const sortedBooks = React.useMemo(() => {
    if (!user) return [];
    const list = [...favoriteBooks];
    list.sort((a, b) => {
      const timeA = a.favorited_at ? new Date(a.favorited_at).getTime() : 0;
      const timeB = b.favorited_at ? new Date(b.favorited_at).getTime() : 0;
      return sortOrder === "terbaru" ? timeB - timeA : timeA - timeB;
    });
    return list;
  }, [user, favoriteBooks, sortOrder]);

  const handleFavoriteChange = (bookId: string, isFav: boolean) => {
    if (!isFav) {
      setFavoriteBooks((prev) => prev.filter((b) => b.id !== bookId));
    }
  };

  const sortLabel = sortOrder === "terbaru" ? "Terbaru Disimpan" : "Terlama Disimpan";

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="hidden lg:block">
        <UtilityBar />
        <Header />
      </div>

      {/* Fullscreen Mobile Header: Panah Kembali di Pojok Kiri Atas */}
      <header className="sticky top-0 z-30 flex h-14 items-center bg-card px-2 pt-[env(safe-area-inset-top,0px)] shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)] lg:hidden">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) {
                router.back();
              } else {
                router.push("/profil");
              }
            }}
            aria-label="Kembali"
            className="flex h-11 w-11 items-center justify-center rounded-full text-foreground transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-lg font-bold tracking-tight text-heading">Favorit</h1>
        </div>
      </header>

      <main className="flex-1 py-4 pb-10 md:py-8">
        <div className="mx-auto w-[min(calc(100%-24px),1280px)] sm:w-[min(calc(100%-48px),1280px)] space-y-4 md:space-y-6">
          <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
            <Link href="/" className="hover:text-foreground transition-colors">
              Beranda
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Favorit</span>
          </nav>

          {/* Header Desktop */}
          <div className="hidden lg:flex flex-row items-center justify-between gap-4 border-b border-border pb-5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
              <Heart className="h-6 w-6 text-primary" />
              <span>Favorit</span>
            </h1>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-muted-foreground bg-muted px-3 py-1.5 rounded-md border border-border">
                {sortedBooks.length} Buku Tersimpan
              </span>
            </div>
          </div>

          {/* Filter Dropdown (Terbaru / Terlama) - Mengikuti Referensi */}
          <div className="flex items-center justify-between gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="group inline-flex min-h-[40px] items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] group-data-[state=open]:rotate-180" />
                  <span>{sortLabel}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                <DropdownMenuItem
                  onClick={() => setSortOrder("terbaru")}
                  className="flex items-center justify-between text-xs cursor-pointer"
                >
                  <span>Terbaru Disimpan</span>
                  {sortOrder === "terbaru" && <Check className="h-4 w-4 text-primary" />}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setSortOrder("terlama")}
                  className="flex items-center justify-between text-xs cursor-pointer"
                >
                  <span>Terlama Disimpan</span>
                  {sortOrder === "terlama" && <Check className="h-4 w-4 text-primary" />}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <span className="text-xs font-medium text-muted-foreground lg:hidden">
              {sortedBooks.length} buku
            </span>
          </div>

          {!authLoading && isLoading && Boolean(user) ? (
            <div className="py-16 flex justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
            </div>
          ) : sortedBooks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <HeartCrack className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-foreground">Belum Ada Buku Favorit</h2>
                <p className="text-xs text-muted-foreground">
                  Simpan buku yang ingin Anda baca atau pinjam nanti.
                </p>
              </div>
              <Button asChild className="min-h-[44px] text-xs font-semibold gap-1.5">
                <Link href="/pencarian">
                  <span>Jelajahi Pencarian Buku</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
              {sortedBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  layout="vertical"
                  onFavoriteChange={handleFavoriteChange}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer desktopOnly />
    </div>
  );
}
