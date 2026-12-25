"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  BookOpen,
  BookMarked,
  Clock,
  Heart,
  User,
  ShieldAlert,
  Star,
  LogOut,
  Bell,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";

export type ProfileTab =
  | "dashboard"
  | "peminjaman"
  | "antrean"
  | "literasi"
  | "ulasan"
  | "favorit"
  | "data-pribadi"
  | "notifikasi"
  | "keamanan"
  | "pelanggaran"
  | "blokir";

interface ProfileSidebarProps {
  activeTab: ProfileTab;
  hasBlockingRecord?: boolean;
  onLogout?: () => void;
}

interface MenuItem {
  id: ProfileTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

export function ProfileSidebar({
  activeTab,
  hasBlockingRecord = false,
  onLogout,
}: ProfileSidebarProps) {
  const sections: MenuSection[] = [
    {
      title: "RINGKASAN",
      items: [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      ],
    },
    {
      title: "AKTIVITAS PERPUSTAKAAN",
      items: [
        { id: "peminjaman", label: "Peminjaman Buku", icon: BookMarked },
        { id: "antrean", label: "Antrean Buku", icon: Clock },
        { id: "literasi", label: "Pekan Literasi", icon: BookOpen },
        { id: "ulasan", label: "Ulasan Anda", icon: Star },
        { id: "favorit", label: "Buku Favorit", icon: Heart },
      ],
    },
    {
      title: "AKUN",
      items: [
        { id: "data-pribadi", label: "Data Pribadi", icon: User },
        { id: "notifikasi", label: "Notifikasi", icon: Bell },
        { id: "keamanan", label: "Keamanan & Masuk", icon: ShieldCheck },
        { id: "pelanggaran", label: "Pelanggaran", icon: AlertTriangle },
      ],
    },
    ...(hasBlockingRecord || activeTab === "blokir"
      ? [
        {
          title: "LAINNYA",
          items: [
            { id: "blokir" as ProfileTab, label: "Daftar Blokir", icon: ShieldAlert },
          ],
        },
      ]
      : []),
  ];

  // Flattened items for mobile horizontal bar
  const allItems = sections.flatMap((s) => s.items);

  return (
    <aside aria-label="Navigasi Menu Profil" className="w-full max-w-full overflow-hidden lg:overflow-visible lg:w-64 shrink-0">
      {/* Mobile Horizontal Navigation Tabs */}
      <nav
        aria-label="Menu Profil Mobile"
        className="flex lg:hidden items-center gap-1.5 w-full max-w-full overflow-x-auto pb-2 scrollbar-none border-b border-border mb-4"
      >
        {allItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <Link
              key={item.id}
              href={`/profil?tab=${item.id}`}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors shrink-0",
                isActive
                  ? "bg-primary-soft text-primary font-bold shadow-2xs"
                  : "bg-card text-secondary-text hover:text-heading border border-border"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors shrink-0 bg-card text-destructive border border-destructive/30 hover:bg-danger-bg"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Keluar Sesi</span>
          </button>
        )}
      </nav>

      {/* Desktop Vertical Sidebar */}
      <div className="hidden lg:block bg-card rounded-xl border border-border p-3.5 shadow-xs space-y-5">
        {sections.map((section) => (
          <div key={section.title} className="space-y-1">
            <h2 className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase px-3 py-1">
              {section.title}
            </h2>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={`/profil?tab=${item.id}`}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 min-h-[40px] rounded-lg text-xs transition-all text-left",
                      isActive
                        ? "bg-primary-soft text-primary font-bold shadow-2xs"
                        : "text-secondary-text hover:text-heading hover:bg-muted font-medium"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        isActive ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {/* Tombol Logout Sesi */}
        {onLogout && (
          <div className="pt-2 border-t border-border">
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-3 py-2.5 min-h-[40px] rounded-lg text-xs font-medium text-destructive hover:bg-danger-bg transition-colors text-left"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Keluar Sesi</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
