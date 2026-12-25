"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export default function WargaWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  React.useEffect(() => {
    if (
      !isLoading &&
      user &&
      user.konteks_peran_aktif !== "warga" &&
      (user.peran === "admin" || user.peran === "admin_master")
    ) {
      router.replace("/admin");
    }
  }, [isLoading, router, user]);

  if (
    isLoading ||
    (user &&
      user.konteks_peran_aktif !== "warga" &&
      (user.peran === "admin" || user.peran === "admin_master"))
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm font-medium text-muted-foreground">
          Memuat Workspace...
        </p>
      </div>
    );
  }

  return children;
}
