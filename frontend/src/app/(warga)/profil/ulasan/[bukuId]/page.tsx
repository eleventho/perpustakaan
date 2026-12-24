"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Star } from "lucide-react";
import { BookCover } from "@/components/media/book-cover";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast";

interface ReviewDetailItem {
  id: string;
  buku_id: string;
  judul_buku: string;
  penulis_buku: string;
  cover_url: string | null;
  kategori_slug: string;
  rating: number;
  komentar: string;
}

export default function EditUlasanPage() {
  const params = useParams<{ bukuId: string }>();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();

  const [item, setItem] = React.useState<ReviewDetailItem | null>(null);
  const [rating, setRating] = React.useState(5);
  const [komentar, setKomentar] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/masuk?next=/profil/ulasan/${params.bukuId}`);
      return;
    }
    if (authLoading || !user) return;

    let cancelled = false;
    fetch(
      `/api/v1/ulasan?saya=1&buku_id=${encodeURIComponent(params.bukuId)}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !Array.isArray(json?.data)) return;
        const found = json.data.find(
          (r: Record<string, unknown>) => String(r.buku_id) === params.bukuId
        );
        if (found) {
          setItem(found as ReviewDetailItem);
          setRating(Number(found.rating || 5));
          setKomentar(String(found.komentar || ""));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, params.bukuId, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item || isSaving) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/ulasan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buku_id: item.buku_id,
          rating,
          komentar: komentar.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: json?.detail || "Gagal memperbarui ulasan.", variant: "error" });
        return;
      }

      toast({ message: "Ulasan berhasil diperbarui.", variant: "success" });
      router.push("/profil?tab=ulasan");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 flex h-14 items-center bg-card px-2 pt-[env(safe-area-inset-top,0px)] shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)]">
        <Link
          href="/profil?tab=ulasan"
          aria-label="Kembali ke Ulasan Anda"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="truncate text-base font-bold text-heading">Ubah Ulasan</h1>
      </header>

      <main className="flex-1 p-4 pb-10">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
          </div>
        ) : !item ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-heading">Ulasan tidak ditemukan</p>
            <Button asChild variant="outline" size="sm">
              <Link href="/profil?tab=ulasan">Kembali ke Ulasan Anda</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mx-auto max-w-xl space-y-6">
            <div className="flex items-center gap-3.5 border-b border-border pb-4">
              <div className="relative w-14 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-muted/20 shadow-xs">
                <BookCover
                  src={item.cover_url}
                  judul={item.judul_buku}
                  kategoriSlug={item.kategori_slug}
                  fit="cover"
                  borderless
                  className="w-full aspect-[2/3]"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <h2 className="text-sm font-bold text-heading leading-snug line-clamp-2">
                  {item.judul_buku}
                </h2>
                <p className="text-xs text-muted-foreground truncate">{item.penulis_buku}</p>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-heading">Penilaian Bintang</span>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg transition-transform active:scale-95 focus:outline-none"
                    aria-label={`${s} bintang`}
                  >
                    <Star
                      className={`h-7 w-7 transition-colors ${
                        s <= rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="mobile-edit-ulasan" className="block text-xs font-semibold text-heading">
                Isi Ulasan
              </label>
              <textarea
                id="mobile-edit-ulasan"
                rows={7}
                required
                minLength={3}
                maxLength={500}
                value={komentar}
                onChange={(e) => setKomentar(e.target.value)}
                disabled={isSaving}
                placeholder="Tuliskan kesan dan penilaian Anda tentang buku ini..."
                className="w-full rounded-xl border border-border bg-card p-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary leading-relaxed"
              />
              <p className="text-right text-[11px] text-muted-foreground">
                {komentar.length}/500 karakter
              </p>
            </div>

            <div className="flex gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/profil?tab=ulasan")}
                disabled={isSaving}
                className="min-h-[44px] flex-1"
              >
                Batal
              </Button>
              <Button
                type="submit"
                loading={isSaving}
                loadingText="Menyimpan..."
                className="min-h-[44px] flex-1"
              >
                Simpan Perubahan
              </Button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
