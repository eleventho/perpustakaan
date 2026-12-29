"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu } from "lucide-react";
import { useNotifications } from "@/lib/notification-context";

interface AdminTopbarProps {
  onToggleMobileMenu: () => void;
}

const PAGE_CONTEXT_TITLES: Record<string, string> = {
  "/admin": "Dashboard",
  "/admin/sirkulasi": "Meja Sirkulasi",
  "/admin/buku-tamu": "Buku Tamu",
  "/admin/peminjaman": "Daftar Peminjaman",
  "/admin/reservasi": "Antrean & Pengajuan",
  "/admin/transaksi": "Riwayat Transaksi",
  "/admin/denda": "Denda & Pelanggaran",
  "/admin/buku": "Katalog Buku",
  "/admin/eksemplar": "Eksemplar Fisik",
  "/admin/stock-opname": "Stock Opname",
  "/admin/pengguna": "Data Warga",
  "/admin/laporan": "Laporan & Statistik",
  "/admin/ulasan": "Manajemen Ulasan",
  "/admin/manajemen-admin": "Manajemen Admin",
  "/admin/audit-log": "Audit Log",
  "/admin/pengaturan": "Pengaturan Sistem",
  "/admin/literasi": "Program Literasi",
  "/admin/notifikasi": "Pusat Notifikasi Admin",
};

export function AdminTopbar({ onToggleMobileMenu }: AdminTopbarProps) {
  const pathname = usePathname();
  const { unreadCount } = useNotifications();

  // Waktu & Tanggal Live Aktual (Zona Asia/Jakarta)
  const [currentTime, setCurrentTime] = React.useState<string>("");
  const [currentDate, setCurrentDate] = React.useState<string>("");

  React.useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();
      // Format Jam HH:MM:SS
      const timeStr = now.toLocaleTimeString("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
      // Format Tanggal: Sabtu, 28 November 2026
      const dateStr = now.toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });

      setCurrentTime(timeStr);
      setCurrentDate(dateStr);
    };

    updateDateTime();
    const interval = setInterval(updateDateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const pageTitle =
    PAGE_CONTEXT_TITLES[pathname] ||
    PAGE_CONTEXT_TITLES[
      Object.keys(PAGE_CONTEXT_TITLES).find(
        (key) => key !== "/admin" && pathname.startsWith(key)
      ) || "/admin"
    ] ||
    "Mode Admin";

  return (
    <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between border-b border-border bg-card/95 px-4 sm:px-6 backdrop-blur-md">
      {/* Sisi Kiri: Menu Hamburger Mobile + Nama Halaman / Konteks Workspace */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
          aria-label="Buka menu navigasi"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex flex-col min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-heading truncate leading-tight">
            {pageTitle}
          </h1>
          <span className="text-[10.5px] font-medium text-muted-foreground hidden sm:block">
            Workspace Administrasi &amp; Operasional BILIK
          </span>
        </div>
      </div>

      {/* Sisi Kanan: Ikon Notifikasi + Jam Aktual & Tanggal Asia/Jakarta */}
      <div className="flex items-center gap-3.5 sm:gap-5 shrink-0">
        {/* Ikon Notifikasi Menuju /admin/notifikasi */}
        <Link
          href="/admin/notifikasi"
          className="relative flex h-9 w-9 items-center justify-center rounded-full text-foreground hover:bg-muted/70 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          aria-label={
            unreadCount > 0
              ? `Notifikasi Admin (${unreadCount} belum dibaca)`
              : "Notifikasi Admin"
          }
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex min-w-[17px] h-[17px] px-1 items-center justify-center rounded-full bg-primary text-[9.5px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Link>

        {/* Separator Tipis */}
        <div className="h-6 w-px bg-border/80 hidden sm:block" aria-hidden="true" />

        {/* Jam & Tanggal Aktual */}
        <div className="flex flex-col items-end leading-none">
          <span className="font-mono text-xs sm:text-sm font-extrabold text-heading tracking-tight">
            {currentTime || "21:37:45"}
          </span>
          <span className="text-[10.5px] font-medium text-muted-foreground mt-0.5 hidden sm:block">
            {currentDate || "Sabtu, 28 November 2026"}
          </span>
        </div>
      </div>
    </header>
  );
}
