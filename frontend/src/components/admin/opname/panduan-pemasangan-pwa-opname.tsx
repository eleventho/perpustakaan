"use client";

import {
  MoreVertical,
  Share,
  Smartphone,
  SquarePlus,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PlatformPemasanganPwa } from "@/lib/pwa";
import { Button } from "@/components/ui/button";

interface PanduanPemasanganPwaOpnameProps {
  terbuka: boolean;
  ubahStatusTerbuka: (terbuka: boolean) => void;
  platform: PlatformPemasanganPwa;
}

export function PanduanPemasanganPwaOpname({
  terbuka,
  ubahStatusTerbuka,
  platform,
}: PanduanPemasanganPwaOpnameProps) {
  return (
    <Dialog open={terbuka} onOpenChange={ubahStatusTerbuka}>
      <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Pasang BILIK untuk memindai</DialogTitle>
          <DialogDescription>
            Pemindai Stock Opname hanya aktif dari aplikasi BILIK yang terpasang
            di ponsel. Pemindaian tetap memerlukan koneksi internet.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {(platform === "android" || platform === "lainnya") && (
            <section className="space-y-2 rounded-lg border border-border bg-muted/50 p-3">
              <h3 className="flex items-center gap-2 font-semibold text-heading">
                <MoreVertical aria-hidden="true" className="h-4 w-4 text-primary" />
                Android
              </h3>
              <p className="text-muted-foreground">
                Buka BILIK di Chrome, pilih menu titik tiga, lalu pilih
                &quot;Instal aplikasi&quot; atau &quot;Tambahkan ke layar
                utama&quot;. Setelah itu, buka BILIK dari ikon di layar utama.
              </p>
            </section>
          )}

          {(platform === "iphone" || platform === "lainnya") && (
            <section className="space-y-2 rounded-lg border border-border bg-muted/50 p-3">
              <h3 className="flex items-center gap-2 font-semibold text-heading">
                <Share aria-hidden="true" className="h-4 w-4 text-primary" />
                iPhone
              </h3>
              <p className="text-muted-foreground">
                Buka BILIK di Safari, tekan tombol Bagikan, pilih
                &quot;Tambahkan ke Layar Utama&quot;, lalu buka BILIK dari ikon
                yang muncul.
              </p>
            </section>
          )}

          <p className="flex items-start gap-2 text-muted-foreground">
            <Smartphone
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            />
            <span>
              Masuk dengan akun admin, buka sesi yang berlangsung, lalu pindai
              barcode eksemplar. Data baru tercatat setelah server
              memverifikasinya.
            </span>
          </p>
          <p className="flex items-start gap-2 text-muted-foreground">
            <SquarePlus
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            />
            <span>
              Jika pilihan pemasangan tidak muncul, gunakan browser yang
              disebutkan di atas dan pastikan BILIK dibuka melalui HTTPS.
            </span>
          </p>
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => ubahStatusTerbuka(false)}
            className="min-h-11 w-full sm:w-auto"
          >
            Tutup panduan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
