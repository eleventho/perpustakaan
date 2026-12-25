"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminTopbar } from "@/components/admin/admin-topbar";
import { AdminFloatingUtility } from "@/components/admin/utility-panel";
import { useAuth } from "@/lib/auth-context";

export default function AdminWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  // Guard Akses Mode Admin: Hanya untuk peran admin atau admin_master
  React.useEffect(() => {
    if (!isLoading && user) {
      if (
        (user.peran !== "admin" && user.peran !== "admin_master") ||
        user.konteks_peran_aktif === "warga"
      ) {
        router.replace("/");
      }
    } else if (!isLoading && !user) {
      router.replace("/masuk?next=/admin");
    }
  }, [user, isLoading, router]);

  if (
    isLoading ||
    !user ||
    (user.peran !== "admin" && user.peran !== "admin_master") ||
    user.konteks_peran_aktif === "warga"
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-primary">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
          <span className="text-xs font-semibold text-muted-foreground">
            Memuat Workspace Admin...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground antialiased font-sans">
      {/* 1. Sidebar Kiri (Sticky / Fixed h-screen) */}
      <AdminSidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* 2. Area Konten Utama Sebelah Kanan (Topbar + Main Content) */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Topbar Atas */}
        <AdminTopbar
          onToggleMobileMenu={() => setMobileOpen((open) => !open)}
        />

        {/* Konten Halaman */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden">
          <div className="mx-auto w-full max-w-[1440px] space-y-6">
            {children}
          </div>
        </main>
      </div>

      {/* 3. Modular Floating Utility Panel (Sisi Kanan) */}
      <AdminFloatingUtility />
    </div>
  );
}
