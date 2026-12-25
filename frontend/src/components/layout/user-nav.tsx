"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/media/user-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth, type AuthUser } from "@/lib/auth-context";
import { usePreferensiAscii } from "@/lib/ambient-ascii-setting";
import { Switch } from "@/components/ui/switch";
import {
  User,
  BookOpen,
  Clock,
  Heart,
  Sparkles,
  Star,
  LogOut,
  ShieldCheck,
} from "lucide-react";

interface UserNavProps {
  user: AuthUser;
}

export function UserNav({ user }: UserNavProps) {
  const { logout, switchContext } = useAuth();
  const [isSwitchingToAdmin, setIsSwitchingToAdmin] = React.useState(false);
  const {
    enabled: asciiEnabled,
    isSaving: isSavingAscii,
    setEnabled: setAsciiEnabled,
  } = usePreferensiAscii();

  const bukaModeAdmin = async () => {
    if (isSwitchingToAdmin) return;

    setIsSwitchingToAdmin(true);
    try {
      await switchContext(
        user.peran === "admin_master" ? "admin_master" : "admin"
      );
    } finally {
      setIsSwitchingToAdmin(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring p-0.5 hover:opacity-90 transition-opacity cursor-pointer"
        aria-label={`Menu akun ${user.nama}`}
      >
        <UserAvatar
          src={user.foto_path || user.foto_url}
          nama={user.nama}
          size={40}
          className="h-9 w-9 rounded-full border border-border/40 shadow-sm hover:shadow-md transition-all"
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64 p-2">
        {/* Kartu Profil Atas: Foto, Nama & NIS */}
        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/40 p-3 mb-1.5">
          <UserAvatar
            src={user.foto_path || user.foto_url}
            nama={user.nama}
            size={40}
            className="h-10 w-10 rounded-full border border-border/40 shadow-sm shrink-0"
          />
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-sm font-bold text-heading leading-tight truncate">
              {user.nama}
            </p>
            <p className="text-xs font-mono text-muted-foreground leading-tight">
              {user.identitas}
            </p>
          </div>
        </div>

        {/* Highlight Mode Admin (hanya tampil jika Admin / Admin Master) */}
        {(user.peran === "admin" || user.peran === "admin_master") && (
          <DropdownMenuItem
            onSelect={() => void bukaModeAdmin()}
            disabled={isSwitchingToAdmin}
            className="mb-1 flex w-full cursor-pointer items-center gap-2.5 rounded-lg bg-primary-soft/70 font-semibold text-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
            <span>
              {isSwitchingToAdmin ? "Membuka Mode Admin..." : "Mode Admin"}
            </span>
          </DropdownMenuItem>
        )}

        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/profil?tab=peminjaman" className="flex items-center gap-2.5 w-full cursor-pointer">
              <BookOpen className="h-4 w-4 text-muted-foreground" />
              <span>Pinjaman Saya</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/profil?tab=antrean" className="flex items-center gap-2.5 w-full cursor-pointer">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>Antrean Buku</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/favorit" className="flex items-center gap-2.5 w-full cursor-pointer">
              <Heart className="h-4 w-4 text-muted-foreground" />
              <span>Buku Favorit</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/profil?tab=literasi" className="flex items-center gap-2.5 w-full cursor-pointer">
              <Sparkles className="h-4 w-4 text-muted-foreground" />
              <span>Pekan Literasi</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/profil?tab=ulasan" className="flex items-center gap-2.5 w-full cursor-pointer">
              <Star className="h-4 w-4 text-muted-foreground" />
              <span>Ulasan Anda</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link href="/profil" className="flex items-center gap-2.5 w-full cursor-pointer">
            <User className="h-4 w-4 text-muted-foreground" />
            <span>Kelola Profil Akun</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <div className="flex min-h-11 items-center justify-between gap-3 px-2 py-1.5">
          <label htmlFor="ascii-animation-desktop" className="text-sm font-medium text-heading cursor-pointer">
            Animasi Latar
          </label>
          <Switch
            id="ascii-animation-desktop"
            checked={asciiEnabled}
            onCheckedChange={setAsciiEnabled}
            disabled={isSavingAscii}
            aria-label="Animasi Latar beranda"
          />
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={logout}
          className="flex items-center gap-2.5 text-destructive focus:text-destructive focus:bg-danger-bg cursor-pointer font-medium"
        >
          <LogOut className="h-4 w-4" />
          <span>Keluar Sesi</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
