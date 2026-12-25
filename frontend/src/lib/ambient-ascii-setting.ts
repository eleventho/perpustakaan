"use client";

import * as React from "react";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth-context";

export function usePreferensiAscii() {
  const { user, setPreferensiAnimasiAscii } = useAuth();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = React.useState(false);
  const penggunaId = user?.id ?? null;

  const setEnabled = React.useCallback(
    async (aktif: boolean) => {
      if (!penggunaId) {
        setPreferensiAnimasiAscii(false);
        return;
      }

      setIsSaving(true);
      try {
        const respons = await fetch("/api/v1/profil/animasi-ascii", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ animasi_ascii_beranda: aktif }),
        });
        const hasil = await respons.json();
        if (!respons.ok) {
          throw new Error(hasil?.detail || "Gagal menyimpan pengaturan animasi.");
        }

        const tersimpan = hasil?.data?.animasi_ascii_beranda;
        if (typeof tersimpan !== "boolean") {
          throw new Error("Respons pengaturan animasi tidak valid.");
        }
        setPreferensiAnimasiAscii(tersimpan);
      } catch (error) {
        console.error("Penyimpanan preferensi Animasi ASCII gagal:", error);
        toast({
          message:
            error instanceof Error
              ? error.message
              : "Gagal menyimpan pengaturan animasi.",
          variant: "error",
        });
      } finally {
        setIsSaving(false);
      }
    },
    [penggunaId, setPreferensiAnimasiAscii, toast]
  );

  return {
    enabled: user?.animasi_ascii_beranda ?? false,
    isSaving,
    setEnabled,
  };
}
