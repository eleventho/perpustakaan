"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Search, ChevronDown, User, ArrowLeft, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { ReservationPopover } from "@/components/layout/reservation-popover";
import { UserNav } from "@/components/layout/user-nav";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth-context";
import type { BookItem, CategoryItem } from "@/types/library";

const POPULAR_TERMS = [
  "Laskar Pelangi",
  "Bumi",
  "Laut Bercerita",
  "Gadis Kretek",
  "Hujan",
];

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading } = useAuth();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState("Semua Kategori");
  const [isSuggestionsOpen, setIsSuggestionsOpen] = React.useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = React.useState(false);
  const [books, setBooks] = React.useState<BookItem[]>([]);
  const [categories, setCategories] = React.useState<CategoryItem[]>([]);
  const searchContainerRef = React.useRef<HTMLDivElement>(null);
  const mobileSearchInputRef = React.useRef<HTMLInputElement>(null);
  const hideMobileHeader = pathname.startsWith("/buku/") || ["/profil", "/pinjaman", "/favorit", "/notifikasi"].includes(pathname);

  React.useEffect(() => {
    let active = true;
    fetch("/api/v1/katalog")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.data)) setBooks(data.data);
        if (Array.isArray(data.kategori)) setCategories(data.kategori);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const queryClean = searchQuery.trim().toLowerCase();

  // 1. Rekomendasi kata kunci & judul buku dinamis
  const keywordSuggestions = React.useMemo(() => {
    if (!queryClean) return [];
    const list: string[] = [];

    list.push(searchQuery.trim());

    books.forEach((book) => {
      if (
        book.judul.toLowerCase().includes(queryClean) ||
        book.penulis.toLowerCase().includes(queryClean)
      ) {
        if (!list.some((item) => item.toLowerCase() === book.judul.toLowerCase())) {
          list.push(book.judul);
        }
      }
    });

    return list.slice(0, 5);
  }, [queryClean, searchQuery, books]);

  // 2. Rekomendasi nama penulis yang relevan dari data buku
  const authorSuggestions = React.useMemo(() => {
    if (!queryClean) return [];
    const map = new Map<string, { nama: string; jumlahBuku: number }>();

    books.forEach((book) => {
      if (book.penulis.toLowerCase().includes(queryClean)) {
        const item = map.get(book.penulis);
        if (item) {
          item.jumlahBuku += 1;
        } else {
          map.set(book.penulis, { nama: book.penulis, jumlahBuku: 1 });
        }
      }
    });

    return Array.from(map.values()).slice(0, 3);
  }, [queryClean, books]);

  // Tutup dropdown autocomplete saat klik di luar
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (isMobileSearchOpen) return;
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSuggestionsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMobileSearchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSuggestionsOpen(false);
    setIsMobileSearchOpen(false);
    if (searchQuery.trim()) {
      const catParam =
        selectedCategory !== "Semua Kategori"
          ? `&kategori=${encodeURIComponent(selectedCategory)}`
          : "";
      router.push(`/pencarian?q=${encodeURIComponent(searchQuery.trim())}${catParam}`);
    } else if (selectedCategory !== "Semua Kategori") {
      router.push(`/pencarian?kategori=${encodeURIComponent(selectedCategory)}`);
    } else {
      router.push("/pencarian");
    }
  };

  const handleSelectKeyword = (term: string) => {
    setSearchQuery(term);
    setIsSuggestionsOpen(false);
    setIsMobileSearchOpen(false);
    router.push(`/pencarian?q=${encodeURIComponent(term)}`);
  };

  const handleSelectAuthor = (authorName: string) => {
    setSearchQuery(authorName);
    setIsSuggestionsOpen(false);
    setIsMobileSearchOpen(false);
    router.push(`/pencarian?q=${encodeURIComponent(authorName)}&penulis=${encodeURIComponent(authorName)}`);
  };

  return (
    <header className={`sticky top-0 z-40 w-full border-b border-border bg-white ${hideMobileHeader ? "hidden lg:block" : ""}`}>
      {/* Container Lebar 1280px */}
      <div className="mx-auto w-[min(calc(100%-32px),1280px)] sm:w-[min(calc(100%-48px),1280px)]">
        {/* Baris Utama Header: Logo, Search + Rekomendasi Teks Terpadu, Masuk/Profil */}
        <div className="hidden md:flex items-start justify-between gap-4 sm:gap-8 py-3.5 sm:py-4">
          {/* Sisi Kiri: Logo + BILIK */}
          <Link
            href="/"
            className="flex h-[44px] items-center gap-3 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
          >
            <div className="relative h-11 w-11 overflow-hidden rounded-md flex items-center justify-center shrink-0">
              <Image
                src="/BILIK.webp"
                alt="Logo BILIK"
                width={44}
                height={44}
                className="object-contain"
                priority
              />
            </div>
            <div className="flex flex-col">
              <span className="text-[22px] font-bold tracking-tight text-heading leading-none">
                BILIK
              </span>
              <span className="text-[12px] font-medium text-muted-foreground leading-tight mt-0.5">
                Perpustakaan Digital
              </span>
            </div>
          </Link>

          {/* Tengah: Search Component Terintegrasi & Popular Search Chips & Dynamic Autocomplete Suggestion */}
          <div ref={searchContainerRef} className="relative flex-1 max-w-[620px] hidden md:flex flex-col gap-2">
            <form
              onSubmit={handleSearchSubmit}
              className="relative flex h-[44px] w-full items-center rounded-2xl border border-input bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-all shadow-xs"
            >
              {/* Bagian 1: Category Selector Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger
                  type="button"
                  className="flex h-full items-center gap-1.5 border-r border-border px-3.5 text-[13px] font-medium text-foreground hover:bg-background focus-visible:outline-none shrink-0 transition-colors rounded-l-2xl"
                >
                  <span className="max-w-[130px] truncate">{selectedCategory}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56 bg-card border-border shadow-lg">
                  <DropdownMenuItem
                    onClick={() => setSelectedCategory("Semua Kategori")}
                    className={selectedCategory === "Semua Kategori" ? "font-semibold text-primary" : ""}
                  >
                    Semua Kategori
                  </DropdownMenuItem>
                  {categories.map((cat) => (
                    <DropdownMenuItem
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.nama)}
                      className={selectedCategory === cat.nama ? "font-semibold text-primary" : ""}
                    >
                      {cat.nama}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Bagian 2: Search Input */}
              <div className="relative flex-1 flex items-center h-full">
                <input
                  id="desktop-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSuggestionsOpen(true);
                  }}
                  onFocus={() => {
                    if (searchQuery.trim().length > 0) {
                      setIsSuggestionsOpen(true);
                    }
                  }}
                  placeholder="Cari judul buku, penulis, atau ISBN..."
                  className="w-full bg-transparent px-3.5 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none"
                  aria-label="Cari buku, penulis, atau ISBN"
                  autoComplete="off"
                />
              </div>

              {/* Bagian 3: Search Action Button */}
              <button
                type="submit"
                className="flex h-full items-center justify-center bg-primary px-5 text-white hover:bg-primary-hover focus-visible:outline-none transition-colors shrink-0 rounded-r-2xl"
                aria-label="Submit pencarian"
              >
                <Search className="h-4 w-4 text-white" />
              </button>
            </form>

            {/* Floating Search Autocomplete Dropdown (Persis Gambar 4 & 5) */}
            {isSuggestionsOpen && queryClean.length >= 1 && (keywordSuggestions.length > 0 || authorSuggestions.length > 0) && (
              <div className="absolute top-[48px] left-0 right-0 z-50 rounded-2xl border border-border bg-white shadow-xl overflow-hidden p-3 space-y-3 animate-in fade-in-50 duration-150">
                {/* 1. Rekomendasi Kata Kunci & Judul */}
                {keywordSuggestions.length > 0 && (
                  <div className="space-y-0.5">
                    {keywordSuggestions.map((term, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectKeyword(term)}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left text-xs font-medium text-foreground hover:bg-primary-soft hover:text-primary transition-colors cursor-pointer group"
                      >
                        <Search className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
                        <span className="truncate">{term}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* 2. Rekomendasi Penulis (Section Penulis Sesuai Gambar 4 & 5) */}
                {authorSuggestions.length > 0 && (
                  <div className="pt-2 border-t border-border/70 space-y-1.5">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider px-2 block">
                      Penulis
                    </span>
                    <div className="space-y-1">
                      {authorSuggestions.map((author) => (
                        <button
                          key={author.nama}
                          type="button"
                          onClick={() => handleSelectAuthor(author.nama)}
                          className="w-full flex items-center gap-3 p-2 rounded-xl text-left hover:bg-primary-soft transition-colors cursor-pointer group"
                        >
                          <div className="relative h-9 w-9 rounded-full bg-primary-soft border border-border flex items-center justify-center text-primary font-bold text-xs shrink-0 overflow-hidden">
                            <User className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-heading group-hover:text-primary transition-colors truncate">
                              {author.nama}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {author.jumlahBuku} koleksi buku di perpustakaan
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Rekomendasi Pencarian Teks Minimalis (Dipisah | di bawah search bar) */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-1 pt-0.5">
              {POPULAR_TERMS.slice(0, 5).map((term, index) => (
                <React.Fragment key={term}>
                  {index > 0 && (
                    <span aria-hidden="true" className="text-muted-foreground/40 text-xs select-none shrink-0">
                      |
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery(term);
                      router.push(`/pencarian?q=${encodeURIComponent(term)}`);
                    }}
                    className="text-[11.5px] font-normal text-muted-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:underline shrink-0 cursor-pointer"
                  >
                    {term}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Sisi Kanan: Masuk / Akun Pengguna */}
          <div className="flex h-[44px] items-center gap-2 sm:gap-3 shrink-0">
            {!isLoading && user ? (
              // Status: SUDAH LOGIN (Notifikasi Popover + User Nav)
              <>
                <ReservationPopover userReservation={user.reservasi_aktif} />
                <UserNav user={user} />
              </>
            ) : (
              // Status: BELUM LOGIN (Tombol Masuk Biru Royal)
              <Button
                asChild
                className="h-[44px] px-5 gap-2"
              >
                <Link href="/masuk">
                  <User className="h-4 w-4" />
                  <span>Masuk</span>
                </Link>
              </Button>
            )}
          </div>
        </div>

        <div className="mx-auto flex w-[min(calc(100%-16px),1280px)] items-center gap-2 py-2 md:hidden">
          <button
            type="button"
            onClick={() => setIsMobileSearchOpen(true)}
            className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-input bg-background px-4 text-left text-sm text-muted-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            aria-label="Buka pencarian buku"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="truncate">Cari judul buku, penulis, atau ISBN...</span>
          </button>
          <ReservationPopover />
        </div>
      </div>

      <Dialog open={isMobileSearchOpen} onOpenChange={setIsMobileSearchOpen}>
        <DialogContent
          showCloseButton={false}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            mobileSearchInputRef.current?.focus();
          }}
          className="fixed inset-0 left-0 top-0 flex h-[100dvh] max-h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 shadow-none sm:max-w-none sm:rounded-none"
        >
          <DialogTitle className="sr-only">Cari buku</DialogTitle>
          <div className="flex shrink-0 items-center gap-2 border-b border-border bg-background px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <DialogClose asChild>
              <button
                type="button"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                aria-label="Kembali"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            </DialogClose>
            <form
              onSubmit={handleSearchSubmit}
              className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-input bg-card px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
            >
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                ref={mobileSearchInputRef}
                id="mobile-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSuggestionsOpen(true);
                }}
                placeholder="Cari judul buku, penulis, atau ISBN"
                className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                aria-label="Cari judul buku, penulis, atau ISBN"
                autoComplete="off"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    mobileSearchInputRef.current?.focus();
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                  aria-label="Hapus pencarian"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </form>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
            {queryClean ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleSelectKeyword(searchQuery.trim())}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm font-semibold text-foreground hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                >
                  <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">Cari “{searchQuery.trim()}”</span>
                  <ArrowLeft className="h-4 w-4 rotate-45 text-muted-foreground" />
                </button>
                {keywordSuggestions.filter((term) => term.toLowerCase() !== queryClean).map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handleSelectKeyword(term)}
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm text-foreground hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                  >
                    <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{term}</span>
                  </button>
                ))}
                {authorSuggestions.length > 0 && (
                  <div className="mt-4 border-t border-border pt-3">
                    <h2 className="px-2 pb-1 text-xs font-semibold text-muted-foreground">Penulis</h2>
                    {authorSuggestions.map((author) => (
                      <button
                        key={author.nama}
                        type="button"
                        onClick={() => handleSelectAuthor(author.nama)}
                        className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                      >
                        <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{author.nama}</span>
                        <span className="text-xs text-muted-foreground">{author.jumlahBuku} buku</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <h2 className="px-2 pb-1 text-xs font-semibold text-muted-foreground">Pencarian populer</h2>
                {POPULAR_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handleSelectKeyword(term)}
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm text-foreground hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                  >
                    <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
