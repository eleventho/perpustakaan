"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { BookCard } from "@/components/book/book-card";
import type { BookItem } from "@/types/library";

interface BookRowProps {
  title: string;
  description?: string;
  books: BookItem[];
  viewAllHref: string;
}

export function BookRow({
  title,
  description,
  books,
  viewAllHref,
}: BookRowProps) {
  const rowRef = React.useRef<HTMLDivElement>(null);
  const previousButtonRef = React.useRef<HTMLButtonElement>(null);
  const nextButtonRef = React.useRef<HTMLButtonElement>(null);
  const lastFocusedControlRef = React.useRef<"previous" | "next" | null>(null);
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

  React.useEffect(() => {
    if (!canScrollRight && lastFocusedControlRef.current === "next" && canScrollLeft) {
      previousButtonRef.current?.focus();
      lastFocusedControlRef.current = "previous";
    } else if (!canScrollLeft && lastFocusedControlRef.current === "previous" && canScrollRight) {
      nextButtonRef.current?.focus();
      lastFocusedControlRef.current = "next";
    }
  }, [canScrollLeft, canScrollRight]);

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
      className="relative w-full space-y-3.5"
    >
      <div className="flex items-end justify-between">
        <div>
          <h2 id={headingId} className="text-lg sm:text-[22px] font-bold text-heading tracking-tight">
            {title}
          </h2>
          {description && (
            <p className="text-xs sm:text-[13px] text-muted-foreground mt-0.5">
              {description}
            </p>
          )}
        </div>

        <Link
          href={viewAllHref}
          className="flex items-center gap-1 text-xs sm:text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded-xs py-1"
        >
          <span>Lihat Semua</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="relative">
        <div className="pointer-events-none absolute inset-0 z-20 hidden lg:block">
          <button
            ref={previousButtonRef}
            type="button"
            disabled={!canScrollLeft}
            onFocus={() => { lastFocusedControlRef.current = "previous"; }}
            onClick={() => scrollBy(-1)}
            className={`pointer-events-auto absolute left-0 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-heading shadow-md transition-all hover:bg-primary-soft hover:text-primary hover:border-primary/40 hover:shadow-lg disabled:pointer-events-none disabled:opacity-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer ${canScrollLeft ? "opacity-100" : "opacity-0"}`}
            aria-label={`Geser ${title} mundur 5 buku`}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            ref={nextButtonRef}
            type="button"
            disabled={!canScrollRight}
            onFocus={() => { lastFocusedControlRef.current = "next"; }}
            onClick={() => scrollBy(1)}
            className={`pointer-events-auto absolute right-0 top-1/2 flex h-11 w-11 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-heading shadow-md transition-all hover:bg-primary-soft hover:text-primary hover:border-primary/40 hover:shadow-lg disabled:pointer-events-none disabled:opacity-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer ${canScrollRight ? "opacity-100" : "opacity-0"}`}
            aria-label={`Geser ${title} maju 5 buku`}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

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
        <p className="sr-only" aria-live="polite">{scrollStatus}</p>
      </div>
    </section>
  );
}
