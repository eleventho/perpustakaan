"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { BookCard } from "@/components/book/book-card";
import type { BookItem } from "@/types/library";

interface BookRowProps {
  title: string;
  books: BookItem[];
  viewAllHref: string;
}

export function BookRow({
  title,
  books,
  viewAllHref,
}: BookRowProps) {
  const rowRef = React.useRef<HTMLDivElement>(null);
  const scrollStatusTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);
  const [scrollStatus, setScrollStatus] = React.useState("");
  const headingId = React.useId();

  const checkScrollState = React.useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
  }, []);

  React.useEffect(() => {
    checkScrollState();
    window.addEventListener("resize", checkScrollState);
    return () => {
      window.removeEventListener("resize", checkScrollState);
      if (scrollStatusTimeoutRef.current) {
        clearTimeout(scrollStatusTimeoutRef.current);
      }
    };
  }, [books, checkScrollState]);

  const scrollBy = (direction: -1 | 1) => {
    const el = rowRef.current;
    const firstSlide = el?.firstElementChild;
    if (!el || !firstSlide) return;

    const gap = Number.parseFloat(window.getComputedStyle(el).columnGap) || 0;
    const jumlahBukuPerGeser = 5;
    const distance = (firstSlide.getBoundingClientRect().width + gap) * jumlahBukuPerGeser;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";

    el.scrollBy({ left: direction * distance, behavior });
  };

  const handleScroll = () => {
    checkScrollState();

    if (scrollStatusTimeoutRef.current) {
      clearTimeout(scrollStatusTimeoutRef.current);
    }

    scrollStatusTimeoutRef.current = setTimeout(() => {
      const el = rowRef.current;
      if (!el || books.length === 0) return;

      const slides = Array.from(el.children) as HTMLElement[];
      const trackLeft = el.getBoundingClientRect().left;
      const visibleIndex = slides.findIndex(
        (slide) => slide.getBoundingClientRect().left >= trackLeft - 1
      );
      const currentIndex = visibleIndex === -1 ? slides.length - 1 : visibleIndex;
      setScrollStatus(`Buku ${currentIndex + 1} dari ${books.length}`);
    }, 250);
  };

  return (
    <section
      aria-labelledby={headingId}
      aria-roledescription="carousel"
      className="w-full space-y-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-lg sm:text-[22px] font-bold text-heading tracking-tight">
            {title}
          </h2>
        </div>

        <Link
          href={viewAllHref}
          aria-label={`Lihat semua buku ${title}`}
          className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-xs py-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-w-0 sm:text-sm"
        >
          <span className="sr-only sm:not-sr-only">Lihat Semua</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      <div className="relative">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            className="absolute -left-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-heading shadow-md transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex"
            aria-label={`Geser ${title} mundur 5 buku`}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        <div
          ref={rowRef}
          onScroll={handleScroll}
          role="group"
          aria-label={`Daftar buku ${title}`}
          className="flex gap-3 overflow-x-auto rounded-xl pb-2 pt-1 no-scrollbar motion-safe:scroll-smooth [scroll-snap-type:x_mandatory] [overscroll-behavior-x:contain]"
          style={{ scrollbarWidth: "none" }}
        >
          {books.map((book, index) => (
            <div
              key={book.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`Buku ${index + 1} dari ${books.length}`}
              className="shrink-0 [scroll-snap-align:start]"
            >
              <BookCard book={book} layout="horizontal" />
            </div>
          ))}
        </div>
        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollBy(1)}
            className="absolute -right-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-heading shadow-md transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex"
            aria-label={`Geser ${title} maju 5 buku`}
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        <p className="sr-only" aria-live="polite">{scrollStatus}</p>
      </div>
    </section>
  );
}
