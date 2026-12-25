"use client";

import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BulkActionToolbarProps {
  count: number;
  noun: string;
  onExport: () => void;
  onClear: () => void;
  children?: React.ReactNode;
}

export function BulkActionToolbar({
  count,
  noun,
  onExport,
  onClear,
  children,
}: BulkActionToolbarProps) {
  return (
    <div
      className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-1.5"
      aria-live="polite"
    >
      <span className="text-xs font-medium text-muted-foreground">
        {count} {noun} dipilih
      </span>
      {count > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {children}
          <Button type="button" size="sm" variant="outline" onClick={onExport} className="h-8 gap-1.5">
            <Download className="h-3.5 w-3.5" />
            Ekspor CSV
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onClear} className="h-8 gap-1.5">
            <X className="h-3.5 w-3.5" />
            Batalkan
          </Button>
        </div>
      )}
    </div>
  );
}
