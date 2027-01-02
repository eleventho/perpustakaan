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
import {
  izinNotifikasiAwalPerluDitampilkan,
  izinPerangkatAwalPerluDitampilkan,
  perangkatPonselAtauTablet,
} from "@/lib/pwa";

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

type ModeDialogNotifikasi = "notifikasi" | "izin_awal";
type StatusIzinAwal =
  | "siap"
  | "meminta"
  | "aktif"
  | "ditolak"
  | "tidak_didukung"
  | "gagal";

const NotifikasiPerangkatContext =
  React.createContext<NotifikasiPerangkatContextValue | null>(null);

const KUNCI_PROMPT_IZIN_AWAL = "bilik:izin-perangkat:v1";
const KUNCI_PROMPT_NOTIFIKASI_AWAL = "bilik:izin-notifikasi-awal:v1";
const ACARA_PROMPT_IZIN_AWAL = "bilik:izin-perangkat:berubah";
let gagalBacaPreferensiIzinSudahDicatat = false;

function berlanggananTanpaPerubahan(): () => void {
  return () => {};
}

function berlanggananPromptIzinAwal(
  pemberitahu: () => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const modeMandiri = window.matchMedia("(display-mode: standalone)");
  window.addEventListener("storage", pemberitahu);
  window.addEventListener(ACARA_PROMPT_IZIN_AWAL, pemberitahu);
  modeMandiri.addEventListener("change", pemberitahu);

  return () => {
    window.removeEventListener("storage", pemberitahu);
    window.removeEventListener(ACARA_PROMPT_IZIN_AWAL, pemberitahu);
    modeMandiri.removeEventListener("change", pemberitahu);
  };
}

function dukunganKameraTersedia(): boolean {
  if (typeof window === "undefined" || !window.isSecureContext) return false;
  const mediaDevices = navigator.mediaDevices;
  return Boolean(mediaDevices && "getUserMedia" in mediaDevices);
}

function dukunganIzinNotifikasiTersedia(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    typeof window.Notification !== "undefined"
  );
}

function perangkatPonselAtauTabletSaatIni(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  return perangkatPonselAtauTablet(
    navigator.userAgent,
    navigator.platform,
    navigator.maxTouchPoints
  );
}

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

function ambilPilihanPromptIzinAwal(penggunaId: string): string | null {
  try {
    return window.localStorage.getItem(
      `${KUNCI_PROMPT_IZIN_AWAL}:${penggunaId}`
    );
  } catch (error) {
    if (!gagalBacaPreferensiIzinSudahDicatat) {
      console.error("Preferensi izin perangkat gagal dibaca.", error);
      gagalBacaPreferensiIzinSudahDicatat = true;
    }
    return null;
  }
}

function ambilPilihanPromptNotifikasiAwal(): string | null {
  try {
    return window.localStorage.getItem(KUNCI_PROMPT_NOTIFIKASI_AWAL);
  } catch (error) {
    if (!gagalBacaPreferensiIzinSudahDicatat) {
      console.error("Preferensi izin perangkat gagal dibaca.", error);
      gagalBacaPreferensiIzinSudahDicatat = true;
    }
    return null;
  }
}

function simpanPilihanPromptIzinAwal(
  penggunaId: string,
  pilihan: string
): void {
  try {
    window.localStorage.setItem(
      `${KUNCI_PROMPT_IZIN_AWAL}:${penggunaId}`,
      pilihan
    );
  } catch (error) {
    console.error("Preferensi izin perangkat gagal disimpan.", error);
  } finally {
    window.dispatchEvent(new Event(ACARA_PROMPT_IZIN_AWAL));
  }
}

function simpanPilihanPromptNotifikasiAwal(pilihan: string): void {
  try {
    window.localStorage.setItem(KUNCI_PROMPT_NOTIFIKASI_AWAL, pilihan);
  } catch (error) {
    console.error("Preferensi izin notifikasi awal gagal disimpan.", error);
  } finally {
    window.dispatchEvent(new Event(ACARA_PROMPT_IZIN_AWAL));
  }
}

function namaKesalahan(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    typeof error.name === "string"
  ) {
    return error.name;
  }
  return "";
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

function ambilPilihanPrompt(penggunaId: string): string | null {
  try {
    return window.localStorage.getItem(`bilik:notifikasi-perangkat:${penggunaId}`);
  } catch (error) {
    console.error("Preferensi prompt notifikasi perangkat gagal dibaca.", error);
    return null;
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
  const promptIzinNotifikasiAwalPerluDitampilkan =
    React.useSyncExternalStore(
      berlanggananPromptIzinAwal,
      () =>
        typeof window !== "undefined" &&
        izinNotifikasiAwalPerluDitampilkan(
          aplikasiTerpasang(),
          Boolean(ambilPilihanPromptNotifikasiAwal())
        ),
      () => false
    );
  const adminAktif =
    user?.konteks_peran_aktif === "admin" ||
    user?.konteks_peran_aktif === "admin_master";
  const tampilkanIzinKamera =
    adminAktif && perangkatPonselAtauTabletSaatIni();
  const promptKameraAwalPerluDitampilkan =
    React.useSyncExternalStore(
      berlanggananPromptIzinAwal,
      () =>
        typeof window !== "undefined" &&
        izinPerangkatAwalPerluDitampilkan(
          Boolean(penggunaId),
          aplikasiTerpasang(),
          Boolean(penggunaId && ambilPilihanPromptIzinAwal(penggunaId))
        ) &&
        tampilkanIzinKamera,
      () => false
    );
  const promptIzinAwalPerluDitampilkan =
    promptIzinNotifikasiAwalPerluDitampilkan ||
    promptKameraAwalPerluDitampilkan;
  const modeDialog: ModeDialogNotifikasi = promptIzinAwalPerluDitampilkan
    ? "izin_awal"
    : "notifikasi";
  const [statusIzinNotifikasiAwal, setStatusIzinNotifikasiAwal] =
    React.useState<StatusIzinAwal>("siap");
  const [pesanIzinNotifikasiAwal, setPesanIzinNotifikasiAwal] =
    React.useState("Izin notifikasi belum diminta.");
  const [sedangMemintaIzinNotifikasiAwal, setSedangMemintaIzinNotifikasiAwal] =
    React.useState(false);
  const dukunganKamera = React.useSyncExternalStore(
    berlanggananTanpaPerubahan,
    () => tampilkanIzinKamera && dukunganKameraTersedia(),
    () => false
  );
  const dukunganIzinNotifikasiAwal = React.useSyncExternalStore(
    berlanggananTanpaPerubahan,
    dukunganIzinNotifikasiTersedia,
    () => false
  );
  const [statusKameraPermintaan, setStatusKameraPermintaan] =
    React.useState<StatusIzinAwal>("siap");
  const [pesanKameraPermintaan, setPesanKameraPermintaan] = React.useState(
    "Izin kamera belum diminta."
  );
  const [sedangMemintaKamera, setSedangMemintaKamera] = React.useState(false);
  const statusKamera = dukunganKamera
    ? statusKameraPermintaan
    : "tidak_didukung";
  const pesanKamera = dukunganKamera
    ? pesanKameraPermintaan
    : "Kamera memerlukan HTTPS dan browser yang mendukung akses kamera.";
  const dialogTerbuka =
    promptIzinAwalPerluDitampilkan ||
    Boolean(penggunaId && penggunaDialog === penggunaId);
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
  const statusIzinNotifikasiAwalEfektif = penggunaId
    ? status
    : !dukunganIzinNotifikasiAwal
      ? "tidak_didukung"
      : window.Notification.permission === "granted"
          ? "aktif"
          : window.Notification.permission === "denied"
            ? "ditolak"
            : statusIzinNotifikasiAwal;
  const pesanIzinNotifikasiAwalEfektif = penggunaId
    ? pesan
    : !dukunganIzinNotifikasiAwal
      ? "Browser ini tidak mendukung izin notifikasi."
      : window.Notification.permission === "granted"
          ? "Izin diberikan. Masuk untuk mengaktifkan notifikasi BILIK."
          : window.Notification.permission === "denied"
            ? "Izin notifikasi diblokir di pengaturan browser atau perangkat."
            : pesanIzinNotifikasiAwal;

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

        if (
          window.Notification.permission === "granted" &&
          ambilPilihanPromptNotifikasiAwal() === "aktif" &&
          ambilPilihanPrompt(penggunaId) !== "ditunda"
        ) {
          const langgananBaru = await pendaftaranRef.current.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: ubahKunciVapid(kunciPublik),
          });
          await kirimLanggananPerangkat(langgananBaru);
          if (!dibatalkan) {
            ubahStatus("aktif", "Notifikasi aktif pada perangkat ini.");
            simpanPilihanPrompt(penggunaId, "aktif");
          }
          return;
        }

        ubahStatus("siap", "Notifikasi perangkat belum diaktifkan.");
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
    if (modeDialog === "izin_awal") {
      if (promptIzinNotifikasiAwalPerluDitampilkan) {
        simpanPilihanPromptNotifikasiAwal("ditunda");
      }
      if (penggunaId && promptKameraAwalPerluDitampilkan) {
        simpanPilihanPromptIzinAwal(penggunaId, "ditunda");
      }
    } else if (penggunaId && status !== "aktif") {
      simpanPilihanPrompt(penggunaId, "ditunda");
    }
  }, [
    penggunaId,
    modeDialog,
    status,
    promptIzinNotifikasiAwalPerluDitampilkan,
    promptKameraAwalPerluDitampilkan,
  ]);

  const aktifkanIzinNotifikasiAwal = React.useCallback(async () => {
    if (
      penggunaId ||
      sedangMemintaIzinNotifikasiAwal ||
      !dukunganIzinNotifikasiAwal
    ) {
      return;
    }

    setSedangMemintaIzinNotifikasiAwal(true);
    setStatusIzinNotifikasiAwal("meminta");
    setPesanIzinNotifikasiAwal("Menunggu persetujuan izin notifikasi...");
    try {
      const izin = await window.Notification.requestPermission();
      if (izin === "granted") {
        setStatusIzinNotifikasiAwal("aktif");
        setPesanIzinNotifikasiAwal(
          "Izin diberikan. Masuk untuk mengaktifkan notifikasi BILIK."
        );
        simpanPilihanPromptNotifikasiAwal("aktif");
      } else if (izin === "denied") {
        setStatusIzinNotifikasiAwal("ditolak");
        setPesanIzinNotifikasiAwal(
          "Izin notifikasi diblokir di pengaturan browser atau perangkat."
        );
        simpanPilihanPromptNotifikasiAwal("ditolak");
      } else {
        setStatusIzinNotifikasiAwal("siap");
        setPesanIzinNotifikasiAwal("Izin notifikasi belum diberikan.");
        simpanPilihanPromptNotifikasiAwal("ditunda");
      }
    } catch (error) {
      console.error("Permintaan izin notifikasi awal gagal.", error);
      setStatusIzinNotifikasiAwal("gagal");
      setPesanIzinNotifikasiAwal("Izin notifikasi gagal diminta. Coba lagi.");
    } finally {
      setSedangMemintaIzinNotifikasiAwal(false);
    }
  }, [
    penggunaId,
    sedangMemintaIzinNotifikasiAwal,
    dukunganIzinNotifikasiAwal,
  ]);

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
        simpanPilihanPromptNotifikasiAwal(
          izin === "denied" ? "ditolak" : "ditunda"
        );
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
      simpanPilihanPromptNotifikasiAwal("aktif");
      simpanPilihanPrompt(penggunaId, "aktif");
      if (modeDialog !== "izin_awal") setPenggunaDialog(null);
    } catch (error) {
      console.error("Aktivasi notifikasi perangkat gagal.", error);
      ubahStatus("gagal", "Notifikasi gagal diaktifkan. Coba lagi.");
    } finally {
      setSedangMemproses(false);
    }
  }, [penggunaId, modeDialog, ubahStatus]);

  const aktifkanKamera = React.useCallback(async () => {
    if (sedangMemintaKamera || !dukunganKamera) return;

    setSedangMemintaKamera(true);
    setStatusKameraPermintaan("meminta");
    setPesanKameraPermintaan("Menunggu persetujuan akses kamera...");
    let aliran: MediaStream | null = null;

    try {
      aliran = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      setStatusKameraPermintaan("aktif");
      setPesanKameraPermintaan("Izin kamera sudah diberikan.");
    } catch (error) {
      const namaError = namaKesalahan(error);
      if (
        namaError === "NotAllowedError" ||
        namaError === "PermissionDeniedError"
      ) {
        setStatusKameraPermintaan("ditolak");
        setPesanKameraPermintaan(
          "Izin kamera ditolak. Ubah izin BILIK di pengaturan browser atau perangkat."
        );
      } else if (namaError === "NotFoundError") {
        setStatusKameraPermintaan("tidak_didukung");
        setPesanKameraPermintaan("Kamera tidak ditemukan pada perangkat ini.");
      } else {
        console.error("Permintaan izin kamera gagal.", error);
        setStatusKameraPermintaan("gagal");
        setPesanKameraPermintaan("Kamera gagal diakses. Coba minta izin lagi.");
      }
    } finally {
      aliran?.getTracks().forEach((jalur) => jalur.stop());
      setSedangMemintaKamera(false);
    }
  }, [dukunganKamera, sedangMemintaKamera]);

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
    if (penggunaId) {
      setPenggunaDialog(penggunaId);
    }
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
          if (terbuka && penggunaId) {
            setPenggunaDialog(penggunaId);
          } else {
            tutupDialog();
          }
        }}
      >
        <DialogContent
          className={modeDialog === "izin_awal" ? "sm:max-w-xl" : undefined}
          showCloseButton={modeDialog !== "izin_awal"}
        >
          {modeDialog === "izin_awal" ? (
            <>
              <div className="space-y-2">
                <DialogTitle>Izin perangkat BILIK</DialogTitle>
                <DialogDescription>
                  Aktifkan fitur yang ingin digunakan. Browser meminta izin
                  setelah kamu menekan tombol pada tiap fitur.
                </DialogDescription>
              </div>
              <div className="space-y-3">
                {promptIzinNotifikasiAwalPerluDitampilkan && (
                  <section className="flex flex-col gap-3 rounded-lg border border-border bg-background p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-semibold text-heading">
                        Notifikasi
                      </h3>
                      <p aria-live="polite" className="text-xs text-muted-foreground">
                        {pesanIzinNotifikasiAwalEfektif}
                      </p>
                    </div>
                    {(statusIzinNotifikasiAwalEfektif === "siap" ||
                      statusIzinNotifikasiAwalEfektif === "gagal") && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          penggunaId
                            ? void aktifkan()
                            : void aktifkanIzinNotifikasiAwal()
                        }
                        loading={
                          penggunaId
                            ? sedangMemproses
                            : sedangMemintaIzinNotifikasiAwal
                        }
                        loadingText="Meminta izin..."
                        className="min-h-11 shrink-0"
                      >
                        Izinkan
                      </Button>
                    )}
                  </section>
                )}
                {promptKameraAwalPerluDitampilkan && (
                  <section className="flex flex-col gap-3 rounded-lg border border-border bg-background p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-semibold text-heading">
                        Kamera
                      </h3>
                      <p aria-live="polite" className="text-xs text-muted-foreground">
                        {pesanKamera}
                      </p>
                    </div>
                    {(statusKamera === "siap" || statusKamera === "gagal") && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void aktifkanKamera()}
                        loading={sedangMemintaKamera}
                        loadingText="Meminta izin..."
                        className="min-h-11 shrink-0"
                      >
                        {statusKamera === "gagal" ? "Coba lagi" : "Izinkan"}
                      </Button>
                    )}
                  </section>
                )}
              </div>
              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={tutupDialog}
                  className="min-h-11"
                >
                  Nanti
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    if (promptIzinNotifikasiAwalPerluDitampilkan) {
                      simpanPilihanPromptNotifikasiAwal(
                        statusIzinNotifikasiAwalEfektif === "aktif"
                          ? "aktif"
                          : "ditunda"
                      );
                    }
                    if (penggunaId && promptKameraAwalPerluDitampilkan) {
                      simpanPilihanPromptIzinAwal(penggunaId, "selesai");
                    }
                    setPenggunaDialog(null);
                  }}
                  className="min-h-11"
                >
                  Lanjut ke BILIK
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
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
            </>
          )}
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
