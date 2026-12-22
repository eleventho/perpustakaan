"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { OPNAME_STATUS_LABEL, KONDISI_ITEM_LABEL } from "@/lib/opname-validation";
import type { OpnameStatus } from "@/types/opname";
import { cn } from "@/lib/utils";

export function OpnameStatusBadge({
  status,
  className,
}: {
  status: OpnameStatus;
  className?: string;
}) {
  const styles: Record<OpnameStatus, string> = {
    berlangsung: "border-primary/30 bg-primary-soft text-primary",
    menunggu_konfirmasi: "border-warning-border bg-warning-bg text-warning-fg",
    dikonfirmasi: "border-success-border bg-success-bg text-success-fg",
    dibatalkan: "border-border bg-muted text-muted-foreground",
  };

  return (
    <Badge
      variant="outline"
      className={cn("whitespace-nowrap font-semibold", styles[status], className)}
    >
      {OPNAME_STATUS_LABEL[status]}
    </Badge>
  );
}

export function OpnameKondisiBadge({
  kondisi,
  className,
}: {
  kondisi: string | null;
  className?: string;
}) {
  if (!kondisi) {
    return (
      <span className={cn("text-xs text-muted-foreground", className)}>-</span>
    );
  }

  const label = KONDISI_ITEM_LABEL[kondisi] ?? kondisi;
  const styles: Record<string, string> = {
    tersedia: "border-success-border bg-success-bg text-success-fg",
    cocok: "border-success-border bg-success-bg text-success-fg",
    rusak: "border-warning-border bg-warning-bg text-warning-fg",
    hilang: "border-danger-border bg-danger-bg text-danger-fg",
    direservasi: "border-primary/30 bg-primary-soft text-primary",
    dipinjam: "border-border bg-muted text-foreground",
  };

  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap text-[11px] font-semibold",
        styles[kondisi] ?? "border-border bg-muted text-muted-foreground",
        className
      )}
    >
      {label}
    </Badge>
  );
}
