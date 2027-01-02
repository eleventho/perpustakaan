"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookCover } from "@/components/media/book-cover";
import { Star, Heart, LoaderCircle } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth-context";
import type { BookItem } from "@/types/library";

interface BookCardProps {
  book: BookItem;
  layout?: "horizontal" | "vertical";
  className?: string;
  onFavoriteChange?: (bookId: string, isFavorited: boolean) => void;
}

export function BookCard({
  book,
  layout = "horizontal",
  className = "",
  onFavoriteChange,
}: BookCardProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const router = useRouter();
  const [isFavorited, setIsFavorited] = React.useState(Boolean(book.is_favorit));
  const [prevFavProp, setPrevFavProp] = React.useState(Boolean(book.is_favorit));
  const [isTogglingFav, setIsTogglingFav] = React.useState(false);

  if (Boolean(book.is_favorit) !== prevFavProp) {
    setPrevFavProp(Boolean(book.is_favorit));
    setIsFavorited(Boolean(book.is_favorit));
  }

  const isAvailable = book.eksemplar_tersedia > 0;
  const unavailableLabel =
    book.total_eksemplar <= 0
      ? "Tidak Tersedia"
      : typeof book.jumlah_antrean === "number" &&
          typeof book.maks_antrean === "number" &&
          book.jumlah_antrean >= book.maks_antrean
        ? "Antrean Penuh"
        : "Stok Habis";
  const ratingValue = typeof book.rating_rata === "number"
    ? book.rating_rata
    : typeof book.rating === "number"
      ? book.rating
      : 0;
  const isCompact = layout === "horizontal";

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      toast({
        message: "Silakan masuk untuk menyimpan buku ke favorit",
        variant: "error",
        action: {
          label: "Masuk",
          onClick: () => router.push("/masuk"),
        },
      });
      return;
    }

    if (isTogglingFav) return;
    const prevFavorited = isFavorited;
    const optimisticNext = !prevFavorited;

    // Optimistic UI: langsung ubah status hati sebelum respons server tiba
    setIsFavorited(optimisticNext);
    onFavoriteChange?.(book.id, optimisticNext);
    setIsTogglingFav(true);

    try {
      const res = await fetch("/api/v1/favorit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buku_id: book.id }),
      });

      if (!res.ok) {
        setIsFavorited(prevFavorited);
        onFavoriteChange?.(book.id, prevFavorited);
        toast({ message: "Gagal memperbarui favorit", variant: "error" });
        return;
      }

      const data = await res.json();
      const next = Boolean(data.is_favorit);
      setIsFavorited(next);
      onFavoriteChange?.(book.id, next);

      toast({
        message: next
          ? "Berhasil ditambahkan ke favorit"
          : "Berhasil dihapus dari favorit",
        variant: "success",
        action: {
          label: "Cek Favorit",
          onClick: () => router.push("/favorit"),
        },
      });
    } catch {
      setIsFavorited(prevFavorited);
      onFavoriteChange?.(book.id, prevFavorited);
      toast({ message: "Gagal terhubung ke server", variant: "error" });
    } finally {
      setIsTogglingFav(false);
    }
  };

  return (
    <Link
      href={`/buku/${book.slug}`}
      className={`group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-all duration-200 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isCompact ? "w-[min(180px,calc((100vw-44px)/2))] shrink-0 sm:w-[180px]" : "w-full"} ${className}`}
    >
      {/* Area Cover */}
      <div className="relative w-full bg-muted/30">
        <BookCover
          src={book.cover_url || book.cover_path}
          judul={book.judul}
          kategoriSlug={book.kategori_slug || book.kategori_id}
          fit="cover"
          borderless
          className={`w-full aspect-[2/3] rounded-none border-none shadow-none transition-opacity duration-200 ${!isAvailable ? "opacity-55 grayscale-[25%]" : ""}`}
        />

        {!isAvailable && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-background/25 px-2">
            <span className="rounded-full border border-destructive/20 bg-danger-bg/95 px-3.5 py-1.5 text-xs font-bold text-danger-fg shadow-xs">
              {unavailableLabel}
            </span>
          </div>
        )}

        {/* Ikon Favorit di Sudut Kanan Atas Cover */}
        <button
          type="button"
          onClick={handleFavoriteClick}
          disabled={isTogglingFav}
          aria-busy={isTogglingFav}
          className="absolute top-2.5 right-2.5 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 backdrop-blur-xs shadow-sm transition-all duration-200 hover:bg-white hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          aria-label={isTogglingFav
            ? "Memperbarui favorit"
            : isFavorited
              ? "Hapus dari favorit"
              : "Tambah ke favorit"}
        >
          {isTogglingFav ? (
            <LoaderCircle aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
          ) : (
            <Heart
              className={`h-4 w-4 transition-colors duration-200 ${isFavorited
                  ? "fill-pink-500 text-pink-500"
                  : "fill-none text-muted-foreground"
                }`}
            />
          )}
        </button>
      </div>

      {/* Area Informasi Buku: 3 Baris */}
      <div className={`flex flex-1 flex-col justify-between gap-1.5 transition-opacity duration-200 ${isCompact ? "px-3 py-2.5" : "px-3.5 py-3"} ${!isAvailable ? "opacity-65" : ""}`}>
        {/* Baris 1: Judul (truncate) + Rating (kanan) */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center min-w-0 flex-1">
            <h3 className={`truncate font-bold text-heading group-hover:text-primary transition-colors ${isCompact ? "text-[12.5px]" : "text-[13px]"}`}>
              {book.judul}
            </h3>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 text-[11px] font-semibold text-foreground">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400 shrink-0" />
            <span>{ratingValue > 0 ? ratingValue.toFixed(1) : "0.0"}</span>
          </div>
        </div>

        {/* Baris 2: Nama Penulis */}
        <p className="truncate text-[11.5px] text-muted-foreground leading-tight">
          {book.penulis}
        </p>

        {/* Baris 3: Badge Kategori */}
        <div>
          <span className="inline-block rounded-md bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary truncate max-w-full">
            Tema: {book.kategori_nama}
          </span>
        </div>
      </div>
    </Link>
  );
}
