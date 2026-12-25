"use client";

import * as React from "react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";

export type StatusNotifikasiPerangkat =
  | "memeriksa"
  | "aktif"
  | "siap"
  | "belum_masuk"
  | "belum_dipasang"
  | "tidak_didukung"
  | "izin_diblokir"
  | "belum_dikonfigurasi"
  | "gagal";

interface NotifikasiPerangkatContextValue {
  status: StatusNotifikasiPerangkat;
  pesan: string;
  sedangMemproses: boolean;
  dialogTerbuka: boolean;
  bukaDialog: () => void;
  tutupDialog: () => void;
  aktifkan: () => Promise<void>;
  matikan: () => Promise<void>;
}

interface KeadaanNotifikasiPerangkat {
  penggunaId: string | null;
  status: StatusNotifikasiPerangkat;
  pesan: string;
}

const NotifikasiPerangkatContext =
  React.createContext<NotifikasiPerangkatContextValue | null>(null);

function aplikasiTerpasang(): boolean {
  if (typeof window === "undefined") return false;
  const navigatorDenganStandalone = window.navigator as Navigator & {
    standalone?: boolean;
  };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    navigatorDenganStandalone.standalone === true
  );
}

function ubahKunciVapid(kunci: string): ArrayBuffer {
  const base64 = kunci.replace(/-/g, "+").replace(/_/g, "/");
  const biner = window.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  const buffer = new ArrayBuffer(biner.length);
  const byte = new Uint8Array(buffer);
  for (let indeks = 0; indeks < biner.length; indeks += 1) {
    byte[indeks] = biner.charCodeAt(indeks);
  }
  return buffer;
}

function ambilPilihanPrompt(penggunaId: string): string | null {
  try {
    return window.localStorage.getItem(`bilik:notifikasi-perangkat:${penggunaId}`);
  } catch {
    return null;
  }
}

function simpanPilihanPrompt(penggunaId: string, pilihan: string): void {
  try {
    window.localStorage.setItem(
      `bilik:notifikasi-perangkat:${penggunaId}`,
      pilihan
    );
  } catch (error) {
    console.error("Preferensi prompt notifikasi perangkat gagal disimpan.", error);
  }
}

async function kirimLanggananPerangkat(
  langganan: PushSubscription
): Promise<void> {
  const data = langganan.toJSON();
  const kunci_p256dh = data.keys?.p256dh;
  const kunci_auth = data.keys?.auth;
  if (!kunci_p256dh || !kunci_auth) {
    throw new Error("Kunci langganan perangkat tidak lengkap.");
  }

  const respons = await fetch("/api/v1/notifikasi/perangkat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      alamat_endpoint: langganan.endpoint,
      kunci_p256dh,
      kunci_auth,
    }),
  });
  if (!respons.ok) {
    throw new Error("Server menolak pendaftaran notifikasi perangkat.");
  }
}

export function NotifikasiPerangkatProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const penggunaId = user?.id ?? null;
  const pendaftaranRef = React.useRef<ServiceWorkerRegistration | null>(null);
  const kunciPublikRef = React.useRef<string | null>(null);
  const [keadaan, setKeadaan] = React.useState<KeadaanNotifikasiPerangkat>({
    penggunaId: null,
    status: "memeriksa",
    pesan: "Memeriksa dukungan notifikasi perangkat...",
  });
  const [sedangMemproses, setSedangMemproses] = React.useState(false);
  const [penggunaDialog, setPenggunaDialog] = React.useState<string | null>(null);
  const dialogTerbuka = Boolean(penggunaId && penggunaDialog === penggunaId);
  const statusLangganan =
    keadaan.penggunaId === penggunaId ? keadaan.status : "memeriksa";
  const pesanLangganan =
    keadaan.penggunaId === penggunaId
      ? keadaan.pesan
      : "Memeriksa dukungan notifikasi perangkat...";
  const ubahStatus = React.useCallback(
    (statusBaru: StatusNotifikasiPerangkat, pesanBaru: string) => {
      setKeadaan({ penggunaId, status: statusBaru, pesan: pesanBaru });
    },
    [penggunaId]
  );
  const status =
    !penggunaId
      ? "belum_masuk"
      : typeof window !== "undefined" && !aplikasiTerpasang()
        ? "belum_dipasang"
        : typeof window !== "undefined" &&
            (typeof window.Notification === "undefined" ||
              !("serviceWorker" in navigator) ||
              !("PushManager" in window))
          ? "tidak_didukung"
          : statusLangganan;
  const pesan =
    status === "belum_masuk"
      ? "Masuk untuk mengatur notifikasi pada perangkat ini."
      : status === "belum_dipasang"
        ? "Pasang BILIK dan buka dari ikon aplikasi untuk menerima notifikasi."
        : status === "tidak_didukung"
          ? "Browser atau perangkat ini belum mendukung notifikasi aplikasi."
          : pesanLangganan;

  React.useEffect(() => {
    if (!penggunaId) {
      pendaftaranRef.current = null;
      kunciPublikRef.current = null;
      return;
    }

    if (!aplikasiTerpasang()) return;

    if (
      typeof window.Notification === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }

    let dibatalkan = false;
    const siapkanNotifikasi = async () => {
      try {
        const respons = await fetch("/api/v1/notifikasi/perangkat", {
          cache: "no-store",
        });
        if (!respons.ok) {
          throw new Error("Gagal memeriksa konfigurasi notifikasi perangkat.");
        }
        const json = await respons.json();
        const kunciPublik = json?.data?.kunci_publik;
        if (json?.data?.tersedia !== true || typeof kunciPublik !== "string") {
          if (!dibatalkan) {
            ubahStatus(
              "belum_dikonfigurasi",
              "Notifikasi perangkat belum dikonfigurasi oleh pengelola."
            );
          }
          return;
        }

        const pendaftaran = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
        });
        const siap = await navigator.serviceWorker.ready;
        if (dibatalkan) return;

        pendaftaranRef.current = siap ?? pendaftaran;
        kunciPublikRef.current = kunciPublik;
        const langganan = await pendaftaranRef.current.pushManager.getSubscription();
        if (langganan) {
          await kirimLanggananPerangkat(langganan);
          if (!dibatalkan) {
            ubahStatus("aktif", "Notifikasi aktif pada perangkat ini.");
            simpanPilihanPrompt(penggunaId, "aktif");
          }
          return;
        }

        if (window.Notification.permission === "denied") {
          ubahStatus(
            "izin_diblokir",
            "Izin notifikasi diblokir pada pengaturan perangkat atau browser."
          );
          return;
        }

        ubahStatus("siap", "Notifikasi perangkat belum diaktifkan.");
        if (
          window.Notification.permission === "default" &&
          !ambilPilihanPrompt(penggunaId)
        ) {
          setPenggunaDialog(penggunaId);
        }
      } catch (error) {
        if (dibatalkan) return;
        console.error("Persiapan notifikasi perangkat gagal.", error);
        ubahStatus("gagal", "Notifikasi gagal disiapkan. Coba muat ulang aplikasi.");
      }
    };

    void siapkanNotifikasi();
    return () => {
      dibatalkan = true;
    };
  }, [penggunaId, ubahStatus]);

  const tutupDialog = React.useCallback(() => {
    setPenggunaDialog(null);
    if (penggunaId && status !== "aktif") {
      simpanPilihanPrompt(penggunaId, "ditunda");
    }
  }, [penggunaId, status]);

  const aktifkan = React.useCallback(async () => {
    if (!penggunaId) return;
    if (!aplikasiTerpasang()) {
      return;
    }
    if (
      typeof window.Notification === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }

    setSedangMemproses(true);
    try {
      const izin = await window.Notification.requestPermission();
      if (izin !== "granted") {
        ubahStatus(
          izin === "denied" ? "izin_diblokir" : "siap",
          izin === "denied"
            ? "Izin notifikasi diblokir. Ubah izin BILIK di pengaturan perangkat."
            : "Izin notifikasi belum diberikan."
        );
        return;
      }

      const kunciPublik = kunciPublikRef.current;
      if (!kunciPublik) {
        throw new Error("Kunci publik notifikasi belum tersedia.");
      }
      const pendaftaran =
        pendaftaranRef.current ??
        (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
      pendaftaranRef.current = pendaftaran;
      const langganan =
        (await pendaftaran.pushManager.getSubscription()) ??
        (await pendaftaran.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: ubahKunciVapid(kunciPublik),
        }));
      await kirimLanggananPerangkat(langganan);
      ubahStatus("aktif", "Notifikasi aktif pada perangkat ini.");
      simpanPilihanPrompt(penggunaId, "aktif");
      setPenggunaDialog(null);
    } catch (error) {
      console.error("Aktivasi notifikasi perangkat gagal.", error);
      ubahStatus("gagal", "Notifikasi gagal diaktifkan. Coba lagi.");
    } finally {
      setSedangMemproses(false);
    }
  }, [penggunaId, ubahStatus]);

  const matikan = React.useCallback(async () => {
    if (!penggunaId) return;
    setSedangMemproses(true);
    try {
      const langganan =
        await pendaftaranRef.current?.pushManager.getSubscription();
      if (langganan) {
        const respons = await fetch("/api/v1/notifikasi/perangkat", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ alamat_endpoint: langganan.endpoint }),
        });
        if (!respons.ok) {
          throw new Error("Server gagal menghapus langganan perangkat.");
        }
        await langganan.unsubscribe();
      }

      ubahStatus("siap", "Notifikasi perangkat dimatikan.");
      simpanPilihanPrompt(penggunaId, "ditunda");
    } catch (error) {
      console.error("Penonaktifan notifikasi perangkat gagal.", error);
      ubahStatus("gagal", "Notifikasi gagal dimatikan. Coba lagi.");
    } finally {
      setSedangMemproses(false);
    }
  }, [penggunaId, ubahStatus]);

  const bukaDialog = React.useCallback(() => {
    if (penggunaId) setPenggunaDialog(penggunaId);
  }, [penggunaId]);

  const value = React.useMemo(
    () => ({
      status,
      pesan,
      sedangMemproses,
      dialogTerbuka,
      bukaDialog,
      tutupDialog,
      aktifkan,
      matikan,
    }),
    [
      status,
      pesan,
      sedangMemproses,
      dialogTerbuka,
      bukaDialog,
      tutupDialog,
      aktifkan,
      matikan,
    ]
  );

  return (
    <NotifikasiPerangkatContext.Provider value={value}>
      {children}
      <Dialog
        open={dialogTerbuka}
        onOpenChange={(terbuka) => {
          if (terbuka && penggunaId) setPenggunaDialog(penggunaId);
          else tutupDialog();
        }}
      >
        <DialogContent>
          <div className="space-y-2">
            <DialogTitle>Notifikasi BILIK</DialogTitle>
            <DialogDescription>
              {status === "belum_dipasang"
                ? "Pasang BILIK ke layar utama, lalu buka dari ikon aplikasi untuk menerima pembaruan saat aplikasi tidak terbuka."
                : status === "izin_diblokir"
                  ? pesan
                  : status === "tidak_didukung"
                    ? pesan
                    : status === "belum_dikonfigurasi"
                      ? pesan
                      : "Terima pembaruan penting saat BILIK berjalan di latar belakang atau tertutup."}
            </DialogDescription>
          </div>
          <p aria-live="polite" className="text-xs text-muted-foreground">
            {pesan}
          </p>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={tutupDialog}
              disabled={sedangMemproses}
              className="min-h-11"
            >
              Nanti
            </Button>
            <Button
              type="button"
              onClick={() => void aktifkan()}
              loading={sedangMemproses}
              loadingText="Mengaktifkan..."
              className="min-h-11"
              disabled={
                status === "belum_dipasang" ||
                status === "tidak_didukung" ||
                status === "izin_diblokir" ||
                status === "belum_dikonfigurasi" ||
                status === "belum_masuk"
              }
            >
              Izinkan notifikasi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </NotifikasiPerangkatContext.Provider>
  );
}

export function useNotifikasiPerangkat() {
  const konteks = React.useContext(NotifikasiPerangkatContext);
  if (!konteks) {
    throw new Error(
      "useNotifikasiPerangkat harus digunakan di dalam NotifikasiPerangkatProvider"
    );
  }
  return konteks;
}
