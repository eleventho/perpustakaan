"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface OpnameCreateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting: boolean;
  onSubmit: (payload: { judul: string; kode_akses: string }) => Promise<void>;
}

export function OpnameCreateModal({
  open,
  onOpenChange,
  isSubmitting,
  onSubmit,
}: OpnameCreateModalProps) {
  const [judul, setJudul] = React.useState("");
  const [kodeAkses, setKodeAkses] = React.useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim() || !kodeAkses.trim() || isSubmitting) return;
    await onSubmit({ judul: judul.trim(), kode_akses: kodeAkses.trim() });
    setJudul("");
    setKodeAkses("");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) onOpenChange(nextOpen);
      }}
    >
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Buat Sesi Stock Opname</DialogTitle>
          <DialogDescription>
            Seluruh eksemplar aktif saat ini akan diambil sebagai snapshot pemeriksaan sesi.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="opname-judul" className="text-xs font-semibold text-heading block">
              Judul Sesi Stock Opname
            </label>
            <input
              id="opname-judul"
              type="text"
              required
              minLength={3}
              maxLength={120}
              className="w-full min-h-11 rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              disabled={isSubmitting}
              placeholder="Contoh: Opname Semester Ganjil 2026"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="opname-kode-akses" className="text-xs font-semibold text-heading block">
              Kode Akses Sesi
            </label>
            <input
              id="opname-kode-akses"
              type="password"
              required
              minLength={4}
              maxLength={32}
              autoComplete="new-password"
              value={kodeAkses}
              onChange={(e) => setKodeAkses(e.target.value)}
              disabled={isSubmitting}
              placeholder="Minimal 4 karakter (untuk tim admin)"
              className="w-full min-h-11 rounded-lg border border-border bg-background px-3 py-2.5 text-sm font-mono text-foreground placeholder:font-sans placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <p className="text-[11px] text-muted-foreground">
              Digunakan untuk memvalidasi admin lain yang bergabung melakukan pemindaian pada sesi ini.
            </p>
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
              type="submit"
              disabled={judul.trim().length < 3 || kodeAkses.trim().length < 4 || isSubmitting}
              loading={isSubmitting}
              loadingText="Membuat sesi..."
              className="min-h-[44px] font-semibold"
            >
              Mulai Sesi
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
