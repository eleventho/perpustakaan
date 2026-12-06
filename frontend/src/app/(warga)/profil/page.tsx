"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import type { BookItem } from "@/types/library";
import type { UserLoanItem, UserQueueItem } from "@/types/profile";

import {
  ProfileBanner,
  ProfileSidebar,
  TabDashboard,
  TabDataPribadi,
  TabRiwayatMembaca,
  TabPeminjamanSaya,
  TabAntreanBuku,
  TabBukuFavorit,
  TabPengaturanAkun,
  TabDaftarBlokir,
} from "@/components/profile";
import type { ProfileTab } from "@/components/profile";

const VALID_TABS: ProfileTab[] = [
  "dashboard",
  "peminjaman",
  "antrean",
  "riwayat",
  "favorit",
  "data-pribadi",
  "pengaturan",
  "blokir",
];

const TAB_LABELS: Record<ProfileTab, string> = {
  dashboard: "Dashboard",
  peminjaman: "Peminjaman",
  antrean: "Antrean Buku",
  riwayat: "Riwayat Membaca",
  favorit: "Buku Favorit",
  "data-pribadi": "Data Pribadi",
  pengaturan: "Pengaturan Akun",
  blokir: "Daftar Blokir",
};

export default function ProfilPage() {
  const { user, isLoading: authLoading, logout, refreshSession } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loans, setLoans] = React.useState<UserLoanItem[]>([]);
  const [queues, setQueues] = React.useState<UserQueueItem[]>([]);
  const [favorites, setFavorites] = React.useState<BookItem[]>([]);
  const [isLoadingLoans, setIsLoadingLoans] = React.useState(true);
  const [isLoadingFavorites, setIsLoadingFavorites] = React.useState(false);
  const loansLoadedRef = React.useRef(false);
  const favoritesLoadedRef = React.useRef(false);

  const rawTab = searchParams.get("tab");
  const activeTab: ProfileTab =
    rawTab && VALID_TABS.includes(rawTab as ProfileTab)
      ? (rawTab as ProfileTab)
      : "dashboard";
  const rawLoanSubtab = searchParams.get("subtab");
  const initialLoanSubtab =
    rawLoanSubtab === "aktif" || rawLoanSubtab === "riwayat" || rawLoanSubtab === "pengajuan"
      ? rawLoanSubtab
      : undefined;

  React.useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/masuk?next=/profil");
    }
  }, [authLoading, user, router]);

  const fetchPinjamanData = React.useCallback(async () => {
    if (!user) return;
    try {
      const pinjamanRes = await fetch("/api/v1/pinjaman/saya", { cache: "no-store" });
      if (pinjamanRes.ok) {
        const pData = await pinjamanRes.json();
        const mappedLoans: UserLoanItem[] = (pData.pinjaman || []).map(
          (p: Record<string, unknown>) => {
            const dueDate = new Date(String(p.tanggal_jatuh_tempo));
            const sisaHari = Math.ceil((dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            const ajuan = p.ajuan_perpanjangan_terakhir as Record<string, unknown> | null;
            const statusMapped: UserLoanItem["status"] =
              p.status === "selesai"
                ? "kembali"
                : ajuan?.status === "menunggu"
                  ? "perpanjangan_diajukan"
                  : p.status === "terlambat"
                    ? "terlambat"
                    : "aktif";

            return {
              id: String(p.id),
              buku_id: String(p.buku_id),
              judul: String(p.judul),
              judul_buku: String(p.judul),
              penulis: String(p.penulis),
              penulis_buku: String(p.penulis),
              kategori: String(p.kategori_nama || ""),
              cover_url: String(p.cover_url || "/images/defaults/cover-umum.webp"),
              kode_barcode: String(p.kode_barcode || "-"),
              nomor_induk_eksemplar: String(p.kode_barcode || "-"),
              tanggal_pinjam: new Date(String(p.tanggal_pinjam)).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
              jatuh_tempo: dueDate.toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
              tanggal_jatuh_tempo: dueDate.toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
              tanggal_kembali: p.tanggal_kembali
                ? new Date(String(p.tanggal_kembali)).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : null,
              status: statusMapped,
              sisa_hari: sisaHari,
              bisa_diperpanjang:
                typeof p.bisa_diperpanjang === "boolean"
                  ? p.bisa_diperpanjang
                  : p.status === "aktif" && ajuan?.status !== "menunggu",
              alasan_perpanjangan: ajuan?.alasan ? String(ajuan.alasan) : undefined,
            };
          }
        );

        const mappedQueues: UserQueueItem[] = (pData.reservasi || []).map(
          (r: Record<string, unknown>) => {
            const tenggatStr = r.waktu_tenggat
              ? new Date(String(r.waktu_tenggat)).toLocaleString("id-ID", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "-";
            return {
              id: String(r.id),
              buku_id: String(r.buku_id),
              judul: String(r.judul),
              judul_buku: String(r.judul),
              penulis: String(r.penulis),
              penulis_buku: String(r.penulis),
              kategori: String(r.kategori_nama || ""),
              cover_url: String(r.cover_url || "/images/defaults/cover-umum.webp"),
              jenis: r.jenis === "antre" ? "antrean" : "booking",
              kode_booking: String(r.kode_reservasi),
              posisi_antrean: typeof r.posisi_antrean === "number" ? r.posisi_antrean : null,
              nomor_antrean: typeof r.posisi_antrean === "number" ? r.posisi_antrean : null,
              total_antrean: 3,
              waktu_pengajuan: new Date(String(r.created_at)).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
              sisa_waktu_teks: tenggatStr,
              status: (r.status as UserQueueItem["status"]) || "menunggu",
              tenggat_teks: tenggatStr,
              ketersediaan_teks:
                r.status === "siap_diambil" ? "Siap Diambil di Meja Sirkulasi" : "Menunggu Giliran",
              alasan_batal: r.alasan_batal ? String(r.alasan_batal) : null,
            };
          }
        );

        setLoans(mappedLoans);
        setQueues(mappedQueues);
        loansLoadedRef.current = true;
      }
    } finally {
      setIsLoadingLoans(false);
    }
  }, [user]);

  const fetchFavoritesData = React.useCallback(async () => {
    if (!user) return;
    setIsLoadingFavorites(true);
    try {
      const favRes = await fetch("/api/v1/favorit", { cache: "no-store" });
      if (favRes.ok) {
        const fData = await favRes.json();
        setFavorites(Array.isArray(fData.data) ? fData.data : []);
        favoritesLoadedRef.current = true;
      }
    } finally {
      setIsLoadingFavorites(false);
    }
  }, [user]);

  React.useEffect(() => {
    if (!user) return;
    const needsLoans =
      activeTab === "dashboard" ||
      activeTab === "peminjaman" ||
      activeTab === "antrean";
    if (needsLoans && !loansLoadedRef.current) {
      fetchPinjamanData();
    }
    if (activeTab === "favorit" && !favoritesLoadedRef.current) {
      fetchFavoritesData();
    }
  }, [user, activeTab, fetchPinjamanData, fetchFavoritesData]);

  useRealtimeSync({
    enabled: Boolean(user),
    konteks: "warga",
    userId: user?.id,
    topics: ["reservasi", "pinjaman", "perpanjangan", "denda", "pengguna"],
    onSync: () => {
      if (loansLoadedRef.current) fetchPinjamanData();
      if (favoritesLoadedRef.current) fetchFavoritesData();
      refreshSession();
    },
  });

  const handleSelectTab = React.useCallback(
    (tab: ProfileTab) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", tab);
      params.delete("subtab");
      router.push(`/profil?${params.toString()}`, { scroll: false });
    },
    [router, searchParams]
  );

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <UtilityBar />
      <Header />

      <main className="flex-1 pt-3 pb-24 md:py-8">
        <div className="mx-auto w-[min(calc(100%-32px),1280px)] sm:w-[min(calc(100%-48px),1280px)] space-y-4 md:space-y-6">
          <nav
            aria-label="Breadcrumb"
            className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex"
          >
            <Link href="/" className="hover:text-primary transition-colors">
              Beranda
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
            <button
              type="button"
              onClick={() => handleSelectTab("dashboard")}
              className="hover:text-primary transition-colors cursor-pointer"
            >
              Profil
            </button>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
            <span className="font-semibold text-heading">
              {TAB_LABELS[activeTab]}
            </span>
          </nav>

          <ProfileBanner
            nama={user.nama_lengkap}
            identitas={user.nomor_induk}
            kelas={user.kelas_atau_jabatan}
            fotoUrl={user.foto_url || null}
          />

          <div className="flex flex-col lg:flex-row gap-4 lg:gap-8 items-start">
            <ProfileSidebar
              activeTab={activeTab}
              onSelectTab={handleSelectTab}
              onLogout={logout}
            />

            <div className="flex-1 min-w-0 w-full">
              {activeTab === "dashboard" && (
                isLoadingLoans ? (
                  <div className="bg-card rounded-xl border border-border p-12 flex justify-center">
                    <div className="h-7 w-7 animate-spin rounded-full border-3 border-primary border-t-transparent" />
                  </div>
                ) : (
                  <TabDashboard
                    loans={loans}
                    onNavigateTab={(t) => handleSelectTab(t)}
                  />
                )
              )}
              {activeTab === "data-pribadi" && (
                <TabDataPribadi
                  initialNama={user.nama_lengkap}
                  initialIdentitas={user.nomor_induk}
                  initialKelas={user.kelas_atau_jabatan}
                  initialFotoUrl={user.foto_url || null}
                />
              )}
              {activeTab === "riwayat" && <TabRiwayatMembaca />}
              {activeTab === "peminjaman" && (
                isLoadingLoans ? (
                  <div className="bg-card rounded-xl border border-border p-12 flex justify-center">
                    <div className="h-7 w-7 animate-spin rounded-full border-3 border-primary border-t-transparent" />
                  </div>
                ) : (
                  <TabPeminjamanSaya
                    key={initialLoanSubtab ?? "aktif"}
                    initialLoans={loans}
                    initialQueues={queues}
                    initialSubtab={initialLoanSubtab}
                    onRefresh={async () => {
                      await Promise.all([fetchPinjamanData(), refreshSession()]);
                    }}
                  />
                )
              )}
              {activeTab === "antrean" && (
                isLoadingLoans ? (
                  <div className="bg-card rounded-xl border border-border p-12 flex justify-center">
                    <div className="h-7 w-7 animate-spin rounded-full border-3 border-primary border-t-transparent" />
                  </div>
                ) : (
                  <TabAntreanBuku
                    initialQueues={queues}
                    onRefresh={async () => {
                      await Promise.all([fetchPinjamanData(), refreshSession()]);
                    }}
                  />
                )
              )}
              {activeTab === "favorit" && (
                isLoadingFavorites ? (
                  <div className="bg-card rounded-xl border border-border p-12 flex justify-center">
                    <div className="h-7 w-7 animate-spin rounded-full border-3 border-primary border-t-transparent" />
                  </div>
                ) : (
                  <TabBukuFavorit
                    initialBooks={favorites}
                    onRefresh={fetchFavoritesData}
                  />
                )
              )}
              {activeTab === "pengaturan" && <TabPengaturanAkun />}
              {activeTab === "blokir" && <TabDaftarBlokir isBlocked={user.is_blocked} />}
            </div>
          </div>
        </div>
      </main>

      <Footer />
      <MobileNav />
    </div>
  );
}
