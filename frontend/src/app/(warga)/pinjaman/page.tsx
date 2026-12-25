"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

/**
 * Halaman /pinjaman diarahkan ke tab Peminjaman pada /profil agar terpadu.
 */
export default function PinjamanRedirectPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  React.useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/masuk?next=/profil?tab=peminjaman");
    } else {
      router.replace("/profil?tab=peminjaman");
    }
  }, [user, isLoading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
    </div>
  );
}
