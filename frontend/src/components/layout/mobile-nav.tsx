"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Home, Search, Heart, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  id: "home" | "pencarian" | "favorit" | "akun";
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Beranda", href: "/", icon: Home },
  { id: "pencarian", label: "Pencarian", href: "/pencarian", icon: Search },
  { id: "favorit", label: "Favorit", href: "/profil?tab=favorit", icon: Heart },
  { id: "akun", label: "Akun", href: "/profil", icon: User },
];

function MobileNavInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab");
  const isFavoritTab =
    pathname.startsWith("/favorit") ||
    (pathname.startsWith("/profil") && currentTab === "favorit");

  return (
    <nav
      aria-label="Navigasi Bawah Mobile"
      className="fixed bottom-0 left-0 right-0 z-40 block border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md lg:hidden"
    >
      <div className="flex h-16 items-center justify-around px-2">
        {NAV_ITEMS.map((item) => {
          let isActive = false;
          if (item.id === "home") {
            isActive = pathname === "/";
          } else if (item.id === "pencarian") {
            isActive = pathname.startsWith("/pencarian");
          } else if (item.id === "favorit") {
            isActive = isFavoritTab;
          } else if (item.id === "akun") {
            isActive =
              (pathname.startsWith("/profil") && !isFavoritTab) ||
              pathname.startsWith("/pinjaman");
          }

          const Icon = item.icon;

          return (
            <Link
              key={item.id}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center justify-center py-1 text-center transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] active:scale-95 min-h-[44px] min-w-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md",
                isActive
                  ? "text-primary font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className={cn("h-5 w-5 transition-transform duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)]", isActive && "scale-105")} />
              <span className="text-[12px] mt-1 leading-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileNav() {
  return (
    <React.Suspense fallback={null}>
      <MobileNavInner />
    </React.Suspense>
  );
}
