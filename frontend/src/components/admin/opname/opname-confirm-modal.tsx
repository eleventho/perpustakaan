"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { OpnameSesiSummary } from "@/types/opname";

interface OpnameConfirmModalProps {
  sesi: OpnameSesiSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting: boolean;
  onConfirm: (kodeAkses: string, pesanCommit?: string) => Promise<void>;
}

export function OpnameConfirmModal({
  sesi,
  open,
  onOpenChange,
  isSubmitting,
  onConfirm,
}: OpnameConfirmModalProps) {
  const [pesanCommit, setPesanCommit] = React.useState("");
  const [kodeAkses, setKodeAkses] = React.useState("");

  if (!sesi) return null;

  const { ringkasan } = sesi;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) {
          if (!nextOpen) setKodeAkses("");
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent showCloseButton={false} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Konfirmasi Hasil Stock Opname</DialogTitle>
          <DialogDescription>
            {sesi.judul} ({sesi.kode_sesi})
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-center">
              <span className="block text-[11px] text-muted-foreground">Total</span>
              <span className="text-lg font-bold text-heading">
                {ringkasan.total_eksemplar}
              </span>
            </div>
            <div className="rounded-lg border border-border bg-card p-3 text-center">
              <span className="block text-[11px] text-muted-foreground">Tersedia</span>
              <span className="text-lg font-bold text-heading">
                {ringkasan.total_tersedia}
              </span>
            </div>
            <div className="rounded-lg border border-border bg-card p-3 text-center">
              <span className="block text-[11px] text-muted-foreground">Rusak</span>
              <span className="text-lg font-bold text-heading">
                {ringkasan.total_rusak}
              </span>
            </div>
            <div className="rounded-lg border border-border bg-card p-3 text-center">
              <span className="block text-[11px] text-muted-foreground">Hilang</span>
              <span className="text-lg font-bold text-heading">
                {ringkasan.total_hilang}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/50 p-3 text-xs text-foreground">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
            <div className="space-y-1">
              <p className="font-semibold">
                {ringkasan.jumlah_perubahan_status} eksemplar akan mengalami perubahan status inventaris.
              </p>
              <p className="leading-relaxed">
                Tindakan konfirmasi akan menerapkan seluruh hasil Stock Opname ke inventaris utama secara permanen dalam satu transaksi database.
              </p>
            </div>
          </div>

          {sesi.punya_kode_akses && (
            <div className="space-y-1.5">
              <label htmlFor="opname-confirm-code" className="text-xs font-semibold text-heading block">
                Kode Akses Sesi
              </label>
              <input
                id="opname-confirm-code"
                type="password"
                autoComplete="current-password"
                minLength={4}
                maxLength={32}
                required
                value={kodeAkses}
                onChange={(event) => setKodeAkses(event.target.value)}
                disabled={isSubmitting}
                className="w-full min-h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="opname-confirm-note" className="text-xs font-semibold text-heading block">
              Catatan Konfirmasi (Opsional)
            </label>
            <textarea
              id="opname-confirm-note"
              rows={2}
              maxLength={300}
              value={pesanCommit}
              onChange={(e) => setPesanCommit(e.target.value)}
              disabled={isSubmitting}
              placeholder="Contoh: Telah diverifikasi bersama tim perpustakaan sebelum perpulangan."
              className="w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className="min-h-[44px]"
          >
            Batal
          </Button>
          <Button
            type="button"
            disabled={
              isSubmitting ||
              (sesi.punya_kode_akses && kodeAkses.trim().length < 4)
            }
            loading={isSubmitting}
            loadingText="Menerapkan..."
            onClick={() => onConfirm(kodeAkses.trim(), pesanCommit.trim() || undefined)}
            className="min-h-[44px] font-semibold"
          >
            Ya, Konfirmasi &amp; Terapkan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
