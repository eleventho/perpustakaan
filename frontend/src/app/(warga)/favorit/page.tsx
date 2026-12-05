"use client";

import * as React from "react";
import Link from "next/link";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { BookCard } from "@/components/book/book-card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import type { BookItem } from "@/types/library";
import { Bookmark, ArrowRight, HeartCrack } from "lucide-react";

export default function FavoritPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [favoriteBooks, setFavoriteBooks] = React.useState<BookItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const userId = user?.id;
  React.useEffect(() => {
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
  }, [userId, authLoading]);

  const displayedBooks = user ? favoriteBooks : [];

  const handleFavoriteChange = (bookId: string, isFav: boolean) => {
    if (!isFav) {
      setFavoriteBooks((prev) => prev.filter((b) => b.id !== bookId));
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <UtilityBar />
      <Header />

      <main className="flex-1 py-6 pb-24 md:py-8">
        <div className="mx-auto w-[min(calc(100%-32px),1280px)] sm:w-[min(calc(100%-48px),1280px)] space-y-6">
          <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
            <Link href="/" className="hover:text-foreground transition-colors">
              Beranda
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Buku Favorit</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
              <Bookmark className="h-6 w-6 text-primary" />
              <span>Koleksi Favorit Saya</span>
            </h1>

            <span className="text-xs font-semibold text-muted-foreground bg-muted px-3 py-1.5 rounded-md border border-border">
              {displayedBooks.length} Buku Tersimpan
            </span>
          </div>

          {!authLoading && isLoading && Boolean(user) ? (
            <div className="py-16 flex justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
            </div>
          ) : displayedBooks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-12 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <HeartCrack className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-foreground">Belum Ada Buku Favorit</h3>
              <Button asChild className="text-xs font-semibold gap-1.5">
                <Link href="/pencarian">
                  <span>Jelajahi Pencarian Buku</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-4 sm:gap-6">
              {displayedBooks.map((book) => (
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

      <Footer />
      <MobileNav />
    </div>
  );
}
