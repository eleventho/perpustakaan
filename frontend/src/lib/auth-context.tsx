"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { keteranganWarga, type JabatanWarga } from "@/lib/pengguna";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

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
  logout: () => Promise<void>;
  refreshSession: () => Promise<AuthUser | null>;
  setPreferensiAnimasiAscii: (aktif: boolean) => void;
}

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

  const logout = async () => {
    let langganan: PushSubscription | null = null;
    try {
      if ("serviceWorker" in navigator) {
        const pendaftaran = await navigator.serviceWorker.getRegistration("/");
        langganan = await pendaftaran?.pushManager.getSubscription() ?? null;
      }
    } catch (error) {
      console.error("Langganan notifikasi perangkat gagal dibaca saat keluar.", error);
    }

    try {
      const respons = await fetch("/api/v1/auth/keluar", {
        method: "POST",
        headers: langganan
          ? { "Content-Type": "application/json" }
          : undefined,
        body: langganan
          ? JSON.stringify({ alamat_endpoint: langganan.endpoint })
          : undefined,
      });
      if (!respons.ok) {
        console.error("Sesi gagal ditutup di server saat keluar.");
      }
    } catch (error) {
      console.error("Permintaan keluar gagal dikirim.", error);
    } finally {
      if (langganan) {
        try {
          await langganan.unsubscribe();
        } catch (error) {
          console.error("Langganan notifikasi perangkat gagal dimatikan.", error);
        }
      }
      setUser(null);
      window.dispatchEvent(new Event("bilik_auth_change"));
      router.push("/");
      router.refresh();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        logout,
        refreshSession,
        setPreferensiAnimasiAscii,
      }}
    >
      {children}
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
