"use client";

import * as React from "react";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OpnameLastScan } from "@/types/opname";
import { cn } from "@/lib/utils";

interface OpnameStickyNotificationProps {
  lastScan: OpnameLastScan | null;
  lastError?: { title: string; detail: string } | null;
  onDismissError?: () => void;
  className?: string;
}

export function OpnameStickyNotification({
  lastScan,
  lastError,
  onDismissError,
  className,
}: OpnameStickyNotificationProps) {
  if (!lastScan && !lastError) return null;

  if (lastError) {
    return (
      <div
        role="alert"
        aria-live="assertive"
        className={cn(
          "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-2xl rounded-xl border border-danger-border bg-card/95 p-3.5 shadow-lg backdrop-blur-md",
          className
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger-fg">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-bold text-heading">{lastError.title}</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {lastError.detail}
              </p>
            </div>
          </div>
          {onDismissError && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onDismissError}
              className="shrink-0 h-8 px-2 text-xs"
            >
              Tutup
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (!lastScan) return null;

  const waktuTeks = new Date(lastScan.dipindai_pada).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-2xl rounded-xl border border-success-border bg-card/95 p-3.5 shadow-lg backdrop-blur-md",
        className
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success-bg text-success-fg">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-mono text-xs font-bold text-heading">
              {lastScan.kode_barcode}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                lastScan.kondisi === "tersedia"
                  ? "bg-success-bg text-success-fg"
                  : "bg-warning-bg text-warning-fg"
              )}
            >
              {lastScan.kondisi === "tersedia" ? "Tersedia" : "Rusak"}
            </span>
            <span className="text-[11px] text-muted-foreground">{waktuTeks}</span>
          </div>
          <p className="truncate text-xs font-semibold text-foreground">
            {lastScan.judul_buku}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            Dipindai oleh {lastScan.admin_nama}
          </p>
        </div>
      </div>
    </div>
  );
}
