"use client";

import * as React from "react";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import AutoScroll from "embla-carousel-auto-scroll";
import { MessageSquareQuote } from "lucide-react";
import { RatingBintang } from "@/components/review/rating-bintang";
import type { HomepageReview } from "@/server/catalog";

export function ReviewCarousel({ reviews }: { reviews: HomepageReview[] }) {
  const headingId = React.useId();
  const autoScroll = React.useMemo(
    () =>
      AutoScroll({
        active: reviews.length > 1,
        speed: 0.55,
        startDelay: 700,
        playOnInit: false,
        stopOnFocusIn: true,
        stopOnInteraction: true,
        stopOnMouseEnter: false,
      }),
    [reviews.length]
  );
  const [viewportRef, emblaApi] = useEmblaCarousel(
    { align: "start", loop: reviews.length > 1 },
    [autoScroll]
  );
  const [isAutoScrollPlaying, setIsAutoScrollPlaying] = React.useState(false);

  React.useEffect(() => {
    if (!emblaApi) return;

    const syncAutoScroll = () =>
      setIsAutoScrollPlaying(emblaApi.plugins().autoScroll?.isPlaying() ?? false);

    emblaApi.on("autoScroll:play", syncAutoScroll);
    emblaApi.on("autoScroll:stop", syncAutoScroll);
    syncAutoScroll();

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stopForReducedMotion = (event: MediaQueryListEvent) => {
      if (event.matches) emblaApi.plugins().autoScroll?.stop();
    };
    prefersReducedMotion.addEventListener("change", stopForReducedMotion);
    if (reviews.length > 1 && !prefersReducedMotion.matches) {
      emblaApi.plugins().autoScroll?.play();
    }

    return () => {
      prefersReducedMotion.removeEventListener("change", stopForReducedMotion);
      emblaApi.off("autoScroll:play", syncAutoScroll);
      emblaApi.off("autoScroll:stop", syncAutoScroll);
    };
  }, [emblaApi, reviews.length]);

  if (reviews.length === 0) return null;

  return (
    <section
      role="region"
      aria-labelledby={headingId}
      aria-roledescription="carousel"
      className="space-y-3.5"
    >
      <div className="flex items-center gap-3">
        <h2 id={headingId} className="text-lg font-bold tracking-tight text-heading sm:text-[22px]">
          Ulasan Pembaca
        </h2>
      </div>
      <div>
        <div
          ref={viewportRef}
          aria-live={isAutoScrollPlaying ? "off" : "polite"}
          className="overflow-hidden"
        >
          <div className="-ml-3 flex touch-pan-y">
            {reviews.map((review, index) => (
              <article
                key={review.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`Ulasan ${index + 1} dari ${reviews.length}`}
                className={`min-w-0 flex-[0_0_88%] pl-3 sm:flex-[0_0_48%] ${
                  reviews.length === 2 ? "xl:flex-[0_0_48%]" : "xl:flex-[0_0_32%]"
                }`}
              >
                <div className="flex h-full flex-col rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <RatingBintang nilai={review.rating} ukuran={15} />
                    <MessageSquareQuote
                      className="h-4 w-4 shrink-0 text-primary/70"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-3 line-clamp-4 flex-1 text-sm leading-relaxed text-foreground">
                    “{review.komentar}”
                  </p>
                  <div className="mt-4 border-t border-border pt-3">
                    <p className="truncate text-xs font-semibold text-heading">
                      {review.namaPengulas}
                    </p>
                    <Link
                      href={`/buku/${review.bukuSlug}`}
                      className="mt-1 block truncate text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {review.bukuJudul}
                    </Link>
                    <time
                      dateTime={review.createdAt}
                      className="mt-1 block text-[11px] text-muted-foreground"
                    >
                      {new Date(review.createdAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        timeZone: "Asia/Jakarta",
                      })}
                    </time>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
