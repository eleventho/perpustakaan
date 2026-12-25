"use client";

import * as React from "react";
import { aplikasiPwaMandiri } from "@/lib/pwa";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";

interface PeristiwaPemasanganTertunda extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface NavigatorDenganPemasangan extends Navigator {
  install?: () => Promise<void>;
}

type StatusPemasangan =
  "terpasang" | "ditolak" | "navigator" | "peristiwa" | "tidak_tersedia";

const KUNCI_PILIHAN_PEMASANGAN = "bilik:pemasangan-pwa:v1";
const ACARA_STATUS_PEMASANGAN = "bilik:pwa-install-state";

let peristiwaPemasanganTertunda: PeristiwaPemasanganTertunda | null = null;
let aplikasiSudahTerpasang = false;
let pilihanSementara: string | null = null;
let gagalBacaPreferensiSudahDicatat = false;

function ambilFungsiPemasangan(): (() => Promise<void>) | null {
  if (
    typeof window === "undefined" ||
    !window.isSecureContext ||
    typeof Navigator === "undefined"
  ) {
    return null;
  }

  const prototipe = Navigator.prototype as NavigatorDenganPemasangan;
  if (typeof prototipe.install !== "function") return null;

  const pemasangan = (navigator as NavigatorDenganPemasangan).install;
  return typeof pemasangan === "function" ? pemasangan.bind(navigator) : null;
}

function ambilPilihanPemasangan(): string | null {
  try {
    return (
      window.localStorage.getItem(KUNCI_PILIHAN_PEMASANGAN) ?? pilihanSementara
    );
  } catch (error) {
    if (!gagalBacaPreferensiSudahDicatat) {
      console.error("Preferensi prompt pemasangan gagal dibaca.", error);
      gagalBacaPreferensiSudahDicatat = true;
    }
    return pilihanSementara;
  }
}

function simpanPilihanPemasangan(pilihan: string): void {
  pilihanSementara = pilihan;
  try {
    window.localStorage.setItem(KUNCI_PILIHAN_PEMASANGAN, pilihan);
  } catch (error) {
    console.error("Preferensi prompt pemasangan gagal disimpan.", error);
  }
  window.dispatchEvent(new Event(ACARA_STATUS_PEMASANGAN));
}

function ambilStatusPemasangan(): StatusPemasangan {
  if (typeof window === "undefined" || !window.isSecureContext) {
    return "tidak_tersedia";
  }
  if (aplikasiSudahTerpasang || aplikasiPwaMandiri()) return "terpasang";
  if (ambilPilihanPemasangan() !== null) return "ditolak";
  if (ambilFungsiPemasangan()) return "navigator";
  if (peristiwaPemasanganTertunda) return "peristiwa";
  return "tidak_tersedia";
}

function berlanggananStatusPemasangan(pemberitahu: () => void): () => void {
  if (typeof window === "undefined" || !window.isSecureContext) {
    return () => {};
  }

  const tanganiPemasanganTersedia = (event: Event) => {
    const peristiwa = event as PeristiwaPemasanganTertunda;
    if (typeof peristiwa.prompt !== "function" || !peristiwa.userChoice) {
      return;
    }

    event.preventDefault();
    peristiwaPemasanganTertunda = peristiwa;
    pemberitahu();
  };
  const tanganiAplikasiTerpasang = () => {
    aplikasiSudahTerpasang = true;
    peristiwaPemasanganTertunda = null;
    simpanPilihanPemasangan("terpasang");
  };
  const mediaMandiri = window.matchMedia("(display-mode: standalone)");

  window.addEventListener("beforeinstallprompt", tanganiPemasanganTersedia);
  window.addEventListener("appinstalled", tanganiAplikasiTerpasang);
  window.addEventListener("storage", pemberitahu);
  window.addEventListener(ACARA_STATUS_PEMASANGAN, pemberitahu);
  mediaMandiri.addEventListener("change", pemberitahu);

  return () => {
    window.removeEventListener(
      "beforeinstallprompt",
      tanganiPemasanganTersedia
    );
    window.removeEventListener("appinstalled", tanganiAplikasiTerpasang);
    window.removeEventListener("storage", pemberitahu);
    window.removeEventListener(ACARA_STATUS_PEMASANGAN, pemberitahu);
    mediaMandiri.removeEventListener("change", pemberitahu);
  };
}

function adalahPembatalanPemasangan(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

export function PromptPemasangan() {
  const statusPemasangan = React.useSyncExternalStore(
    berlanggananStatusPemasangan,
    ambilStatusPemasangan,
    () => "tidak_tersedia"
  );
  const pesanStatusRef = React.useRef<HTMLParagraphElement>(null);
  const [dialogHasilTerbuka, setDialogHasilTerbuka] = React.useState(false);
  const [sedangMemasang, setSedangMemasang] = React.useState(false);
  const [pesanStatus, setPesanStatus] = React.useState("");
  const pemasanganTersedia =
    statusPemasangan === "navigator" || statusPemasangan === "peristiwa";
  const dialogTerbuka =
    statusPemasangan === "navigator" ||
    statusPemasangan === "peristiwa" ||
    dialogHasilTerbuka;

  const tutupDialog = () => {
    simpanPilihanPemasangan("ditunda");
    setDialogHasilTerbuka(false);
  };

  const pasangAplikasi = async () => {
    if (sedangMemasang) return;

    setSedangMemasang(true);
    setPesanStatus("");

    if (statusPemasangan === "navigator") {
      const fungsiPemasangan = ambilFungsiPemasangan();
      if (!fungsiPemasangan) {
        setDialogHasilTerbuka(true);
        setPesanStatus("Pemasangan tidak dapat dimulai. Coba lagi nanti.");
        setSedangMemasang(false);
        return;
      }

      try {
        await fungsiPemasangan();
        pesanStatusRef.current?.focus();
        simpanPilihanPemasangan("terpasang");
        setDialogHasilTerbuka(false);
      } catch (error) {
        if (adalahPembatalanPemasangan(error)) {
          setPesanStatus("Pemasangan dibatalkan. Kamu bisa mencoba lagi.");
        } else {
          console.error("Pemasangan aplikasi BILIK gagal.", error);
          setPesanStatus("Pemasangan tidak dapat dimulai. Coba lagi nanti.");
        }
      } finally {
        setSedangMemasang(false);
      }
      return;
    }

    const peristiwa = peristiwaPemasanganTertunda;
    if (!peristiwa) {
      setDialogHasilTerbuka(true);
      setPesanStatus("Pemasangan tidak tersedia di browser ini.");
      setSedangMemasang(false);
      return;
    }

    try {
      const permintaanPrompt = peristiwa.prompt();
      peristiwaPemasanganTertunda = null;
      setDialogHasilTerbuka(true);
      setPesanStatus("Menunggu persetujuan pemasangan...");
      pesanStatusRef.current?.focus();
      window.dispatchEvent(new Event(ACARA_STATUS_PEMASANGAN));

      await permintaanPrompt;
      const { outcome } = await peristiwa.userChoice;
      pesanStatusRef.current?.focus();

      if (outcome === "accepted") {
        simpanPilihanPemasangan("terpasang");
        setDialogHasilTerbuka(false);
      } else {
        setPesanStatus("Pemasangan dibatalkan.");
      }
    } catch (error) {
      peristiwaPemasanganTertunda = null;
      pesanStatusRef.current?.focus();
      window.dispatchEvent(new Event(ACARA_STATUS_PEMASANGAN));
      setDialogHasilTerbuka(true);
      if (adalahPembatalanPemasangan(error)) {
        setPesanStatus("Pemasangan dibatalkan.");
      } else {
        console.error("Pemasangan aplikasi BILIK gagal.", error);
        setPesanStatus("Pemasangan tidak dapat dimulai. Coba lagi nanti.");
      }
    } finally {
      setSedangMemasang(false);
    }
  };

  return (
    <Dialog
      open={dialogTerbuka}
      onOpenChange={(terbuka) => {
        if (!terbuka) tutupDialog();
      }}
    >
      <DialogContent showCloseButton={false}>
        <div className="space-y-2">
          <DialogTitle>Pasang aplikasi BILIK</DialogTitle>
          <DialogDescription>
            Buka BILIK lebih mudah dari layar utama perangkat.
          </DialogDescription>
        </div>
        <p
          ref={pesanStatusRef}
          role="status"
          aria-live="polite"
          tabIndex={-1}
          className="text-muted-foreground focus-visible:ring-ring text-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          {pesanStatus}
        </p>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={tutupDialog}
            className="min-h-11"
          >
            Tolak
          </Button>
          {pemasanganTersedia && (
            <Button
              type="button"
              onClick={() => void pasangAplikasi()}
              aria-disabled={sedangMemasang}
              aria-busy={sedangMemasang}
              className="min-h-11 aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              {sedangMemasang ? "Menyiapkan..." : "Pasang"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
