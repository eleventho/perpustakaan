"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Trash2, Star, MessageSquare } from "lucide-react";
import { BookCover } from "@/components/media/book-cover";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/toast";
import { PaginationControls } from "@/components/admin/pagination-controls";

interface UserReviewItem {
  id: string;
  buku_id: string;
  slug: string;
  judul_buku: string;
  penulis_buku: string;
  cover_url: string | null;
  kategori_nama: string;
  kategori_slug: string;
  rating: number;
  komentar: string;
  tanggal: string;
}

export function TabUlasanAnda() {
  const router = useRouter();
  const { toast } = useToast();
  const [reviews, setReviews] = React.useState<UserReviewItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [error, setError] = React.useState<string | null>(null);

  const [editTarget, setEditTarget] = React.useState<UserReviewItem | null>(null);
  const [editRating, setEditRating] = React.useState(5);
  const [editComment, setEditComment] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<UserReviewItem | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const loadReviews = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/ulasan?saya=1&page=${page}&limit=20`,
        { cache: "no-store" }
      );
      if (!response.ok) throw new Error("Gagal memuat ulasan.");
      const json = await response.json();
      setReviews(Array.isArray(json.data) ? json.data : []);
      setTotal(typeof json.pagination?.total === "number" ? json.pagination.total : 0);
      setTotalPages(
        typeof json.pagination?.total_pages === "number"
          ? Math.max(json.pagination.total_pages, 1)
          : 1
      );
    } catch (loadError) {
      console.error("Profil ulasan GET error:", loadError);
      setError("Ulasan Anda belum dapat dimuat. Coba lagi.");
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReviews();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadReviews]);

  const handleEditAction = (item: UserReviewItem) => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      router.push(`/profil/ulasan/${item.buku_id}`);
      return;
    }
    setEditTarget(item);
    setEditRating(item.rating);
    setEditComment(item.komentar);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || isSaving) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/ulasan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buku_id: editTarget.buku_id,
          rating: editRating,
          komentar: editComment.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: json?.detail || "Gagal memperbarui ulasan.", variant: "error" });
        return;
      }

      setReviews((prev) =>
        prev.map((r) =>
          r.id === editTarget.id
            ? { ...r, rating: editRating, komentar: editComment.trim() }
            : r
        )
      );
      setEditTarget(null);
      toast({ message: "Ulasan berhasil diperbarui.", variant: "success" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await fetch(
        `/api/v1/ulasan?buku_id=${encodeURIComponent(deleteTarget.buku_id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        toast({ message: "Gagal menghapus ulasan.", variant: "error" });
        return;
      }

      setReviews((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast({ message: "Ulasan berhasil dihapus.", variant: "success" });
      if (reviews.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await loadReviews();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="hidden lg:block">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-heading">
          Ulasan Anda
        </h2>
      </div>

      <div className="bg-background md:bg-card md:rounded-xl md:border md:border-border md:p-6 md:shadow-xs">
        {error ? (
          <div role="alert" className="p-4 text-sm text-destructive">
            <p>{error}</p>
            <Button type="button" variant="outline" className="mt-3 min-h-[44px]" onClick={() => void loadReviews()}>
              Coba lagi
            </Button>
          </div>
        ) : isLoading ? (
          <div className="flex justify-center py-12">
            <div className="h-7 w-7 animate-spin rounded-full border-3 border-primary border-t-transparent" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="px-4 py-12 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-heading">Belum Ada Ulasan</p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Anda belum menulis ulasan untuk buku mana pun.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="mt-2">
              <Link href="/pencarian">Jelajahi Koleksi Buku</Link>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {reviews.map((rev) => {
              const formattedDate = new Date(rev.tanggal).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
              });

              return (
                <article key={rev.id} className="p-4 sm:px-5 sm:py-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <Link
                        href={`/buku/${rev.slug}`}
                        className="relative w-14 sm:w-16 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-muted/20 shadow-xs"
                      >
                        <BookCover
                          src={rev.cover_url}
                          judul={rev.judul_buku}
                          kategoriSlug={rev.kategori_slug}
                          fit="cover"
                          borderless
                          className="w-full aspect-[2/3]"
                        />
                      </Link>

                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs text-muted-foreground">{formattedDate}</p>
                        <Link
                          href={`/buku/${rev.slug}`}
                          className="block text-sm sm:text-base font-bold text-heading hover:text-primary transition-colors leading-snug line-clamp-2"
                        >
                          {rev.judul_buku}
                        </Link>
                        <div className="flex items-center gap-0.5 pt-0.5" aria-label={`Rating ${rev.rating} dari 5`}>
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`h-4 w-4 ${
                                s <= rev.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "fill-muted text-muted-foreground/30"
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Opsi ulasan ${rev.judul_buku}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted hover:text-heading active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                        >
                          <MoreHorizontal className="h-5 w-5" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem
                          onClick={() => handleEditAction(rev)}
                          className="gap-2 text-xs font-medium cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Ubah</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setDeleteTarget(rev)}
                          className="gap-2 text-xs font-medium text-destructive focus:text-destructive cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <p className="text-xs sm:text-sm leading-relaxed text-foreground/90 whitespace-pre-line">
                    {rev.komentar}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
      {!error && !isLoading && reviews.length > 0 && (
        <PaginationControls
          page={page}
          totalPages={totalPages}
          total={total}
          limit={20}
          itemCount={reviews.length}
          label="Navigasi ulasan Anda"
          onPageChange={setPage}
        />
      )}

      {/* Dialog Ubah Ulasan (Desktop, lebih leluasa) */}
      <Dialog open={editTarget !== null} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent showCloseButton={false} className="sm:max-w-xl p-6">
          <DialogHeader>
            <DialogTitle>Ubah Ulasan</DialogTitle>
            <DialogDescription>
              Perbarui penilaian dan ulasan Anda untuk buku <strong>{editTarget?.judul_buku}</strong>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="space-y-5 py-2">
            <div className="space-y-2 text-center">
              <label className="text-xs font-semibold text-foreground block">
                Penilaian Bintang
              </label>
              <div className="flex items-center justify-center gap-2.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setEditRating(s)}
                    className="p-1.5 rounded-lg transition-transform hover:scale-110 active:scale-95 focus:outline-none cursor-pointer"
                    aria-label={`${s} bintang`}
                  >
                    <Star
                      className={`h-7 w-7 transition-colors ${
                        s <= editRating
                          ? "fill-amber-400 text-amber-400"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="edit-ulasan-komentar" className="text-xs font-semibold text-foreground block">
                Isi Ulasan
              </label>
              <textarea
                id="edit-ulasan-komentar"
                rows={6}
                required
                minLength={3}
                maxLength={500}
                value={editComment}
                onChange={(e) => setEditComment(e.target.value)}
                disabled={isSaving}
                className="w-full rounded-lg border border-border bg-background p-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-y leading-relaxed"
              />
              <p className="text-right text-[11px] text-muted-foreground">
                {editComment.length}/500 karakter
              </p>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
                disabled={isSaving}
                className="min-h-[42px]"
              >
                Batal
              </Button>
              <Button
                type="submit"
                loading={isSaving}
                loadingText="Menyimpan..."
                className="min-h-[42px]"
              >
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Ulasan */}
      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent showCloseButton={false} className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus Ulasan?</DialogTitle>
            <DialogDescription>
              Ulasan Anda untuk buku <strong>{deleteTarget?.judul_buku}</strong> akan dihapus permanen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
              className="min-h-[42px]"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              loading={isDeleting}
              loadingText="Menghapus..."
              className="min-h-[42px]"
            >
              Ya, Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
