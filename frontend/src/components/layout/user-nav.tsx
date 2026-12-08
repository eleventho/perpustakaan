"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/media/user-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useAuth, type AuthUser } from "@/lib/auth-context";
import {
  User,
  BookOpen,
  Clock,
  Heart,
  BarChart2,
  LogOut,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";

interface UserNavProps {
  user: AuthUser;
}

export function UserNav({ user }: UserNavProps) {
  const { logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } catch (error) {
      console.error("Keluar dari akun gagal:", error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring p-0.5 hover:opacity-90 transition-opacity"
        aria-label={`Menu akun ${user.nama}`}
      >
        <UserAvatar
          src={user.foto_path || user.foto_url}
          nama={user.nama}
          size={40}
          className="h-9 w-9 rounded-full ring-2 ring-border shadow-xs hover:ring-primary transition-all"
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-semibold text-foreground leading-none">{user.nama}</p>
            <p className="text-[13px] text-muted-foreground leading-none">
              NISN/NIP: {user.identitas}
            </p>
            <div className="pt-1 flex items-center gap-1.5">
              <Badge variant="soft" className="text-[13px] capitalize font-medium">
                {user.peran}
              </Badge>
              {user.denda_aktif > 0 && (
                <Badge variant="destructive" className="text-[13px]">
                  Denda Rp{user.denda_aktif.toLocaleString("id-ID")}
                </Badge>
              )}
            </div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          {/* Menu Khusus Warga */}
          <DropdownMenuItem asChild>
            <Link href="/pinjaman" className="flex items-center gap-2 w-full cursor-pointer">
              <BookOpen className="h-4 w-4 text-muted-foreground" />
              <span>Pinjaman Saya</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/profil?tab=antrean" className="flex items-center gap-2 w-full cursor-pointer">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>Antrean Buku</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/favorit" className="flex items-center gap-2 w-full cursor-pointer">
              <Heart className="h-4 w-4 text-muted-foreground" />
              <span>Buku Favorit</span>
            </Link>
          </DropdownMenuItem>

          {/* Menu Literasi: Nonaktif Segera Hadir */}
          <DropdownMenuItem
            disabled
            className="flex items-center justify-between opacity-50 cursor-not-allowed text-muted-foreground"
          >
            <div className="flex items-center gap-2">
              <BarChart2 className="h-4 w-4 text-muted-foreground" />
              <span>Analisis Literasi</span>
            </div>
            <span className="text-[13px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
              Segera hadir
            </span>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        {/* Menu Khusus Pengelola Mode Admin (Admin & Admin Master) */}
        {(user.peran === "admin" || user.peran === "admin_master") && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link
                href="/admin"
                className="flex items-center gap-2 w-full text-primary font-bold cursor-pointer bg-primary-soft/50 hover:bg-primary-soft"
              >
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>Mode Admin</span>
                <span className="ml-auto text-[10px] uppercase font-bold text-primary/80">
                  {user.peran === "admin_master" ? "Master" : "Admin"}
                </span>
              </Link>
            </DropdownMenuItem>
          </>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profil" className="flex items-center gap-2 w-full cursor-pointer">
            <User className="h-4 w-4 text-muted-foreground" />
            <span>Profil Pengguna</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(event) => event.preventDefault()}
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex items-center gap-2 w-full text-destructive focus:text-destructive cursor-pointer disabled:cursor-wait"
        >
          {isLoggingOut ? (
            <LoaderCircle aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
          ) : (
            <LogOut aria-hidden="true" className="h-4 w-4" />
          )}
          <span>{isLoggingOut ? "Keluar..." : "Keluar dari Akun"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
