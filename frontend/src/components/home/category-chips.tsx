"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { CategoryItem } from "@/types/library";

export function CategoryChips({ categories }: { categories: CategoryItem[] }) {
  const rowRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);
  const [isDesktop, setIsDesktop] = React.useState(false);
  const visibleCategories = categories.filter((category) => category.jumlah_judul > 0);

  const checkScrollState = React.useCallback(() => {
    const element = rowRef.current;
    if (!element) return;
    const { scrollLeft, scrollWidth, clientWidth } = element;
    const hasOverflow = scrollWidth > clientWidth + 2;

    setCanScrollLeft(hasOverflow && scrollLeft > 10);
    setCanScrollRight(hasOverflow && scrollLeft + clientWidth < scrollWidth - 10);
    setIsDesktop(window.innerWidth >= 1024);
  }, []);

  React.useEffect(() => {
    checkScrollState();
    const element = rowRef.current;
    if (!element) return;

    const resizeObserver = new ResizeObserver(checkScrollState);
    resizeObserver.observe(element);
    window.addEventListener("resize", checkScrollState);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", checkScrollState);
    };
  }, [checkScrollState, visibleCategories.length]);

  const scrollBy = (offset: number) => {
    const element = rowRef.current;
    if (!element) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    element.scrollBy({ left: offset, behavior });
  };

  const maskImage = React.useMemo(() => {
    if (!isDesktop) return undefined;
    if (canScrollLeft && canScrollRight) {
      return "linear-gradient(to right, transparent 0%, black 24px, black calc(100% - 32px), transparent 100%)";
    }
    if (canScrollRight) {
      return "linear-gradient(to right, black 0%, black calc(100% - 32px), transparent 100%)";
    }
    if (canScrollLeft) {
      return "linear-gradient(to right, transparent 0%, black 24px, black 100%)";
    }
    return undefined;
  }, [isDesktop, canScrollLeft, canScrollRight]);

  if (visibleCategories.length === 0) return null;

  return (
    <section id="kategori" aria-labelledby="category-navigation-heading" className="w-full space-y-3.5">
      <div className="flex items-center justify-between">
        <h2
          id="category-navigation-heading"
          className="text-lg font-bold tracking-tight text-heading sm:text-[22px]"
        >
          Jelajahi Kategori
        </h2>
        <Link
          href="/pencarian"
          className="inline-flex items-center gap-1 rounded-xs text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
        >
          Lihat Semua
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="relative w-full">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollBy(-260)}
            aria-label="Geser kategori ke kiri"
            className="absolute -left-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-heading shadow-md transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        <div
          ref={rowRef}
          role="region"
          aria-label="Kategori buku"
          tabIndex={0}
          onScroll={checkScrollState}
          className="flex items-center gap-3 overflow-x-auto px-1.5 py-3 no-scrollbar scroll-smooth [scroll-snap-type:x_mandatory] [overscroll-behavior-x:contain] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          style={{
            scrollbarWidth: "none",
            maskImage,
            WebkitMaskImage: maskImage,
          }}
        >
          {visibleCategories.map((category) => (
            <Link
              key={category.id}
              href={`/pencarian?kategori=${encodeURIComponent(category.slug)}`}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-border/80 bg-card/85 px-5 text-[13px] font-semibold text-heading shadow-xs transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [scroll-snap-align:start]"
            >
              {category.nama}
            </Link>
          ))}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollBy(260)}
            aria-label="Geser kategori ke kanan"
            className="absolute -right-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-heading shadow-md transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
