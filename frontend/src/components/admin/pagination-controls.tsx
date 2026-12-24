import { Button } from "@/components/ui/button";

interface PaginationControlsProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  itemCount: number;
  label: string;
  onPageChange: (page: number) => void;
}

export function PaginationControls({
  page,
  totalPages,
  total,
  limit,
  itemCount,
  label,
  onPageChange,
}: PaginationControlsProps) {
  if (totalPages <= 1) return null;

  const firstItem = (page - 1) * limit + 1;
  const lastItem = Math.min(firstItem + itemCount - 1, total);

  return (
    <nav
      aria-label={label}
      className="flex flex-col gap-3 pt-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
    >
      <p aria-live="polite">
        Menampilkan {firstItem}-{lastItem} dari {total}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 min-w-11"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          Sebelumnya
        </Button>
        <span className="whitespace-nowrap" aria-current="page">
          Halaman {page} dari {totalPages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 min-w-11"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        >
          Berikutnya
        </Button>
      </div>
    </nav>
  );
}
