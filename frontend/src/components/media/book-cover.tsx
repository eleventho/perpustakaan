"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { assetUrl } from "@/lib/asset";

interface BookCoverProps {
  src?: string | null;
  judul: string;
  kategoriSlug?: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  fit?: "contain" | "cover";
  /** When true, removes border, shadow, and rounded corners (for card-embedded covers). */
  borderless?: boolean;
  onGambarDimuat?: (ukuran: { lebar: number; tinggi: number }) => void;
}

// Map kategori slug ke default PNG modern (bukan SVG) sesuai inventaris
const CATEGORY_DEFAULT_COVERS: Record<string, string> = {
  "teknologi-sija": "/images/defaults/cover-teknologi.webp",
  "pemrograman-web": "/images/defaults/cover-pemrograman.webp",
  "jaringan-komputer": "/images/defaults/cover-jaringan.webp",
  "keislaman": "/images/defaults/cover-keislaman.webp",
  "keislaman-akhlak": "/images/defaults/cover-keislaman.webp",
  "sains-matematika": "/images/defaults/cover-sains.webp",
  "pengembangan-diri": "/images/defaults/cover-pengembangan.webp",
};

export function BookCover({
  src,
  judul,
  kategoriSlug,
  className,
  priority = false,
  sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw",
  fit = "contain",
  borderless = false,
  onGambarDimuat,
}: BookCoverProps) {
  const [hasError, setHasError] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [webpFallbackSrc, setWebpFallbackSrc] = React.useState<string | null>(null);

  // Tentukan cover default berdasarkan slug kategori jika ada (format PNG modern)
  const defaultFallback = (kategoriSlug && CATEGORY_DEFAULT_COVERS[kategoriSlug]) || "/images/defaults/cover-umum.webp";

  // URL yang akan dimuat: jika src null atau terjadi error, pakai defaultFallback
  const originalSrc = src ? assetUrl(src) : null;
  const resolvedSrc = webpFallbackSrc ?? (hasError || !originalSrc ? defaultFallback : originalSrc);

  const isDefault = hasError || !src;
  const altText = isDefault ? `Sampul belum tersedia: ${judul}` : `Sampul buku ${judul}`;

  return (
    <div
      className={cn(
        "relative aspect-[2/3] w-full overflow-hidden transition-shadow duration-200 group-hover:shadow-md",
        borderless
          ? "rounded-none border-none shadow-none bg-muted/20"
          : "rounded-md border border-border bg-background shadow-xs",
        className
      )}
    >
      {/* Skeleton Shimmer saat sedang memuat */}
      {isLoading && (
        <div className="absolute inset-0 z-10 animate-pulse bg-muted/80" aria-hidden="true" />
      )}

      <Image
        src={resolvedSrc}
        alt={altText}
        fill
        sizes={sizes}
        priority={priority}
        className={cn(
          fit === "cover" ? "object-cover" : "object-contain p-0.5",
          "transition-transform duration-300 group-hover:scale-[1.03]",
          isLoading ? "opacity-0" : "opacity-100"
        )}
        onLoad={(event) => {
          setIsLoading(false);
          onGambarDimuat?.({
            lebar: event.currentTarget.naturalWidth,
            tinggi: event.currentTarget.naturalHeight,
          });
        }}
        onError={() => {
          if (
            !webpFallbackSrc &&
            originalSrc?.startsWith("/images/covers/") &&
            /\.png([?#].*)?$/i.test(originalSrc)
          ) {
            setWebpFallbackSrc(originalSrc.replace(/\.png([?#].*)?$/i, ".webp"));
            setIsLoading(true);
            return;
          }
          setHasError(true);
          setIsLoading(false);
        }}
      />
    </div>
  );
}
