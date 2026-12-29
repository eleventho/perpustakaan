import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface RatingBintangProps {
  nilai: number;
  ukuran?: number;
  className?: string;
}

export function RatingBintang({ nilai, ukuran = 16, className }: RatingBintangProps) {
  const rating = Number.isFinite(nilai) ? Math.min(5, Math.max(0, nilai)) : 0;
  const label = rating.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  return (
    <span
      role="img"
      aria-label={`Rating ${label} dari 5`}
      className={cn("inline-flex items-center gap-0.5", className)}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const isi = Math.min(1, Math.max(0, rating - index));
        return (
          <span
            key={index}
            aria-hidden="true"
            className="relative inline-block shrink-0"
            style={{ width: ukuran, height: ukuran }}
          >
            <Star className="absolute inset-0 h-full w-full fill-muted text-muted-foreground/30" />
            <Star
              className="absolute inset-0 h-full w-full fill-amber-400 text-amber-500"
              style={{ clipPath: `inset(0 ${(1 - isi) * 100}% 0 0)` }}
            />
          </span>
        );
      })}
    </span>
  );
}
