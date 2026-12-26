"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type JenisPenolakan = "antrean" | "pengajuan";

interface DialogPenolakanReservasiProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jenis: JenisPenolakan;
  jumlah: number;
  namaWarga?: string;
  judulBuku?: string;
  kode?: string;
  onConfirm: (alasan: string) => Promise<boolean>;
}

export function DialogPenolakanReservasi({
  open,
  onOpenChange,
  jenis,
  jumlah,
  namaWarga,
  judulBuku,
  kode,
  onConfirm,
}: DialogPenolakanReservasiProps) {
  const idAlasan = React.useId();
  const idBantuan = React.useId();
  const [alasan, setAlasan] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const adalahAntrean = jenis === "antrean";
  const judulDialog = adalahAntrean ? "Tolak antrean buku?" : "Tolak pengajuan peminjaman?";

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const alasanBersih = alasan.trim();
    if (alasanBersih.length < 3) {
      setError("Alasan penolakan harus terdiri dari minimal 3 karakter.");
      return;
    }

    setIsSubmitting(true);
    try {
      const selesai = await onConfirm(alasanBersih);
      if (selesai) {
        setAlasan("");
        setError(null);
        onOpenChange(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) {
          if (!nextOpen) {
            setAlasan("");
            setError(null);
          }
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{judulDialog}</DialogTitle>
          <DialogDescription>
            {jumlah > 1
              ? `Alasan ini dicatat untuk ${jumlah} item. Warga terkait akan menerima pemberitahuan di aplikasi.`
              : `Penolakan ini akan tercatat pada ${adalahAntrean ? "antrean" : "pengajuan"} dan warga akan menerima pemberitahuan di aplikasi.`}
          </DialogDescription>
        </DialogHeader>

        {jumlah === 1 && (namaWarga || judulBuku || kode) && (
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
            {namaWarga && <p className="font-semibold text-foreground">{namaWarga}</p>}
            {judulBuku && <p className="text-muted-foreground">{judulBuku}</p>}
            {kode && <p className="font-mono text-xs text-muted-foreground">{kode}</p>}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor={idAlasan} className="text-sm font-medium text-foreground">
              Alasan penolakan <span aria-hidden="true">*</span>
            </label>
            <textarea
              id={idAlasan}
              name="alasan"
              value={alasan}
              onChange={(event) => {
                setAlasan(event.target.value);
                if (event.target.value.trim().length >= 3) setError(null);
              }}
              required
              minLength={3}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${idBantuan} ${idAlasan}-error` : idBantuan}
              autoFocus
              rows={3}
              className="min-h-24 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <p id={idBantuan} className="text-xs text-muted-foreground">
              Alasan minimal 3 karakter dan akan disimpan pada riwayat reservasi.
            </p>
            {error && (
              <p id={`${idAlasan}-error`} role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
              className="min-h-11"
            >
              Batal
            </Button>
            <Button type="submit" variant="destructive" disabled={isSubmitting} className="min-h-11">
              {isSubmitting ? "Memproses..." : "Ya, tolak"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
