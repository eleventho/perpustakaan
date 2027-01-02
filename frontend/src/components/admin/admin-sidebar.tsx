"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { UserAvatar } from "@/components/media/user-avatar";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  ScanLine,
  BookMarked,
  Clock,
  History,
  BookOpen,
  Boxes,
  Users,
  BarChart3,
  Star,
  ShieldCheck,
  FileText,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  ExternalLink,
  User,
  MoreVertical,
  UserCheck,
  CalendarPlus,
  PackageCheck,
  AlertTriangle,
  MapPin,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AdminSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  masterOnly?: boolean;
  badge?: string;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: "UTAMA",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
    ],
  },
  {
    group: "AKTIVITAS",
    items: [
      { label: "Meja Sirkulasi", href: "/admin/sirkulasi", icon: ScanLine },
      { label: "Buku Tamu", href: "/admin/buku-tamu", icon: UserCheck },
      { label: "Pekan Literasi", href: "/admin/literasi", icon: BookOpen },
      { label: "Stock Opname", href: "/admin/stock-opname", icon: PackageCheck },
    ],
  },
  {
    group: "TRANSAKSI",
    items: [
      { label: "Antrean Buku", href: "/admin/reservasi", icon: Clock },
      { label: "Peminjaman Buku", href: "/admin/peminjaman", icon: BookMarked },
      { label: "Pengajuan Perpanjangan", href: "/admin/perpanjangan", icon: CalendarPlus },
      { label: "Transaksi", href: "/admin/transaksi", icon: History },
      { label: "Denda & Pelanggaran", href: "/admin/denda", icon: AlertTriangle },
    ],
  },
  {
    group: "DATA & KOLEKSI",
    items: [
      { label: "Katalog Buku", href: "/admin/buku", icon: BookOpen },
      { label: "Eksemplar", href: "/admin/eksemplar", icon: Boxes },
      { label: "Lokasi Rak", href: "/admin/lokasi-rak", icon: MapPin },
      { label: "Data Warga", href: "/admin/pengguna", icon: Users },
    ],
  },
  {
    group: "PENGELOLAAN",
    items: [
      { label: "Manajemen Ulasan", href: "/admin/ulasan", icon: Star },
      { label: "Laporan & Statistik", href: "/admin/laporan", icon: BarChart3 },
    ],
  },
  {
    group: "SISTEM",
    items: [
      {
        label: "Manajemen Admin",
        href: "/admin/manajemen-admin",
        icon: ShieldCheck,
        masterOnly: true,
      },
      { label: "Audit Log", href: "/admin/audit-log", icon: FileText },
      { label: "Pengaturan", href: "/admin/pengaturan", icon: Settings },
    ],
  },
];

export function AdminSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const { user, logout, switchContext } = useAuth();

  const isMaster = user?.peran === "admin_master";

  const renderNavContent = () => (
    <div className="flex h-full flex-col justify-between overflow-hidden bg-card text-foreground select-none">
      {/* 1. Header Sidebar (Fixed / Shrink-0) */}
      <div className={cn(
        "flex h-16 shrink-0 items-center border-b border-border px-3.5 transition-all duration-200",
        collapsed ? "justify-center px-2" : "justify-between"
      )}>
        {collapsed ? (
          /* Kondisi Collapsed: Default menampilkan Logo BILIK, saat di-hover transisi ke Ikon Sidebar */
          <div className="relative group/toggle flex items-center justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Perluas Sidebar"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-card hover:bg-muted/80 text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer border border-transparent hover:border-border shadow-2xs"
            >
              {/* Logo BILIK (tampil default, memudar saat hover) */}
              <div className="relative flex h-7 w-7 shrink-0 items-center justify-center transition-all duration-200 ease-out group-hover/toggle:opacity-0 group-hover/toggle:scale-75">
                <Image
                  src="/BILIK.webp"
                  alt="Logo BILIK"
                  width={28}
                  height={28}
                  className="object-contain"
                  priority
                />
              </div>

              {/* Ikon Sidebar Expand (tersembunyi default, muncul halus saat hover) */}
              <div className="absolute inset-0 flex items-center justify-center opacity-0 scale-75 transition-all duration-200 ease-out group-hover/toggle:opacity-100 group-hover/toggle:scale-100 text-foreground">
                <PanelLeftOpen className="h-5 w-5 text-foreground" />
              </div>
            </button>

            {/* Tooltip Kanan saat Collapsed */}
            <div
              role="tooltip"
              className="pointer-events-none absolute left-full ml-2.5 z-50 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[11px] font-medium text-background opacity-0 shadow-md transition-opacity duration-150 group-hover/toggle:opacity-100"
            >
              Perluas Sidebar
            </div>
          </div>
        ) : (
          /* Kondisi Expanded: Logo + Brand dan Satu Tombol Ciutkan Berikon Sidebar */
          <>
            <Link
              href="/admin"
              className="flex items-center gap-2.5 overflow-hidden transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
            >
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white border border-border/40">
                <Image
                  src="/BILIK.webp"
                  alt="Logo BILIK"
                  width={34}
                  height={34}
                  className="object-contain"
                  priority
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-base font-bold tracking-tight text-heading leading-tight truncate">
                  BILIK
                </span>
                <span className="text-[10px] font-semibold text-primary uppercase tracking-wider leading-none">
                  Admin
                </span>
              </div>
            </Link>

            {/* Tombol Collapse Tunggal Berikon Sidebar */}
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent hover:border-border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Ciutkan Sidebar"
              title="Ciutkan Sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* 2. Area Menu / Navigasi (Tengah): flex-1 overflow-y-auto */}
      <nav
        aria-label="Navigasi Menu Admin"
        className="flex-1 overflow-y-auto overflow-x-hidden p-2.5 space-y-4 no-scrollbar"
      >
        {NAV_GROUPS.map((group) => {
          // Filter out master-only items jika bukan admin_master
          const visibleItems = group.items.filter(
            (item) => !item.masterOnly || isMaster
          );

          if (visibleItems.length === 0) return null;

          return (
            <div key={group.group} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                  {group.group}
                </div>
              )}
              {collapsed && (
                <div className="h-px bg-border/60 my-2 mx-1" aria-hidden="true" />
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onCloseMobile}
                      className={cn(
                        "group relative flex min-h-11 items-center gap-3 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:min-h-0",
                        collapsed && "justify-center px-0 py-2.5",
                        isActive
                          ? "bg-primary text-white shadow-2xs font-bold"
                          : "text-muted-foreground hover:bg-muted/70 hover:text-heading"
                      )}
                      aria-current={isActive ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          isActive ? "text-white" : "text-muted-foreground group-hover:text-primary"
                        )}
                      />
                      {!collapsed && (
                        <span className="truncate flex-1">{item.label}</span>
                      )}
                      {!collapsed && item.masterOnly && (
                        <span className="shrink-0 rounded bg-amber-500/15 border border-amber-500/30 px-1 py-0.5 text-[9px] font-bold text-amber-700">
                          Master
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* 3. Footer Sidebar (Fixed / Shrink-0) - Profil Pengguna */}
      <div className="shrink-0 border-t border-border p-2.5 bg-card">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                "w-full flex items-center gap-2.5 rounded-lg p-2 text-left hover:bg-muted/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer",
                collapsed && "justify-center p-1"
              )}
              aria-label="Menu akun pengelola"
            >
              <UserAvatar
                src={user?.foto_url}
                nama={user?.nama || "Admin BILIK"}
                size={32}
                className="h-8 w-8 rounded-full ring-1 ring-border shrink-0"
              />
              {!collapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-heading truncate">
                    {user?.nama || "Admin BILIK"}
                  </p>
                  <p className="text-[10.5px] font-medium text-muted-foreground truncate capitalize">
                    {user?.peran === "admin_master"
                      ? "Admin Master"
                      : user?.peran === "admin"
                        ? "Admin Perpustakaan"
                        : "Pengelola"}
                  </p>
                </div>
              )}
              {!collapsed && (
                <MoreVertical className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              )}
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            side={collapsed ? "right" : "top"}
            align={collapsed ? "end" : "start"}
            className="w-56"
          >
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-0.5">
                <span className="text-xs font-bold text-heading">
                  {user?.nama}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  ID: {user?.identitas}
                </span>
                <span className="text-[10px] font-semibold text-primary pt-0.5">
                  {user?.peran === "admin_master"
                    ? "Admin Master (Akses Tertinggi)"
                    : "Admin (Pengelola Perpustakaan)"}
                </span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => void switchContext("warga", "/profil")}
              className="gap-2 cursor-pointer text-xs"
            >
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Profil Akun</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => void switchContext("warga")}
              className="gap-2 cursor-pointer text-xs font-semibold text-primary"
            >
              <ExternalLink className="h-3.5 w-3.5 text-primary" />
              <span>Beralih ke Area Warga</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={logout}
              className="gap-2 cursor-pointer text-xs text-destructive focus:text-destructive"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar Sesi</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky / Fixed Aside */}
      <aside
        aria-label="Sidebar Mode Admin"
        className={cn(
          "hidden lg:block sticky top-0 left-0 h-screen shrink-0 border-r border-border transition-all duration-300 ease-[cubic-bezier(0.2,0,0,1)] z-30",
          collapsed ? "w-17" : "w-65"
        )}
      >
        {renderNavContent()}
      </aside>

      {/* Mobile Backdrop & Drawer */}
      {mobileOpen && (
        <div
          role="presentation"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
        />
      )}
      <aside
        aria-label="Sidebar Drawer Mobile"
        className={cn(
          "fixed top-0 bottom-0 left-0 z-50 w-67.5 border-r border-border bg-card shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)] lg:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {renderNavContent()}
      </aside>
    </>
  );
}
