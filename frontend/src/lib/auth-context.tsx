"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { keteranganWarga, type JabatanWarga } from "@/lib/pengguna";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface AuthReservasiAktif {
  id: string;
  kode_reservasi: string;
  jenis: "pengajuan" | "antre";
  status: string;
  buku_id: string;
  buku_judul: string;
  buku_penulis: string;
  kode_barcode: string | null;
  waktu_tenggat: string | null;
}

export interface AuthPinjamanAktif {
  id: string;
  status: string;
  buku_id: string;
  buku_judul: string;
  kode_barcode: string;
  tanggal_pinjam: string;
  tanggal_jatuh_tempo: string;
}

export interface AuthUser {
  id: string;
  konteks_peran_aktif: "warga" | "admin" | "admin_master";
  nomor_induk: string;
  identitas: string;
  nama_lengkap: string;
  nama: string;
  email: string | null;
  nomor_telepon: string | null;
  email_terverifikasi_pada: string | null;
  animasi_ascii_beranda: boolean;
  jabatan: "siswa" | "guru" | "staf";
  kelas: string;
  jurusan: string;
  kelas_atau_unit: string;
  peran_list: ("warga" | "admin" | "admin_master")[];
  peran: "warga" | "admin" | "admin_master";
  is_admin_master: boolean;
  status_blokir: string;
  is_blocked: boolean;
  wajib_ganti_password: boolean;
  denda_aktif: number;
  foto_path?: string | null;
  foto_url?: string | null;
  reservasi_aktif: AuthReservasiAktif | null;
  pinjaman_aktif: AuthPinjamanAktif | null;
}

export interface LoginResult {
  ok: boolean;
  error?: string;
  wajib_ganti_password?: boolean;
}

export interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (nomorInduk: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<boolean>;
  switchContext: (
    konteks: AuthUser["konteks_peran_aktif"],
    tujuanSetelahBeralih?: "/" | "/profil" | "/admin"
  ) => Promise<boolean>;
  refreshSession: () => Promise<AuthUser | null>;
  setPreferensiAnimasiAscii: (aktif: boolean) => void;
}

type HasilPermintaanAkses = {
  ok: boolean;
  code?: string;
  detail?: string;
};

type AksiBerizin = {
  kirim: (kodeAkses?: string) => Promise<HasilPermintaanAkses>;
  selesai: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextType | undefined>(undefined);

function mapApiUser(raw: Record<string, unknown>): AuthUser {
  const peranList = Array.isArray(raw.peran)
    ? (raw.peran as ("warga" | "admin" | "admin_master")[])
    : ["warga" as const];
  const isMaster = Boolean(raw.is_admin_master) || peranList.includes("admin_master");
  const primaryRole: "warga" | "admin" | "admin_master" = isMaster
    ? "admin_master"
    : peranList.includes("admin")
      ? "admin"
      : "warga";
  const jabatan: JabatanWarga =
    raw.jabatan === "guru" || raw.jabatan === "staf" ? raw.jabatan : "siswa";
  const kelas = String(raw.kelas || "-");
  const jurusan = String(raw.jurusan || "-");

  return {
    id: String(raw.id || ""),
    konteks_peran_aktif:
      raw.konteks_peran_aktif === "admin" ||
      raw.konteks_peran_aktif === "admin_master"
        ? raw.konteks_peran_aktif
        : "warga",
    nomor_induk: String(raw.nomor_induk || ""),
    identitas: String(raw.nomor_induk || ""),
    nama_lengkap: String(raw.nama_lengkap || ""),
    nama: String(raw.nama_lengkap || ""),
    email: raw.email ? String(raw.email) : null,
    nomor_telepon: raw.nomor_telepon ? String(raw.nomor_telepon) : null,
    email_terverifikasi_pada: raw.email_terverifikasi_pada
      ? String(raw.email_terverifikasi_pada)
      : null,
    animasi_ascii_beranda: raw.animasi_ascii_beranda === true,
    jabatan,
    kelas,
    jurusan,
    kelas_atau_unit: keteranganWarga({ jabatan, kelas, jurusan }),
    peran_list: peranList,
    peran: primaryRole,
    is_admin_master: isMaster,
    status_blokir: String(raw.status_blokir || "normal"),
    is_blocked: String(raw.status_blokir || "normal") !== "normal",
    wajib_ganti_password: Boolean(raw.wajib_ganti_password),
    denda_aktif: Number(raw.denda_aktif || 0),
    foto_url: raw.foto_url ? String(raw.foto_url) : null,
    reservasi_aktif: (raw.reservasi_aktif as AuthReservasiAktif | null) ?? null,
    pinjaman_aktif: (raw.pinjaman_aktif as AuthPinjamanAktif | null) ?? null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [dialogKodeAksesTerbuka, setDialogKodeAksesTerbuka] =
    React.useState(false);
  const [kodeAkses, setKodeAkses] = React.useState("");
  const [pesanKodeAkses, setPesanKodeAkses] = React.useState("");
  const [sedangMemverifikasi, setSedangMemverifikasi] = React.useState(false);
  const [aksiBerizin, setAksiBerizin] = React.useState<AksiBerizin | null>(
    null
  );
  const [pesanAksi, setPesanAksi] = React.useState("");
  const penyelesaianAksi = React.useRef<((berhasil: boolean) => void) | null>(
    null
  );

  const refreshSession = React.useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/sesi", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const data = await res.json();
      if (data?.pengguna) {
        const updatedUser = mapApiUser(data.pengguna);
        setUser(updatedUser);
        return updatedUser;
      }
      setUser(null);
      return null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const setPreferensiAnimasiAscii = React.useCallback((aktif: boolean) => {
    setUser((current) =>
      current ? { ...current, animasi_ascii_beranda: aktif } : current
    );
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/v1/auth/sesi", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        setUser(data?.pengguna ? mapApiUser(data.pengguna) : null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sinkronisasi sesi warga secara realtime saat status pinjaman/reservasi/denda berubah
  useRealtimeSync({
    enabled: Boolean(user?.id),
    konteks: "warga",
    userId: user?.id ?? null,
    topics: ["pinjaman", "reservasi", "denda", "pengguna", "notifikasi"],
    onSync: () => {
      void refreshSession();
    },
  });

  // Wajib ganti password awal ketika pertama kali login
  React.useEffect(() => {
    if (!isLoading && user?.wajib_ganti_password) {
      if (pathname !== "/ganti-password" && pathname !== "/masuk") {
        router.replace("/ganti-password");
      }
    }
  }, [isLoading, user, pathname, router]);

  const login = async (nomorInduk: string, password: string): Promise<LoginResult> => {
    try {
      const res = await fetch("/api/v1/auth/masuk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nomor_induk: nomorInduk, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          error: data?.detail || "Nomor Induk atau kata sandi tidak sesuai.",
        };
      }

      await refreshSession();
      window.dispatchEvent(new Event("bilik_auth_change"));

      return {
        ok: true,
        wajib_ganti_password: Boolean(data?.pengguna?.wajib_ganti_password),
      };
    } catch {
      return {
        ok: false,
        error: "Gagal terhubung ke server autentikasi.",
      };
    }
  };

  const jalankanAksiBerizin = async (
    aksi: AksiBerizin
  ): Promise<boolean> => {
    setPesanAksi("");
    try {
      const hasil = await aksi.kirim();
      if (hasil.ok) {
        await aksi.selesai();
        return true;
      }
      if (hasil.code === "KODE_AKSES_DIPERLUKAN") {
        setAksiBerizin(aksi);
        setKodeAkses("");
        setPesanKodeAkses("");
        setDialogKodeAksesTerbuka(true);
        return await new Promise<boolean>((resolve) => {
          penyelesaianAksi.current = resolve;
        });
      }
      setPesanAksi(
        hasil.detail || "Permintaan tidak dapat diselesaikan. Silakan coba lagi."
      );
      return false;
    } catch (error) {
      console.error("Permintaan perubahan sesi gagal.", error);
      setPesanAksi("Tidak dapat terhubung ke server. Silakan coba lagi.");
      return false;
    }
  };

  const logout = async () => {
    const kirim = async (kodeAkses?: string): Promise<HasilPermintaanAkses> => {
      let langganan: PushSubscription | null = null;
      try {
        if ("serviceWorker" in navigator) {
          const pendaftaran = await navigator.serviceWorker.getRegistration("/");
          langganan = (await pendaftaran?.pushManager.getSubscription()) ?? null;
        }
      } catch (error) {
        console.error(
          "Langganan notifikasi perangkat gagal dibaca saat keluar.",
          error
        );
      }

      const isi: {
        kode_akses?: string;
        alamat_endpoint?: string;
      } = {};
      if (kodeAkses) isi.kode_akses = kodeAkses;
      if (langganan) isi.alamat_endpoint = langganan.endpoint;
      try {
        const respons = await fetch("/api/v1/auth/keluar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(isi),
        });
        const data = await respons.json().catch(() => null);
        if (!respons.ok) {
          return {
            ok: false,
            code: data?.code,
            detail: data?.detail || "Sesi tidak dapat ditutup.",
          };
        }

        if (langganan) {
          try {
            await langganan.unsubscribe();
          } catch (error) {
            console.error(
              "Langganan notifikasi perangkat gagal dimatikan.",
              error
            );
          }
        }
        return { ok: true };
      } catch (error) {
        console.error("Permintaan keluar gagal dikirim.", error);
        return {
          ok: false,
          detail: "Tidak dapat terhubung ke server. Sesi Anda tetap aktif.",
        };
      }
    };

    return jalankanAksiBerizin({
      kirim,
      selesai: async () => {
        setUser(null);
        window.dispatchEvent(new Event("bilik_auth_change"));
        router.push("/");
        router.refresh();
      },
    });
  };

  const switchContext = async (
    konteks: AuthUser["konteks_peran_aktif"],
    tujuanSetelahBeralih?: "/" | "/profil" | "/admin"
  ) => {
    const kirim = async (kodeAkses?: string): Promise<HasilPermintaanAkses> => {
      try {
        const respons = await fetch("/api/v1/auth/konteks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            konteks_peran_aktif: konteks,
            ...(kodeAkses ? { kode_akses: kodeAkses } : {}),
          }),
        });
        const data = await respons.json().catch(() => null);
        return respons.ok
          ? { ok: true }
          : {
              ok: false,
              code: data?.code,
              detail: data?.detail || "Workspace tidak dapat diubah.",
            };
      } catch (error) {
        console.error("Permintaan pergantian workspace gagal.", error);
        return {
          ok: false,
          detail: "Tidak dapat terhubung ke server. Silakan coba lagi.",
        };
      }
    };

    return jalankanAksiBerizin({
      kirim,
      selesai: async () => {
        setUser((current) =>
          current ? { ...current, konteks_peran_aktif: konteks } : current
        );
        window.dispatchEvent(new Event("bilik_auth_change"));
        router.push(
          tujuanSetelahBeralih ?? (konteks === "warga" ? "/" : "/admin")
        );
        router.refresh();
      },
    });
  };

  const kirimKodeAkses = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!aksiBerizin || !kodeAkses.trim()) {
      setPesanKodeAkses("Masukkan kode sesi.");
      return;
    }

    setSedangMemverifikasi(true);
    setPesanKodeAkses("");
    try {
      const hasil = await aksiBerizin.kirim(kodeAkses.trim());
      if (!hasil.ok) {
        setPesanKodeAkses(
          hasil.detail || "Kode akses sesi tidak dapat diverifikasi."
        );
        return;
      }
      await aksiBerizin.selesai();
      penyelesaianAksi.current?.(true);
      penyelesaianAksi.current = null;
      setAksiBerizin(null);
      setDialogKodeAksesTerbuka(false);
    } catch (error) {
      console.error("Verifikasi kode sesi gagal.", error);
      setPesanKodeAkses("Tidak dapat terhubung ke server. Silakan coba lagi.");
    } finally {
      setSedangMemverifikasi(false);
    }
  };

  const ubahStatusDialogKodeAkses = (terbuka: boolean) => {
    setDialogKodeAksesTerbuka(terbuka);
    if (!terbuka && !sedangMemverifikasi) {
      penyelesaianAksi.current?.(false);
      penyelesaianAksi.current = null;
      setAksiBerizin(null);
      setKodeAkses("");
      setPesanKodeAkses("");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        logout,
        switchContext,
        refreshSession,
        setPreferensiAnimasiAscii,
      }}
    >
      {children}
      {pesanAksi && (
        <div
          role="alert"
          className="fixed bottom-4 left-4 right-4 z-[90] mx-auto flex max-w-lg items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground shadow-lg"
        >
          <span>{pesanAksi}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPesanAksi("")}
          >
            Tutup
          </Button>
        </div>
      )}
      <Dialog
        open={dialogKodeAksesTerbuka}
        onOpenChange={ubahStatusDialogKodeAkses}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Kode Akses Sesi</DialogTitle>
            <DialogDescription>
              Sesi Stock Opname atau Pekan Literasi sedang aktif. Masukkan kode
              sesi untuk melanjutkan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={kirimKodeAkses} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="kode-akses-sesi"
                className="text-sm font-medium text-heading"
              >
                Kode sesi
              </label>
              <input
                id="kode-akses-sesi"
                type="password"
                autoComplete="current-password"
                value={kodeAkses}
                onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                  setKodeAkses(event.target.value)
                }
                aria-invalid={Boolean(pesanKodeAkses)}
                aria-describedby={
                  pesanKodeAkses ? "pesan-kode-akses" : undefined
                }
                disabled={sedangMemverifikasi}
                autoFocus
                className="flex h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
              {pesanKodeAkses && (
                <p
                  id="pesan-kode-akses"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {pesanKodeAkses}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => ubahStatusDialogKodeAkses(false)}
                disabled={sedangMemverifikasi}
              >
                Batal
              </Button>
              <Button type="submit" disabled={sedangMemverifikasi}>
                {sedangMemverifikasi ? "Memeriksa..." : "Lanjutkan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }
  return context;
}
