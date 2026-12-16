"use client";

import * as React from "react";
import { UserAvatar } from "@/components/media/user-avatar";
import { AmbientAsciiBackground } from "@/components/layout/ambient-ascii-background";

interface ProfileBannerProps {
  nama: string;
  identitas: string;
  kelas: string;
  fotoUrl?: string | null;
}

export function ProfileBanner({
  nama,
  identitas,
  kelas,
  fotoUrl,
}: ProfileBannerProps) {
  return (
    <section
      aria-label="Informasi Banner Profil"
      className="relative overflow-hidden rounded-xl border border-border bg-card p-3.5 md:p-6 shadow-xs"
    >
      <AmbientAsciiBackground variant="contained" />
      <div className="relative z-10 flex items-center gap-3 md:gap-6">
        {/* Foto Profil Berbentuk Lingkaran */}
        <div className="relative h-14 w-14 md:h-20 md:w-20 shrink-0 overflow-hidden rounded-full border border-border/40 bg-background shadow-sm">
          <UserAvatar
            src={fotoUrl || "/images/defaults/avatar.webp"}
            nama={nama}
            size={64}
            className="h-full w-full object-cover"
          />
        </div>

        {/* Informasi Ringkas: Nama, Kelas, NIS */}
        <div className="min-w-0 flex-1 space-y-0.5">
          <h1 className="text-lg md:text-2xl font-bold tracking-tight text-heading truncate">
            {nama}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-primary">
            {kelas}
          </p>
          <p className="text-xs sm:text-sm font-mono text-muted-foreground">
            {identitas}
          </p>
        </div>
      </div>
    </section>
  );
}
