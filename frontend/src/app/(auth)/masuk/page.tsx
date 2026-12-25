"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { tentukanTujuanLokal } from "@/lib/tujuan-pengalihan";
import { AmbientAsciiBackground } from "@/components/layout/ambient-ascii-background";
import { Button } from "@/components/ui/button";
import { LogIn, AlertCircle, Eye, EyeOff } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = tentukanTujuanLokal(searchParams.get("next"));
  const { login } = useAuth();

  const [nomorInduk, setNomorInduk] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const result = await login(nomorInduk, password);
      if (result.ok) {
        if (result.wajib_ganti_password) {
          router.push("/ganti-password");
        } else {
          router.push(nextUrl);
        }
        router.refresh();
      } else {
        setErrorMsg(result.error || "Nomor Induk atau kata sandi tidak sesuai.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-center items-center px-4 py-12 font-sans">
      <AmbientAsciiBackground />
      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link
            href="/"
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg p-1"
          >
            <Image
              src="/BILIK.webp"
              alt="Logo BILIK"
              width={44}
              height={44}
              className="object-contain"
              priority
            />
            <div className="text-left">
              <div className="text-xl font-bold tracking-tight text-heading leading-none">
                BILIK
              </div>
              <div className="text-[11px] font-medium text-muted-foreground mt-0.5">
                Perpustakaan Digital SMK TI BAZMA
              </div>
            </div>
          </Link>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card/85 p-6 sm:p-8 shadow-sm backdrop-blur-md space-y-5">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-heading">Masuk ke Akun</h1>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="nomor-induk" className="text-xs font-semibold text-foreground">
                Nomor Induk (NISN / NIP)
              </label>
              <input
                id="nomor-induk"
                type="text"
                required
                autoComplete="username"
                value={nomorInduk}
                onChange={(e) => setNomorInduk(e.target.value)}
                placeholder="Masukkan Nomor Induk"
                className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="kata-sandi" className="text-xs font-semibold text-foreground">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="kata-sandi"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-lg border border-border bg-background pl-3.5 pr-10 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              loading={isSubmitting}
              loadingText="Memverifikasi..."
              className="w-full h-11 font-semibold text-sm gap-2"
            >
              <LogIn className="h-4 w-4" />
              <span>{isSubmitting ? "Memverifikasi..." : "Masuk"}</span>
            </Button>
          </form>
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="text-xs font-medium text-muted-foreground hover:text-primary transition-colors"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function MasukPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
        </div>
      }
    >
      <LoginForm />
    </React.Suspense>
  );
}
