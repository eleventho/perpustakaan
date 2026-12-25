"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  AlertTriangle,
  Bell,
  BookMarked,
  BookOpen,
  ChevronRight,
  Clock,
  FileCheck2,
  Heart,
  LogOut,
  ShieldCheck,
  Star,
  User,
} from "lucide-react";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { AmbientAsciiBackground } from "@/components/layout/ambient-ascii-background";
import { UserAvatar } from "@/components/media/user-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import { usePreferensiAscii } from "@/lib/ambient-ascii-setting";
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
  TabUlasanAnda,
  TabPengaturanAkun,
  TabDaftarBlokir,
  TabPelanggaran,
} from "@/components/profile";
import type { ProfileTab } from "@/components/profile";

const VALID_TABS: ProfileTab[] = [
  "dashboard",
  "peminjaman",
  "antrean",
  "literasi",
  "ulasan",
  "favorit",
  "data-pribadi",
  "notifikasi",
  "keamanan",
  "pelanggaran",
  "blokir",
];

const TAB_LABELS: Record<ProfileTab, string> = {
  dashboard: "Dashboard",
  peminjaman: "Peminjaman Buku",
  antrean: "Antrean Buku",
  literasi: "Pekan Literasi",
  ulasan: "Ulasan Anda",
  favorit: "Favorit",
  "data-pribadi": "Data Pribadi",
  notifikasi: "Notifikasi",
  keamanan: "Keamanan & Masuk",
  pelanggaran: "Pelanggaran",
  blokir: "Daftar Blokir",
};

export default function ProfilPage() {
  const {
    user,
    isLoading: authLoading,
    logout,
    refreshSession,
    switchContext,
  } = useAuth();
  const {
    enabled: asciiEnabled,
    isSaving: isSavingAscii,
    setEnabled: setAsciiEnabled,
  } = usePreferensiAscii();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loans, setLoans] = React.useState<UserLoanItem[]>([]);
  const [queues, setQueues] = React.useState<UserQueueItem[]>([]);
  const [maksDurasiPerpanjanganHari, setMaksDurasiPerpanjanganHari] = React.useState(14);
  const [favorites, setFavorites] = React.useState<BookItem[]>([]);
  const [totalFavorites, setTotalFavorites] = React.useState(0);
  const [loanHistoryPage, setLoanHistoryPage] = React.useState(1);
  const [loanHistoryTotal, setLoanHistoryTotal] = React.useState(0);
  const [loanHistoryTotalPages, setLoanHistoryTotalPages] = React.useState(1);
  const [isLoadingLoans, setIsLoadingLoans] = React.useState(true);
  const [isLoadingFavorites, setIsLoadingFavorites] = React.useState(false);
  const [accountRefreshKey, setAccountRefreshKey] = React.useState(0);
  const loansLoadedRef = React.useRef(false);
  const favoritesLoadedRef = React.useRef(false);
  const favoriteSortRef = React.useRef<"terbaru" | "terlama">("terbaru");
  const [isMobileHeaderScrolled, setIsMobileHeaderScrolled] = React.useState(false);

  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = React.useState(false);
  const [isSwitchingToAdmin, setIsSwitchingToAdmin] = React.useState(false);

  const bukaModeAdmin = async () => {
    if (!user || isSwitchingToAdmin) return;

    setIsSwitchingToAdmin(true);
    try {
      await switchContext(
        user.peran === "admin_master" ? "admin_master" : "admin"
      );
    } finally {
      setIsSwitchingToAdmin(false);
    }
  };

  React.useEffect(() => {
    const updateHeaderState = () => setIsMobileHeaderScrolled(window.scrollY > 8);
    const frame = window.requestAnimationFrame(updateHeaderState);
    window.addEventListener("scroll", updateHeaderState, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateHeaderState);
    };
  }, []);

  const rawTab = searchParams.get("tab");
  const isMobileHub = !rawTab;
  const normalizedTab =
    rawTab === "pengaturan"
      ? "data-pribadi"
      : rawTab === "riwayat"
        ? "literasi"
        : rawTab;
  const activeTab: ProfileTab =
    normalizedTab && VALID_TABS.includes(normalizedTab as ProfileTab)
      ? (normalizedTab as ProfileTab)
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

  React.useEffect(() => {
    if (rawTab !== "pengaturan" && rawTab !== "riwayat") return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", rawTab === "pengaturan" ? "data-pribadi" : "literasi");
    router.replace(`/profil?${params.toString()}`, { scroll: false });
  }, [rawTab, router, searchParams]);

  const fetchPinjamanData = React.useCallback(async (requestedHistoryPage = loanHistoryPage) => {
    if (!user) return;
    try {
      const params = new URLSearchParams({
        riwayat_page: String(requestedHistoryPage),
        riwayat_limit: "20",
      });
      const pinjamanRes = await fetch(`/api/v1/pinjaman/saya?${params}`, { cache: "no-store" });
      if (pinjamanRes.ok) {
        const pData = await pinjamanRes.json();
        const batasPerpanjangan = pData.kebijakan?.maks_durasi_perpanjangan_hari;
        if (
          typeof batasPerpanjangan === "number" &&
          Number.isSafeInteger(batasPerpanjangan) &&
          batasPerpanjangan > 0
        ) {
          setMaksDurasiPerpanjanganHari(batasPerpanjangan);
        }
        const historyPagination = pData.pagination?.riwayat;
        setLoanHistoryPage(
          typeof historyPagination?.page === "number" ? historyPagination.page : requestedHistoryPage
        );
        setLoanHistoryTotal(
          typeof historyPagination?.total === "number" ? historyPagination.total : 0
        );
        setLoanHistoryTotalPages(
          typeof historyPagination?.total_pages === "number"
            ? Math.max(historyPagination.total_pages, 1)
            : 1
        );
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
              denda_nominal: typeof p.denda_nominal === "number" ? p.denda_nominal : 0,
              kode_pinjaman: String(p.kode_pinjaman),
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
              jenis: r.jenis === "antre" && r.status !== "siap_diambil" ? "antre" : "pengajuan",
              kode_reservasi: String(r.kode_reservasi),
              kode_antrean: typeof r.kode_antrean === "string" ? r.kode_antrean : null,
              posisi_antrean: typeof r.posisi_antrean === "number" ? r.posisi_antrean : null,
              nomor_antrean: typeof r.posisi_antrean === "number" ? r.posisi_antrean : null,
              total_antrean: typeof r.total_antrean === "number" ? r.total_antrean : undefined,
              waktu_pengajuan: new Date(String(r.created_at)).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
              waktu_tenggat: typeof r.waktu_tenggat === "string" ? r.waktu_tenggat : null,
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
  }, [loanHistoryPage, user]);

  const handleLoanHistoryPageChange = React.useCallback(
    (nextPage: number) => {
      setLoanHistoryPage(nextPage);
      void fetchPinjamanData(nextPage);
    },
    [fetchPinjamanData]
  );

  const fetchFavoritesData = React.useCallback(async (sort = favoriteSortRef.current) => {
    if (!user) return;
    favoriteSortRef.current = sort;
    setIsLoadingFavorites(true);
    try {
      const params = new URLSearchParams({ page: "1", limit: "10", sort });
      const favRes = await fetch(`/api/v1/favorit?${params}`, { cache: "no-store" });
      if (favRes.ok) {
        const fData = await favRes.json();
        setFavorites(Array.isArray(fData.data) ? fData.data : []);
        setTotalFavorites(
          typeof fData.pagination?.total === "number" ? fData.pagination.total : 0
        );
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
      if (activeTab === "pelanggaran") {
        setAccountRefreshKey((current) => current + 1);
      }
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

  const activeLoansCount = loans.filter((l) => l.status !== "kembali").length;
  const activeQueuesCount = queues.filter((q) => q.status === "menunggu" || q.status === "siap_diambil").length;

  const renderTabContent = () => (
    <>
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
        <div className="space-y-6">
          <TabDataPribadi
            initialNama={user.nama_lengkap}
            initialIdentitas={user.nomor_induk}
            initialJabatan={user.jabatan}
            initialKelas={user.kelas}
            initialJurusan={user.jurusan}
            initialFotoUrl={user.foto_url || null}
          />
          <nav aria-label="Pengaturan akun" className="space-y-1 lg:hidden">
            <Link
              href="/profil?tab=notifikasi"
              className="flex min-h-12 cursor-pointer items-center justify-between rounded-lg px-3 py-3 text-base font-medium text-heading transition-colors hover:bg-muted/50 active:bg-muted"
            >
              <span className="flex items-center gap-3">
                <Bell className="h-5 w-5 text-foreground/80" aria-hidden="true" />
                Notifikasi
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>
            <Link
              href="/profil?tab=keamanan"
              className="flex min-h-12 cursor-pointer items-center justify-between rounded-lg px-3 py-3 text-base font-medium text-heading transition-colors hover:bg-muted/50 active:bg-muted"
            >
              <span className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-foreground/80" aria-hidden="true" />
                Keamanan &amp; Masuk
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>
            <Link
              href="/profil?tab=pelanggaran"
              className="flex min-h-12 cursor-pointer items-center justify-between rounded-lg px-3 py-3 text-base font-medium text-heading transition-colors hover:bg-muted/50 active:bg-muted"
            >
              <span className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-foreground/80" aria-hidden="true" />
                Pelanggaran
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      )}
      {activeTab === "notifikasi" && (
        <TabPengaturanAkun bagian="notifikasi" />
      )}
      {activeTab === "keamanan" && (
        <TabPengaturanAkun bagian="keamanan" />
      )}
      {activeTab === "pelanggaran" && (
        <TabPelanggaran refreshKey={accountRefreshKey} />
      )}
      {activeTab === "literasi" && <TabRiwayatMembaca previewLimit={3} />}
      {activeTab === "ulasan" && <TabUlasanAnda />}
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
            maksDurasiPerpanjanganHari={maksDurasiPerpanjanganHari}
            initialSubtab={initialLoanSubtab}
            historyPage={loanHistoryPage}
            historyTotal={loanHistoryTotal}
            historyTotalPages={loanHistoryTotalPages}
            onHistoryPageChange={handleLoanHistoryPageChange}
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
            totalBooks={totalFavorites}
          />
        )
      )}
      {activeTab === "blokir" && <TabDaftarBlokir isBlocked={user.is_blocked} />}
    </>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="hidden lg:block">
        <UtilityBar />
        <Header />
      </div>

      {/* =====================================================================
          MOBILE VIEW (< 768px): Hub Akun ala Gramedia atau Sub-halaman Penuh
         ===================================================================== */}
      <div className="flex flex-1 flex-col lg:hidden">
        {isMobileHub ? (
          <>
            {/* Header Halaman */}
            <header
              className={
                isMobileHeaderScrolled
                  ? "sticky top-0 z-30 flex h-14 items-center border-b border-border/60 bg-card/85 px-4 pt-[env(safe-area-inset-top,0px)] shadow-[0_2px_10px_-2px_rgba(15,23,42,0.12)] backdrop-blur-md transition-[background-color,border-color,box-shadow]"
                  : "sticky top-0 z-30 flex h-14 items-center bg-transparent px-4 pt-[env(safe-area-inset-top,0px)] transition-[background-color,border-color,box-shadow]"
              }
            >
              <h1 className="text-lg font-bold tracking-tight text-heading">Akun</h1>
            </header>

            <main className="flex-1 pb-24">
              {/* Banner Profil Singkat (tap untuk lihat/edit profil) */}
              <div className="relative overflow-hidden bg-primary-soft/25 px-4 pt-5 pb-8">
                <AmbientAsciiBackground variant="contained" />
                <Link
                  href="/profil?tab=data-pribadi"
                  className="relative z-10 flex items-center gap-4 rounded-xl p-1 transition-opacity active:opacity-80"
                >
                  <UserAvatar
                    src={user.foto_url || "/images/defaults/avatar.webp"}
                    nama={user.nama_lengkap}
                    size={80}
                    className="h-20 w-20 border border-border/40 shadow-sm"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate text-base font-bold text-heading">
                      {user.nama_lengkap}
                    </p>
                    <p className="truncate text-xs font-semibold text-primary">
                      {user.kelas_atau_unit}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {user.nomor_induk}
                    </p>
                  </div>
                </Link>
              </div>

              {/* Quick Counter Card (mengambang di bawah banner) */}
              <div className="relative z-20 mx-4 -mt-5 rounded-xl border border-border bg-card shadow-sm">
                <div className="grid grid-cols-2 divide-x divide-border">
                  <Link
                    href="/profil?tab=peminjaman"
                    className="flex items-center px-4 py-3.5 min-h-[56px] transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/40 active:scale-[0.98] rounded-l-xl"
                  >
                    <div className="min-w-0">
                      <span className="block text-[11px] text-muted-foreground">Pinjaman Aktif</span>
                      <span className="text-sm font-bold text-heading">{activeLoansCount} Buku</span>
                    </div>
                  </Link>
                  <Link
                    href="/profil?tab=antrean"
                    className="flex items-center px-4 py-3.5 min-h-[56px] transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/40 active:scale-[0.98] rounded-r-xl"
                  >
                    <div className="min-w-0">
                      <span className="block text-[11px] text-muted-foreground">Antrean</span>
                      <span className="text-sm font-bold text-primary">{activeQueuesCount} Buku</span>
                    </div>
                  </Link>
                </div>
              </div>

              {/* Daftar Menu Utama */}
              <nav aria-label="Menu Akun Mobile" className="mt-4 px-2">
                <div className="space-y-0.5">
                  <Link
                    href="/profil?tab=peminjaman"
                    className="flex min-h-[52px] items-center rounded-lg px-3 py-2.5 text-sm font-medium text-heading transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/50 active:scale-[0.98]"
                  >
                    <span className="flex items-center gap-3.5">
                      <BookMarked className="h-5 w-5 text-foreground/80" />
                      <span>Peminjaman Buku</span>
                    </span>
                  </Link>
                  <Link
                    href="/profil?tab=antrean"
                    className="flex min-h-[52px] items-center rounded-lg px-3 py-2.5 text-sm font-medium text-heading transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/50 active:scale-[0.98]"
                  >
                    <span className="flex items-center gap-3.5">
                      <Clock className="h-5 w-5 text-foreground/80" />
                      <span>Antrean Buku</span>
                    </span>
                  </Link>
                  <Link
                    href="/profil?tab=favorit"
                    className="flex min-h-[52px] items-center rounded-lg px-3 py-2.5 text-sm font-medium text-heading transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/50 active:scale-[0.98]"
                  >
                    <span className="flex items-center gap-3.5">
                      <Heart className="h-5 w-5 text-foreground/80" />
                      <span>Favorit</span>
                    </span>
                  </Link>
                  <Link
                    href="/profil?tab=literasi"
                    className="flex min-h-[52px] items-center rounded-lg px-3 py-2.5 text-sm font-medium text-heading transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/50 active:scale-[0.98]"
                  >
                    <span className="flex items-center gap-3.5">
                      <BookOpen className="h-5 w-5 text-foreground/80" />
                      <span>Pekan Literasi</span>
                    </span>
                  </Link>
                  <Link
                    href="/profil?tab=ulasan"
                    className="flex min-h-[52px] items-center rounded-lg px-3 py-2.5 text-sm font-medium text-heading transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/50 active:scale-[0.98]"
                  >
                    <span className="flex items-center gap-3.5">
                      <Star className="h-5 w-5 text-foreground/80" />
                      <span>Ulasan Anda</span>
                    </span>
                  </Link>
                  <Link
                    href="/profil?tab=data-pribadi"
                    className="flex min-h-[52px] items-center rounded-lg px-3 py-2.5 text-sm font-medium text-heading transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/50 active:scale-[0.98]"
                  >
                    <span className="flex items-center gap-3.5">
                      <User className="h-5 w-5 text-foreground/80" />
                      <span>Akun</span>
                    </span>
                  </Link>
                  {(user.peran === "admin" || user.peran === "admin_master") && (
                    <button
                      type="button"
                      onClick={() => void bukaModeAdmin()}
                      disabled={isSwitchingToAdmin}
                      aria-busy={isSwitchingToAdmin}
                      className="flex min-h-[52px] w-full cursor-pointer items-center rounded-lg bg-primary-soft/50 px-3 py-2.5 text-left text-sm font-semibold text-primary transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-primary-soft active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="flex items-center gap-3.5">
                        <ShieldCheck className="h-5 w-5" />
                        <span>
                          {isSwitchingToAdmin
                            ? "Membuka Mode Admin..."
                            : "Mode Admin"}
                        </span>
                      </span>
                    </button>
                  )}
                </div>

                {/* Divider Tipis -> Layanan & Kebijakan */}
                <div className="my-2 border-t border-border" />

                <div className="space-y-0.5">
                  <Link
                    href="/layanan-dan-ketentuan"
                    className="flex min-h-[52px] items-center rounded-lg px-3 py-2.5 text-sm font-medium text-heading transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/50 active:scale-[0.98]"
                  >
                    <span className="flex items-center gap-3.5">
                      <FileCheck2 className="h-5 w-5 text-foreground/80" />
                      <span>Layanan &amp; Ketentuan</span>
                    </span>
                  </Link>
                  <Link
                    href="/kebijakan-privasi"
                    className="flex min-h-[52px] items-center rounded-lg px-3 py-2.5 text-sm font-medium text-heading transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted/50 active:scale-[0.98]"
                  >
                    <span className="flex items-center gap-3.5">
                      <ShieldCheck className="h-5 w-5 text-foreground/80" />
                      <span>Kebijakan Privasi</span>
                    </span>
                  </Link>
                </div>

                <div className="my-1 flex min-h-[52px] items-center justify-between gap-3 rounded-lg px-3 py-2.5">
                  <label htmlFor="ascii-animation-mobile" className="text-sm font-medium text-heading cursor-pointer">
                    Animasi Latar
                  </label>
                  <Switch
                    id="ascii-animation-mobile"
                    checked={asciiEnabled}
                    onCheckedChange={setAsciiEnabled}
                    disabled={isSavingAscii}
                    aria-label="Animasi Latar beranda"
                  />
                </div>

                {/* Divider Tipis -> Keluar (Konfirmasi) */}
                <div className="my-2 border-t border-border" />

                <button
                  type="button"
                  onClick={() => setIsLogoutConfirmOpen(true)}
                  className="flex w-full min-h-[52px] items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold text-destructive transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-danger-bg/60 active:scale-[0.98] text-left"
                >
                  <span className="flex items-center gap-3.5">
                    <LogOut className="h-5 w-5" />
                    <span>Keluar</span>
                  </span>
                </button>
              </nav>
            </main>

            <MobileNav />
          </>
        ) : (
          <>
            {/* Mobile Sub-page Header: Panah Kembali di Pojok Kiri Atas */}
            <header
              className={
                isMobileHeaderScrolled
                  ? "sticky top-0 z-30 flex h-14 items-center border-b border-border/60 bg-card/85 px-2 pt-[env(safe-area-inset-top,0px)] shadow-[0_2px_10px_-2px_rgba(15,23,42,0.12)] backdrop-blur-md transition-[background-color,border-color,box-shadow]"
                  : "sticky top-0 z-30 flex h-14 items-center bg-transparent px-2 pt-[env(safe-area-inset-top,0px)] transition-[background-color,border-color,box-shadow]"
              }
            >
              <div className="flex min-w-0 items-center gap-1">
                <Link
                  href={
                    activeTab === "notifikasi" ||
                    activeTab === "keamanan" ||
                    activeTab === "pelanggaran"
                      ? "/profil?tab=data-pribadi"
                      : "/profil"
                  }
                  aria-label={
                    activeTab === "notifikasi" ||
                    activeTab === "keamanan" ||
                    activeTab === "pelanggaran"
                      ? "Kembali ke Data Pribadi"
                      : "Kembali ke Akun"
                  }
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted active:scale-95"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Link>
                <h1 className="truncate text-base font-bold text-heading">
                  {activeTab === "data-pribadi"
                    ? "Akun"
                    : TAB_LABELS[activeTab]}
                </h1>
              </div>
            </header>

            <main
              className={
                activeTab === "peminjaman" || activeTab === "antrean" || activeTab === "ulasan"
                  ? "flex-1 pb-24"
                  : activeTab === "favorit"
                    ? "flex-1 px-3 py-4 pb-10 space-y-4"
                    : "flex-1 px-4 py-4 pb-24 space-y-4"
              }
            >
              {renderTabContent()}
            </main>

            {(activeTab === "peminjaman" || activeTab === "antrean" || activeTab === "literasi") && (
              <MobileNav />
            )}
          </>
        )}
      </div>

      {/* =====================================================================
          TABLET & DESKTOP VIEW (>= 768px): Layout Header, Sidebar/Tabs & Footer
         ===================================================================== */}
      <main className="hidden lg:block flex-1 py-8">
        <div className="mx-auto w-[min(calc(100%-48px),1280px)] space-y-6">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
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
            kelas={user.kelas_atau_unit}
            fotoUrl={user.foto_url || null}
          />

          <div className="flex flex-col lg:flex-row gap-4 lg:gap-8 items-start">
            <ProfileSidebar
              activeTab={activeTab}
              onLogout={logout}
            />

            <div className="flex-1 min-w-0 w-full">
              {renderTabContent()}
            </div>
          </div>
        </div>
      </main>

      {/* Dialog Konfirmasi Keluar Akun (Mobile) */}
      <Dialog open={isLogoutConfirmOpen} onOpenChange={setIsLogoutConfirmOpen}>
        <DialogContent showCloseButton={false} className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Keluar dari Akun?</DialogTitle>
            <DialogDescription>
              Sesi Anda di perangkat ini akan diakhiri. Anda dapat masuk kembali kapan saja.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsLogoutConfirmOpen(false)}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                setIsLogoutConfirmOpen(false);
                await logout();
              }}
              className="min-h-[44px]"
            >
              Ya, Keluar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer desktopOnly />
    </div>
  );
}
