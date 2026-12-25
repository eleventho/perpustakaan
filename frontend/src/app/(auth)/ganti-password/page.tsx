"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { AlertCircle, CheckCircle2, KeyRound, Eye, EyeOff } from "lucide-react";

export default function GantiPasswordPage() {
  const router = useRouter();
  const { user, isLoading, refreshSession } = useAuth();

  const [passwordLama, setPasswordLama] = React.useState("");
  const [passwordBaru, setPasswordBaru] = React.useState("");
  const [konfirmasi, setKonfirmasi] = React.useState("");
  const [showPass, setShowPass] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!isLoading && !user && !successMsg) {
      router.replace("/masuk?next=/ganti-password");
    }
  }, [isLoading, user, successMsg, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (passwordBaru !== konfirmasi) {
      setErrorMsg("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/v1/auth/ganti-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password_lama: passwordLama,
          password_baru: passwordBaru,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.detail || "Gagal memperbarui kata sandi.");
        return;
      }

      setSuccessMsg(
        "Kata sandi berhasil diperbarui. Masuk kembali menggunakan kata sandi baru."
      );
      await refreshSession();
    } catch {
      setErrorMsg("Terjadi kesalahan saat menghubungi server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successMsg && !user) {
    return (
      <main className="min-h-screen flex flex-col justify-center items-center bg-muted/30 px-4 py-12 font-sans">
        <section
          role="status"
          className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
            <div className="space-y-1">
              <h1 className="text-lg font-bold text-heading">Kata Sandi Diperbarui</h1>
              <p className="text-sm text-muted-foreground">{successMsg}</p>
            </div>
          </div>
          <Button
            type="button"
            className="w-full min-h-11"
            onClick={() => router.replace("/masuk")}
          >
            Masuk kembali
          </Button>
        </section>
      </main>
    );
  }

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-muted/30 px-4 py-12 font-sans">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-heading">Perbarui Kata Sandi</h1>
            <p className="text-xs text-muted-foreground">
              {user.wajib_ganti_password
                ? "Wajib mengganti kata sandi awal sebelum melanjutkan."
                : `${user.nama_lengkap} (${user.nomor_induk})`}
            </p>
          </div>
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

        {successMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="pass-lama" className="text-xs font-semibold text-foreground">
              Kata Sandi Saat Ini
            </label>
            <input
              id="pass-lama"
              type={showPass ? "text" : "password"}
              required
              value={passwordLama}
              onChange={(e) => setPasswordLama(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pass-baru" className="text-xs font-semibold text-foreground">
              Kata Sandi Baru
            </label>
            <div className="relative">
              <input
                id="pass-baru"
                type={showPass ? "text" : "password"}
                required
                value={passwordBaru}
                onChange={(e) => setPasswordBaru(e.target.value)}
                className="w-full rounded-lg border border-border bg-background pl-3.5 pr-10 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="button"
                onClick={() => setShowPass((p) => !p)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Tampilkan atau sembunyikan kata sandi"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Minimal 8 karakter, mengandung huruf kapital, huruf kecil, angka, dan karakter spesial.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pass-konfirmasi" className="text-xs font-semibold text-foreground">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              id="pass-konfirmasi"
              type={showPass ? "text" : "password"}
              required
              value={konfirmasi}
              onChange={(e) => setKonfirmasi(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <Button
            type="submit"
            loading={isSubmitting}
            loadingText="Menyimpan..."
            className="w-full h-11 font-semibold text-sm"
          >
            Simpan Kata Sandi Baru
          </Button>
        </form>
      </div>
    </div>
  );
}
