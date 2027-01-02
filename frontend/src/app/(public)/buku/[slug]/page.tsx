"use client";

import * as React from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BookCover } from "@/components/media/book-cover";
import { BookCard } from "@/components/book/book-card";
import { UserAvatar } from "@/components/media/user-avatar";
import { RatingBintang } from "@/components/review/rating-bintang";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth, type AuthUser } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import { ALASAN_LAPORAN_OPTIONS, type AlasanLaporanKey } from "@/lib/review-report";
import type { BookDetailItem, BookItem } from "@/types/library";

interface LocalReview {
  id: string;
  buku_id: string;
  pengguna_id: string;
  pengguna_nama: string;
  pengguna_avatar: string | null;
  rating: number;
  tanggal: string;
  isi: string;
  foto_url: string | null;
  berguna_count: number;
  user_voted: "ya" | "tidak" | null;
}
import {
  ArrowLeft,
  ChevronRight,
  Star,
  Clock,
  Users,
  ArrowRight,
  MoreVertical,
  ThumbsUp,
  ThumbsDown,
  Check,
  ChevronLeft,
  Heart,
  LoaderCircle,
  X,
  Flag,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface BookDetailPageProps {
  params: Promise<{ slug: string }>;
}

type BookDetailLoadResult =
  | { kind: "success"; detail: BookDetailItem }
  | { kind: "not_found" }
  | { kind: "error" };

function hitungInsetAtasSampul(lebar: number, tinggi: number): number {
  const rasioBingkai = 2 / 3;
  return Math.max(0, (1 - rasioBingkai / (lebar / tinggi)) * 50);
}

export default function BookDetailPage({ params }: BookDetailPageProps) {
  const { slug } = React.use(params);
  const router = useRouter();
  const { user, refreshSession } = useAuth();
  const { toast } = useToast();

  const [book, setBook] = React.useState<BookDetailItem | null>(null);
  const [relatedBooks, setRelatedBooks] = React.useState<BookItem[]>([]);
  const [isLoadingBook, setIsLoadingBook] = React.useState(true);
  const [isNotFound, setIsNotFound] = React.useState(false);
  const [bookLoadError, setBookLoadError] = React.useState<string | null>(null);

  const [activeImageIndex, setActiveImageIndex] = React.useState(0);
  const [isCoverFullscreenOpen, setIsCoverFullscreenOpen] = React.useState(false);
  const [insetAtasSampul, setInsetAtasSampul] = React.useState(0);
  const [selectedDuration, setSelectedDuration] = React.useState<number>(7);
  const [durationType, setDurationType] = React.useState<"7" | "custom">("7");
  const [customDays, setCustomDays] = React.useState("14");
  const [isFavorited, setIsFavorited] = React.useState(false);

  const [actionType, setActionType] = React.useState<"booking" | "antre" | null>(null);
  const [isSubmittingAction, setIsSubmittingAction] = React.useState(false);

  const [reviews, setReviews] = React.useState<LocalReview[]>([]);
  const [interactiveRating, setInteractiveRating] = React.useState<number>(0);
  const [hoverRating, setHoverRating] = React.useState<number>(0);
  const [activeFilter, setActiveFilter] = React.useState<string>("semua");
  const [isWriteReviewOpen, setIsWriteReviewOpen] = React.useState(false);
  const [newReviewText, setNewReviewText] = React.useState("");
  const [newReviewRating, setNewReviewRating] = React.useState(5);
  const [isSubmittingReview, setIsSubmittingReview] = React.useState(false);
  const [visibleReviewCount, setVisibleReviewCount] = React.useState(3);
  const [reportTarget, setReportTarget] = React.useState<LocalReview | null>(null);
  const [reportReason, setReportReason] = React.useState<AlasanLaporanKey | null>(null);
  const [reportDescription, setReportDescription] = React.useState("");
  const [isSubmittingReport, setIsSubmittingReport] = React.useState(false);
  const [carouselIndex, setCarouselIndex] = React.useState(0);
  const [showCompactMobileHeader, setShowCompactMobileHeader] = React.useState(false);
  const mobileHeaderSentinelRef = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  React.useEffect(() => {
    const sentinel = mobileHeaderSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(([entry]) => {
      setShowCompactMobileHeader(!entry.isIntersecting);
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [slug, isLoadingBook]);

  const loadBookDetail = React.useCallback(async (): Promise<BookDetailLoadResult> => {
    try {
      const res = await fetch(`/api/v1/buku/${slug}`, { cache: "no-store" });
      if (res.status === 404) {
        return { kind: "not_found" };
      }
      if (!res.ok) {
        throw new Error(`Respons detail buku gagal dimuat (${res.status}).`);
      }
      const json = await res.json();
      return { kind: "success", detail: json.data as BookDetailItem };
    } catch (error) {
      console.error("Gagal memuat detail buku:", error);
      return { kind: "error" };
    }
  }, [slug]);

  const applyBookDetailResult = React.useCallback((result: BookDetailLoadResult) => {
    if (result.kind === "not_found") {
      setBookLoadError(null);
      setIsNotFound(true);
      return;
    }
    if (result.kind === "error") {
      setBookLoadError("Detail buku tidak dapat dimuat. Coba lagi.");
      return;
    }

    const detail = result.detail;
    setBookLoadError(null);
    setBook(detail);
    setIsNotFound(false);
    if (detail.slug !== slug) {
      router.replace(`/buku/${detail.slug}`, { scroll: false });
    }
    setIsFavorited(Boolean(detail.is_favorit));
    setReviews(
      (detail.ulasan || []).map((u) => ({
        id: u.id,
        buku_id: detail.id,
        pengguna_id: u.pengguna_id,
        pengguna_nama: u.nama_pengulas,
        pengguna_avatar: u.foto_pengulas ?? null,
        rating: u.rating,
        tanggal: new Date(u.tanggal).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        isi: u.komentar,
        foto_url: null,
        berguna_count: 0,
        user_voted: null,
      }))
    );
  }, [router, slug]);

  const fetchBookDetail = React.useCallback(async () => {
    const result = await loadBookDetail();
    applyBookDetailResult(result);
    setIsLoadingBook(false);
  }, [applyBookDetailResult, loadBookDetail]);

  React.useEffect(() => {
    let isCurrent = true;
    void loadBookDetail()
      .then((result) => {
        if (isCurrent) applyBookDetailResult(result);
      })
      .catch((error: unknown) => {
        console.error("Gagal menerapkan detail buku:", error);
        if (isCurrent) setBookLoadError("Detail buku tidak dapat dimuat. Coba lagi.");
      })
      .finally(() => {
        if (isCurrent) setIsLoadingBook(false);
      });

    fetch("/api/v1/katalog?limit=12", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Respons buku terkait gagal dimuat (${response.status}).`);
        }
        return response.json();
      })
      .then((d) => {
        if (isCurrent && d?.data && Array.isArray(d.data)) {
          setRelatedBooks((d.data as BookItem[])
            .filter((b) => b.slug !== slug && b.id !== slug)
            .slice(0, 8));
        }
      })
      .catch((error: unknown) => {
        console.error("Gagal memuat buku terkait:", error);
      });

    return () => {
      isCurrent = false;
    };
  }, [applyBookDetailResult, loadBookDetail, slug]);

  useRealtimeSync({
    enabled: true,
    konteks: user?.id ? "warga" : "publik",
    userId: user?.id ?? null,
    topics: ["pinjaman", "reservasi", "eksemplar"],
    onSync: () => {
      void fetchBookDetail();
    },
  });

  if (isNotFound) {
    notFound();
  }

  if (!book) {
    return (
      <div className="flex min-h-screen flex-col overflow-x-clip bg-background text-foreground">
        <div className="hidden lg:block">
          <UtilityBar />
          <Header />
        </div>
        <Link href="/" aria-label="Kembali ke halaman publik" className="fixed left-3 top-3 z-50 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-sm lg:hidden">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <main className="flex-1 pt-3 pb-24 lg:py-10">
          <div className="mx-auto w-[min(calc(100%-32px),1280px)] flex items-center justify-center py-20">
            {bookLoadError && !book ? (
              <div
                role="alert"
                className="flex flex-col items-center gap-4 rounded-xl border border-destructive/30 bg-card p-6 text-center"
              >
                <p className="text-sm text-destructive">{bookLoadError}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setBookLoadError(null);
                    setIsLoadingBook(true);
                    void fetchBookDetail();
                  }}
                >
                  Coba Lagi
                </Button>
              </div>
            ) : (
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
            )}
          </div>
        </main>
        <Footer desktopOnly />
      </div>
    );
  }

  const galleryImages = [book.cover_url || "/images/defaults/cover-umum.webp"];
  const availableShelfLocations = [
    ...new Set(
      book.eksemplar
        .filter((copy) => copy.status === "tersedia")
        .map((copy) => copy.lokasi_rak)
    ),
  ];
  const isSinopsisLong = (book.sinopsis || "").length > 120;
  const maxCarouselIndex = Math.max(0, relatedBooks.length - 4);

  // Handler Favorit
  const handleFavoriteClick = async () => {
    if (!user) {
      router.push(`/masuk?next=/buku/${book.slug}`);
      return;
    }
    const res = await fetch("/api/v1/favorit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ buku_id: book.id }),
    });
    if (!res.ok) {
      toast({ message: "Gagal memperbarui favorit", variant: "error" });
      return;
    }
    const data = await res.json();
    const next = Boolean(data.is_favorit);
    setIsFavorited(next);
    toast({
      message: next
        ? "Berhasil ditambahkan ke favorit"
        : "Berhasil dihapus dari favorit",
      variant: "success",
      action: {
        label: "Cek Favorit",
        onClick: () => router.push("/favorit"),
      },
    });
  };

  const showActiveActivityToast = (
    activeUser: Pick<AuthUser, "pinjaman_aktif" | "reservasi_aktif"> | null
  ) => {
    if (activeUser?.pinjaman_aktif) {
      toast({
        message: "Anda masih memiliki pinjaman aktif. Kembalikan buku sebelum mengajukan buku lain.",
        variant: "warning",
        action: {
          label: "Lihat Peminjaman",
          onClick: () => router.push("/profil?tab=peminjaman"),
        },
      });
      return true;
    }

    const reservation = activeUser?.reservasi_aktif;
    if (!reservation) return false;

    const isQueue = reservation.jenis === "antre";
    toast({
      message: isQueue
        ? "Anda masih terdaftar dalam antrean buku. Selesaikan atau batalkan antrean sebelum mengajukan buku lain."
        : reservation.status === "siap_diambil"
          ? "Anda masih memiliki pengajuan peminjaman yang siap diambil."
          : "Anda masih memiliki pengajuan peminjaman aktif.",
      variant: "warning",
      action: {
        label: isQueue ? "Lihat Antrean" : "Lihat Pengajuan",
        onClick: () => router.push(
          isQueue ? "/profil?tab=antrean" : "/profil?tab=peminjaman&subtab=pengajuan"
        ),
      },
    });
    return true;
  };

  // Handler Aksi Pengajuan Peminjaman / Antre Buku
  const handleActionClick = (type: "booking" | "antre") => {
    if (durationType === "custom") {
      const requestedDuration = Number(customDays);
      if (
        customDays.trim() === "" ||
        !Number.isInteger(requestedDuration) ||
        requestedDuration < 1 ||
        requestedDuration > 14
      ) {
        toast({
          message: "Durasi peminjaman harus berupa bilangan bulat dari 1 sampai 14 hari.",
          variant: "error",
        });
        return;
      }
      setSelectedDuration(requestedDuration);
    }

    if (!user) {
      router.push(`/masuk?next=/buku/${book.slug}`);
      return;
    }

    if (user.is_blocked) {
      toast({
        message: "Akun Anda sedang dibekukan. Hubungi admin perpustakaan untuk informasi lebih lanjut.",
        variant: "error",
      });
      return;
    }

    if (user.denda_aktif > 0) {
      toast({
        message: `Anda memiliki tunggakan denda keterlambatan sebesar Rp${user.denda_aktif.toLocaleString("id-ID")} yang belum diselesaikan.`,
        variant: "warning",
      });
      return;
    }

    if (showActiveActivityToast(user)) {
      return;
    }

    setActionType(type);
  };

  const handleConfirmAction = async () => {
    if (!actionType || isSubmittingAction) return;
    const confirmedAction = actionType;
    setIsSubmittingAction(true);

    try {
      const endpoint =
        confirmedAction === "booking"
          ? "/api/v1/reservasi/pengajuan"
          : "/api/v1/reservasi/antre";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buku_id: book.id,
          durasi_hari: selectedDuration,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data?.code === "ACTIVE_TRANSACTION_EXISTS") {
          const currentUser = await refreshSession();
          if (showActiveActivityToast(currentUser)) {
            setActionType(null);
            return;
          }
        }
        toast({
          message: data?.detail || "Gagal memproses permintaan.",
          variant: "error",
        });
        setActionType(null);
        return;
      }

      toast({
        message:
          confirmedAction === "booking"
            ? `Pengajuan peminjaman "${book.judul}" berhasil diajukan. Lihat batas pengambilan di Profil.`
            : `Berhasil masuk antrean buku "${book.judul}". Anda akan otomatis dipromosikan saat buku siap diambil.`,
        variant: "success",
      });
      setActionType(null);
      void Promise.all([refreshSession(), fetchBookDetail()]).catch((error: unknown) => {
        console.error("Penyegaran data setelah reservasi gagal:", error);
        toast({
          message: "Permintaan berhasil, tetapi data buku belum diperbarui. Muat ulang halaman untuk melihat status terbaru.",
          variant: "warning",
        });
      });
    } catch (error) {
      console.error("Pengajuan/antre buku error:", error);
      toast({
        message: "Hasil permintaan belum dapat dipastikan. Periksa status peminjaman atau antrean sebelum mencoba lagi.",
        variant: "error",
      });
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // Handler Submit Tulis Ulasan
  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingReview) return;
    if (!newReviewText.trim()) return;
    if (!user) {
      router.push(`/masuk?next=/buku/${book.slug}`);
      return;
    }

    setIsSubmittingReview(true);
    try {
      const res = await fetch("/api/v1/ulasan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buku_id: book.id,
          rating: newReviewRating,
          komentar: newReviewText.trim(),
        }),
      });

      if (!res.ok) {
        toast({ message: "Gagal menyimpan ulasan.", variant: "error" });
        return;
      }

      setIsWriteReviewOpen(false);
      setNewReviewText("");
      setInteractiveRating(newReviewRating);
      try {
        await fetchBookDetail();
      } catch (error) {
        console.error("Penyegaran ulasan setelah pengiriman gagal:", error);
        toast({
          message: "Ulasan berhasil dikirim, tetapi daftar ulasan belum diperbarui.",
          variant: "warning",
        });
      }
      toast({ message: "Ulasan Anda telah disimpan.", variant: "success" });
    } catch (error) {
      console.error("Pengiriman ulasan gagal:", error);
      toast({ message: "Gagal terhubung ke server saat menyimpan ulasan.", variant: "error" });
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Handler Vote Kegunaan Ulasan (Ya / Tidak)
  const handleVoteHelpful = (reviewId: string, vote: "ya" | "tidak") => {
    setReviews((prev) =>
      prev.map((r) => {
        if (r.id === reviewId) {
          if (r.user_voted === vote) return r; // sudah vote yang sama
          const countDiff = vote === "ya" ? (r.user_voted === "tidak" ? 1 : 1) : r.user_voted === "ya" ? -1 : 0;
          return {
            ...r,
            user_voted: vote,
            berguna_count: Math.max(0, r.berguna_count + countDiff),
          };
        }
        return r;
      })
    );
  };

  // Kalkulasi Ringkasan Rating & Filter
  const totalReviewsCount = book.jumlah_ulasan ?? reviews.length;
  const averageRating = book.rating_rata
    ?? (reviews.length > 0
      ? reviews.reduce((acc, review) => acc + review.rating, 0) / reviews.length
      : 0);
  const averageRatingNum = averageRating.toFixed(1);

  const count5 = reviews.filter((r) => r.rating === 5).length;
  const count4 = reviews.filter((r) => r.rating === 4).length;
  const count3 = reviews.filter((r) => r.rating === 3).length;
  const count2 = reviews.filter((r) => r.rating === 2).length;
  const count1 = reviews.filter((r) => r.rating === 1).length;
  const countComment = reviews.filter((r) => r.isi && r.isi.trim().length > 0).length;

  // Filtered Reviews
  const filteredReviews = reviews.filter((r) => {
    if (activeFilter === "semua") return true;
    if (activeFilter === "5") return r.rating === 5;
    if (activeFilter === "4") return r.rating === 4;
    if (activeFilter === "3") return r.rating === 3;
    if (activeFilter === "2") return r.rating === 2;
    if (activeFilter === "1") return r.rating === 1;
    if (activeFilter === "komentar") return r.isi && r.isi.trim().length > 0;
    return true;
  });

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background text-foreground">
      <div className="hidden lg:block">
        <UtilityBar />
        <Header />
      </div>

      {showCompactMobileHeader && (
        <header className="fixed inset-x-0 top-0 z-[75] border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] shadow-xs backdrop-blur-sm lg:hidden">
          <div className="mx-auto flex h-14 w-full items-center gap-4 px-4">
            <Link href="/" aria-label="Kembali ke beranda" className="flex h-11 w-9 shrink-0 items-center justify-center text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
            <h1 className="min-w-0 truncate text-base font-bold text-heading">{book?.judul}</h1>
          </div>
        </header>
      )}

      {!showCompactMobileHeader && (
        <>
          <Link
            href="/"
            aria-label="Kembali ke halaman publik"
            className="fixed left-3 top-3 z-50 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-sm lg:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <button
            type="button"
            onClick={handleFavoriteClick}
            className="fixed right-3 top-3 z-50 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-sm transition-colors hover:bg-card active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
            aria-label={isFavorited ? "Hapus dari favorit" : "Tambah ke favorit"}
            aria-pressed={isFavorited}
          >
            <Heart
              className={cn(
                "h-5 w-5 transition-colors duration-200",
                isFavorited
                  ? "fill-pink-500 text-pink-500"
                  : "fill-none text-muted-foreground"
              )}
              aria-hidden="true"
            />
          </button>
        </>
      )}

      <main className="relative min-w-0 w-full flex-1 pb-24 md:py-8">
        <div ref={mobileHeaderSentinelRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-16 h-px w-px lg:hidden" />
        {bookLoadError && book && (
          <div
            role="alert"
            className="mx-auto mb-4 flex w-[min(calc(100%-24px),1280px)] items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive sm:w-[min(calc(100%-48px),1280px)] lg:w-[min(calc(100%-48px),1280px)]"
          >
            <span>{bookLoadError}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 shrink-0"
              onClick={() => {
                setBookLoadError(null);
                setIsLoadingBook(true);
                void fetchBookDetail();
              }}
            >
              Coba Lagi
            </Button>
          </div>
        )}
        <div className="mx-auto min-w-0 w-full overflow-x-clip px-3 space-y-0 sm:px-6 lg:w-[min(calc(100%-48px),1280px)] lg:px-0 lg:space-y-8">
          {/* =========================================================================
              1. BREADCRUMB NAVIGATION (Di Luar dan Tepat di Atas Container Pertama)
             ========================================================================= */}
          <nav aria-label="Breadcrumb" className="hidden lg:flex items-center flex-wrap gap-1.5 text-xs text-muted-foreground">
            <Link href="/" className="hover:text-primary transition-colors font-medium">
              Beranda
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
            <Link href="/pencarian" className="hover:text-primary transition-colors font-medium">
              Pencarian Buku
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
            <Link
              href={`/pencarian?kategori=${encodeURIComponent(book.kategori_slug ?? book.kategori_nama)}`}
              className="hover:text-primary transition-colors font-medium"
            >
              {book.kategori_nama}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
            <span className="text-heading font-semibold truncate max-w-[240px] sm:max-w-none">
              {book.judul}
            </span>
          </nav>

          {/* =========================================================================
              2. CONTAINER 1 : INFORMASI UTAMA BUKU & PEMINJAMAN (Modular 2 Kolom)
             ========================================================================= */}
          <section
            aria-labelledby="main-info-heading"
            className="-mx-3 min-w-0 overflow-visible border-0 bg-background p-0 shadow-none lg:mx-0 lg:overflow-hidden lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-6 lg:shadow-xs xl:p-7"
          >
            <h2 id="main-info-heading" className="sr-only">
              Informasi Utama Buku dan Formulir Peminjaman
            </h2>

            <div className="grid min-w-0 grid-cols-1 items-start gap-0 lg:grid-cols-12 lg:gap-8">
              {/* KOLOM KIRI: SAMPUL BUKU & THUMBNAILS DI BAWAHNYA */}
              <div className="min-w-0 space-y-4 lg:col-span-5 xl:col-span-4">
                <Dialog open={isCoverFullscreenOpen} onOpenChange={setIsCoverFullscreenOpen}>
                  <div className="relative left-1/2 w-[calc(100%+24px)] max-w-[440px] -translate-x-1/2 bg-muted/20 md:left-auto md:mx-auto md:w-full md:max-w-[360px] md:translate-x-0 lg:max-w-[280px] lg:overflow-hidden lg:rounded-xl lg:border lg:border-border/80 lg:shadow-md xl:max-w-[310px]">
                    <div className="relative mx-auto aspect-[5/5] w-[calc(100%-24px)] max-w-[400px] overflow-hidden lg:aspect-[2/3] lg:w-full lg:max-w-none">
                      <BookCover
                        src={galleryImages[activeImageIndex]}
                        judul={book.judul}
                        kategoriSlug={book.kategori_id.replace("cat-", "")}
                        priority
                        fit="cover"
                        borderless
                        className="absolute inset-0 h-full w-full [&>img]:object-contain md:[&>img]:object-cover"
                      />
                      <DialogTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Perbesar sampul buku ${book.judul}`}
                          className="absolute inset-0 z-10 cursor-zoom-in rounded-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                        />
                      </DialogTrigger>
                    </div>
                  </div>

                  <DialogContent
                    showCloseButton={false}
                    overlayClassName="!bg-black/70 !backdrop-blur-none !overflow-hidden !overscroll-contain"
                    className="!left-0 !top-0 !z-[80] !h-[100dvh] !max-h-none !w-full !max-w-none !translate-x-0 !translate-y-0 !gap-0 !overflow-hidden !overscroll-contain !rounded-none !border-0 !bg-transparent !p-0 !shadow-none"
                  >
                    <DialogTitle className="sr-only">Sampul buku {book.judul}</DialogTitle>
                    <DialogClose asChild>
                      <button
                        type="button"
                        aria-label="Tutup tampilan sampul"
                        className="absolute left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
                      >
                        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </DialogClose>
                    <div className="absolute left-1/2 top-1/2 w-[min(calc(100vw_-_7.5rem),45dvh)] -translate-x-1/2 -translate-y-1/2 sm:w-[min(calc(100vw_-_7.5rem),55dvh)] lg:w-[min(calc(100vw_-_6rem),60dvh)]">
                      <div className="relative">
                        <BookCover
                          src={galleryImages[activeImageIndex]}
                          judul={book.judul}
                          kategoriSlug={book.kategori_id.replace("cat-", "")}
                          priority
                          fit="contain"
                          borderless
                          sizes="(max-width: 639px) 83vw, (max-width: 1023px) 72vw, 60vh"
                          className="w-full !bg-transparent [&>img]:object-contain"
                          onGambarDimuat={({ lebar, tinggi }) =>
                            setInsetAtasSampul(hitungInsetAtasSampul(lebar, tinggi))
                          }
                        />
                        <DialogClose asChild>
                          <button
                            type="button"
                            aria-label="Tutup tampilan sampul"
                            style={{ top: `${insetAtasSampul}%` }}
                            className="absolute left-[calc(100%+0.75rem)] hidden h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:flex"
                          >
                            <X className="h-5 w-5" aria-hidden="true" />
                          </button>
                        </DialogClose>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>

                {/* Thumbnail Gambar Buku di Bawah Cover */}
                {galleryImages.length > 1 && (
                  <div className="flex items-center justify-center gap-2.5 overflow-x-auto overflow-y-hidden px-1 py-2 no-scrollbar">
                    {galleryImages.map((img, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={cn(
                          "relative w-12 shrink-0 cursor-pointer aspect-[2/3] overflow-hidden rounded-lg border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-14",
                          activeImageIndex === idx
                            ? "border-primary ring-2 ring-primary/25 shadow-xs"
                            : "border-border/80 opacity-70 hover:border-primary/50 hover:opacity-100"
                        )}
                        aria-label={`Lihat gambar sampul ${idx + 1}`}
                      >
                        <BookCover
                          src={img}
                          judul={`${book.judul} ${idx + 1}`}
                          kategoriSlug={book.kategori_id.replace("cat-", "")}
                          fit="cover"
                          borderless
                          className="h-full w-full"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* KOLOM KANAN: INFORMASI BUKU, SINOPSIS & KONTROL TRANSAKSI */}
              <div className="min-w-0 space-y-4 px-4 pb-6 pt-5 lg:col-span-7 lg:px-0 lg:py-0 xl:col-span-8">
                {/* 1. Judul, Penulis, Penerbit, Tahun & Rating Ulasan */}
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <h1 className="min-w-0 break-words text-xl font-extrabold tracking-tight text-heading leading-tight lg:text-3xl">
                      {book.judul}
                    </h1>
                    <button
                      type="button"
                      onClick={handleFavoriteClick}
                      className="hidden shrink-0 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border bg-background transition-colors hover:bg-muted/60 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex"
                      aria-label={isFavorited ? "Hapus dari favorit" : "Tambah ke favorit"}
                      aria-pressed={isFavorited}
                    >
                      <Heart
                        className={cn(
                          "h-5 w-5 transition-colors duration-200",
                          isFavorited
                            ? "fill-pink-500 text-pink-500"
                            : "fill-none text-muted-foreground"
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {book.penulis} · {book.penerbit}
                  </p>
                  {/* Rating & Ulasan */}
                  <div className="flex items-center gap-2 pt-1 text-xs font-semibold">
                    <div className="flex items-center gap-1 text-amber-500">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      <span>{averageRatingNum}</span>
                    </div>
                    <span className="text-muted-foreground">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById("ulasan");
                        if (el) el.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="text-muted-foreground hover:text-primary hover:underline transition-colors focus:outline-none"
                    >
                      {totalReviewsCount} Ulasan
                    </button>
                  </div>
                </div>

                <div className="hidden border-t border-border lg:block" />

                {/* 2. SINOPSIS */}
                <div className="hidden space-y-1.5 lg:block">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                    SINOPSIS
                  </span>
                  <p className={cn("text-xs text-foreground/90 leading-relaxed", isSinopsisLong && "line-clamp-3")}>
                    {book.sinopsis}
                  </p>
                  {isSinopsisLong && (
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById("sinopsis-lengkap");
                        if (el) el.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline focus:outline-none pt-0.5 cursor-pointer"
                    >
                      <span>Baca selengkapnya ↓</span>
                    </button>
                  )}
                </div>

                <div className="border-t border-border" />

                {/* 3. DURASI PEMINJAMAN */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                    DURASI PEMINJAMAN
                  </span>
                  <div className="flex items-center flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDurationType("7");
                        setSelectedDuration(7);
                      }}
                      className={cn(
                        "min-h-11 rounded-lg border px-4 py-2 text-xs font-bold transition-colors",
                        durationType === "7"
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-background text-foreground hover:bg-muted/60"
                      )}
                    >
                      7 Hari
                    </button>
                    <label
                      className={cn(
                        "flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors",
                        durationType === "custom"
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-background text-foreground hover:bg-muted/60"
                      )}
                    >
                      <span>Kustom:</span>
                      <input
                        type="number"
                        step={1}
                        value={customDays}
                        onChange={(event) => {
                          const value = event.target.value;
                          setCustomDays(value);
                          if (value !== "" && Number.isInteger(Number(value))) {
                            setSelectedDuration(Number(value));
                          }
                          setDurationType("custom");
                        }}
                        className={cn(
                          "w-14 rounded border px-1 py-0.5 text-center text-xs font-bold focus:outline-none",
                          durationType === "custom"
                            ? "border-white/40 bg-primary-hover text-white focus:border-white"
                            : "border-input bg-muted text-foreground focus:border-primary"
                        )}
                        aria-label="Jumlah hari kustom"
                      />
                      <span>Hari</span>
                    </label>
                  </div>
                </div>

                {/* 4. KETERSEDIAAN */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                    KETERSEDIAAN
                  </span>
                  <p className="text-sm font-medium text-foreground">
                    {book.eksemplar_tersedia > 0
                      ? `${book.eksemplar_tersedia} eksemplar tersedia`
                      : "Semua eksemplar sedang dipinjam"}
                  </p>
                </div>

                {/* 5. TOMBOL AKSI (Sesuai Ketersediaan Eksemplar) */}
                <div className="hidden flex-wrap gap-3 pt-2 md:flex">
                  {book.eksemplar_tersedia > 0 ? (
                    <Button type="button" onClick={() => handleActionClick("booking")} className="min-h-11 gap-2">
                      <Clock className="h-4 w-4" />
                      Ajukan Peminjaman
                    </Button>
                  ) : (
                    <Button type="button" onClick={() => handleActionClick("antre")} className="min-h-11 gap-2">
                      <Users className="h-4 w-4" />
                      Antre Buku
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* =========================================================================
              3. CONTAINER 2 : SINOPSIS
             ========================================================================= */}
          <section
            id="sinopsis-lengkap"
            aria-labelledby="full-desc-heading"
            className="min-w-0 space-y-4 border-0 border-b border-t border-border/70 bg-background px-1 pt-5 pb-6 shadow-none scroll-mt-24 sm:pt-6 lg:overflow-hidden lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-7 lg:shadow-xs"
          >
            <h2 id="full-desc-heading" className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              SINOPSIS
            </h2>

            <div className="max-w-4xl space-y-3.5 text-sm leading-relaxed text-foreground/90">
              <p className="whitespace-pre-line">{book.sinopsis}</p>
            </div>
          </section>

          {/* =========================================================================
              4. CONTAINER 3 : DETAIL BUKU (Bibliografi & Koleksi)
             ========================================================================= */}
          <section
            aria-labelledby="book-detail-heading"
            className="min-w-0 space-y-6 border-0 border-b border-border/70 bg-background px-1 pt-5 pb-6 shadow-none sm:pt-6 lg:overflow-hidden lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-7 lg:shadow-xs"
          >
            <h2 id="book-detail-heading" className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              DETAIL BUKU
            </h2>

            {/* A. Informasi Bibliografi */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Informasi Bibliografi
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Judul Buku</span>
                  <span className="font-semibold text-foreground text-right">{book.judul}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Penulis</span>
                  <span className="font-semibold text-foreground text-right">{book.penulis}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Penerbit</span>
                  <span className="font-semibold text-foreground text-right">{book.penerbit}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Tahun Terbit</span>
                  <span className="font-semibold text-foreground text-right">{book.tahun}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">ISBN</span>
                  <span className="font-mono font-semibold text-foreground text-right">{book.isbn}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Kategori</span>
                  <span className="font-semibold text-foreground text-right">{book.kategori_nama}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Bahasa</span>
                  <span className="font-semibold text-foreground text-right">Indonesia</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Lokasi Rak</span>
                  <span className="max-w-[65%] whitespace-normal break-words text-right font-semibold text-foreground">
                    {availableShelfLocations.length > 0
                      ? availableShelfLocations.join(", ")
                      : "Tidak ada eksemplar tersedia di rak"}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-border" />

            {/* B. Informasi Koleksi Aktual */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Informasi Koleksi
              </h3>
              <div className="grid grid-cols-1 gap-x-8 gap-y-2.5 text-xs sm:grid-cols-2">
                <div className="flex justify-between border-b border-border/50 py-1">
                  <span className="text-muted-foreground">Total Eksemplar</span>
                  <span className="text-right font-semibold text-foreground">{book.total_eksemplar}</span>
                </div>
                <div className="flex justify-between border-b border-border/50 py-1">
                  <span className="text-muted-foreground">Tersedia</span>
                  <span className="text-right font-semibold text-foreground">{book.eksemplar_tersedia}</span>
                </div>
                <div className="flex justify-between border-b border-border/50 py-1">
                  <span className="text-muted-foreground">Direservasi</span>
                  <span className="text-right font-semibold text-foreground">{book.eksemplar_direservasi ?? 0}</span>
                </div>
                <div className="flex justify-between border-b border-border/50 py-1">
                  <span className="text-muted-foreground">Dipinjam</span>
                  <span className="text-right font-semibold text-foreground">
                    {(book.eksemplar || []).filter((e) => e.status === "dipinjam").length}
                  </span>
                </div>
                <div className="flex justify-between border-b border-border/50 py-1">
                  <span className="text-muted-foreground">Rusak / Hilang</span>
                  <span className="text-right font-semibold text-foreground">
                    {(book.eksemplar || []).filter((e) => e.status === "rusak" || e.status === "hilang").length}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* =========================================================================
              5. CONTAINER 4 : RATING DAN ULASAN (Inspirasi Google Play & Shopee)
             ========================================================================= */}
          <section
            aria-labelledby="reviews-heading"
            className="min-w-0 space-y-6 border-0 border-b border-border/70 bg-background px-1 pt-5 pb-6 shadow-none sm:pt-6 lg:overflow-hidden lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-7 lg:shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 id="reviews-heading" className="text-base sm:text-lg font-bold text-foreground tracking-tight">
                RATING DAN ULASAN
              </h2>
              <button
                type="button"
                onClick={() => {
                  setActiveFilter("semua");
                  setVisibleReviewCount(reviews.length);
                }}
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <span>Lihat Semua</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* A. FORMULIR RATING BUKU */}
            <div className="rounded-xl border-2 border-primary/20 bg-primary/5 p-5 sm:p-6 text-center space-y-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-primary block">
                BERIKAN RATING BUKU INI
              </span>
              <p className="text-xs text-muted-foreground">Sampaikan pendapat Anda.</p>

              {/* 5 Bintang Interaktif */}
              <div className="flex items-center justify-center gap-2 py-1" role="radiogroup" aria-label="Beri nilai bintang">
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const isFilled = (hoverRating || interactiveRating) >= starVal;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      onMouseEnter={() => setHoverRating(starVal)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => {
                        setInteractiveRating(starVal);
                        setNewReviewRating(starVal);
                        setIsWriteReviewOpen(true);
                      }}
                      className="p-1 text-2xl transition-transform hover:scale-110 focus:outline-none"
                      aria-label={`${starVal} dari 5 bintang`}
                    >
                      <Star
                        className={`h-7 w-7 transition-colors ${isFilled
                          ? "fill-amber-400 text-amber-500"
                          : "text-muted-foreground/40 hover:text-amber-400"
                          }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div>
                <Button
                  type="button"
                  onClick={() => setIsWriteReviewOpen(true)}
                  className="text-xs font-bold px-6 h-9"
                >
                  <span>{interactiveRating > 0 ? "Ubah Ulasan" : "Tulis Ulasan"}</span>
                </Button>
              </div>
            </div>

            {/* B. RINGKASAN RATING (Dominan, Tanpa Histogram/Grafik Sesuai Ketentuan) */}
            <div className="flex flex-col sm:flex-row items-center sm:items-baseline gap-3 text-center sm:text-left pt-1">
              <span className="text-4xl font-extrabold tracking-tight text-foreground font-mono">
                {averageRatingNum} / 5,0
              </span>
              <RatingBintang nilai={averageRating} ukuran={20} />
              <span className="text-xs text-muted-foreground">
                {totalReviewsCount > 0 ? (
                  <>Berdasarkan <strong>{totalReviewsCount}</strong> ulasan</>
                ) : (
                  "Belum ada ulasan"
                )}
              </span>
            </div>

            <div className="border-t border-border" />

            {/* C. FILTER KATEGORI ULASAN */}
            <div className="space-y-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                FILTER ULASAN
              </span>

              {/* Segmented Chips Berdasarkan Nilai Aktual Database */}
              <div className="flex flex-wrap items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setActiveFilter("semua")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${activeFilter === "semua"
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                >
                  Semua ({totalReviewsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("5")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${activeFilter === "5"
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                >
                  5 Bintang ({count5})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("4")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${activeFilter === "4"
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                >
                  4 Bintang ({count4})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("3")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${activeFilter === "3"
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                >
                  3 Bintang ({count3})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("2")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${activeFilter === "2"
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                >
                  2 Bintang ({count2})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("1")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${activeFilter === "1"
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                >
                  1 Bintang ({count1})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("komentar")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${activeFilter === "komentar"
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted/40 text-foreground border-border hover:bg-muted"
                    }`}
                >
                  Dengan Komentar ({countComment})
                </button>
              </div>
            </div>

            <div className="border-t border-border" />

            {/* D. DAFTAR ULASAN PENGGUNA */}
            <div className="space-y-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                ULASAN PENGGUNA
              </span>

              {filteredReviews.length > 0 ? (
                <div className="space-y-4">
                  {filteredReviews.slice(0, visibleReviewCount).map((rev) => (
                    <article
                      key={rev.id}
                      className="rounded-xl border border-border bg-card p-5 space-y-3 shadow-xs"
                    >
                      {/* Header Ulasan: Avatar + Nama + Menu Titik Tiga */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <UserAvatar src={rev.pengguna_avatar} nama={rev.pengguna_nama} size={32} />
                          <div>
                            <span className="font-bold text-xs text-foreground block">{rev.pengguna_nama}</span>
                            <div className="flex items-center gap-2 mt-0.5">
                              {/* Bintang */}
                              <div className="flex items-center text-amber-500">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <Star
                                    key={s}
                                    className={`h-3 w-3 ${s <= rev.rating ? "fill-amber-400 text-amber-500" : "text-muted-foreground/30"
                                      }`}
                                  />
                                ))}
                              </div>
                              <span className="text-[11px] text-muted-foreground">{rev.tanggal}</span>
                            </div>
                          </div>
                        </div>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                              aria-label="Menu opsi ulasan"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            {user?.id === rev.pengguna_id ? (
                              <DropdownMenuItem asChild className="cursor-pointer text-xs font-medium">
                                <Link href="/profil?tab=ulasan">Kelola Ulasan Saya</Link>
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() => {
                                  if (!user) {
                                    router.push(`/masuk?redirect=${encodeURIComponent(`/buku/${slug}`)}`);
                                    return;
                                  }
                                  setReportTarget(rev);
                                  setReportReason(null);
                                  setReportDescription("");
                                }}
                                className="flex items-center gap-2 cursor-pointer text-xs font-medium text-destructive focus:text-destructive"
                              >
                                <Flag className="h-3.5 w-3.5" />
                                <span>Laporkan Ulasan</span>
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      {/* Isi Teks Ulasan */}
                      <p className="text-xs text-foreground/90 leading-relaxed">{rev.isi}</p>

                      {/* Evaluasi Kegunaan Ulasan */}
                      <div className="pt-2 border-t border-border/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <span className="text-[11px] text-muted-foreground">
                          <strong>{rev.berguna_count}</strong> orang merasa ulasan ini berguna.
                        </span>

                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-muted-foreground">Apakah ulasan ini berguna bagi Anda?</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleVoteHelpful(rev.id, "ya")}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border transition-colors ${rev.user_voted === "ya"
                                ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30 font-bold"
                                : "bg-muted/40 hover:bg-muted text-foreground border-border"
                                }`}
                            >
                              <ThumbsUp className="h-3 w-3" />
                              <span>Ya</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVoteHelpful(rev.id, "tidak")}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border transition-colors ${rev.user_voted === "tidak"
                                ? "bg-red-500/10 text-red-700 border-red-500/30 font-bold"
                                : "bg-muted/40 hover:bg-muted text-foreground border-border"
                                }`}
                            >
                              <ThumbsDown className="h-3 w-3" />
                              <span>Tidak</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}

                  {/* Tombol Lihat Ulasan Lainnya */}
                  {visibleReviewCount < filteredReviews.length && (
                    <div className="text-center pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setVisibleReviewCount((v) => v + 3)}
                        className="text-xs font-semibold px-6"
                      >
                        <span>Lihat Ulasan Lainnya</span>
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                /* E. EMPTY STATE */
                <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground space-y-2">
                  <Star className="h-8 w-8 mx-auto text-muted-foreground/40 mb-1" />
                  <p className="font-semibold text-foreground">Belum ada ulasan untuk filter ini</p>
                  <p>Jadilah warga pertama yang memberikan ulasan dan rating untuk buku ini!</p>
                </div>
              )}
            </div>
          </section>

          {/* =========================================================================
              6. CONTAINER 5 : BUKU TERKAIT (Carousel / Rekomendasi Kategori Sejenis)
             ========================================================================= */}
          <section
            aria-labelledby="related-heading"
            className="min-w-0 space-y-4 bg-background px-1 pt-5 pb-6 shadow-none sm:pt-6 lg:space-y-5 lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-7 lg:shadow-xs"
          >
            <div className="flex flex-col gap-2 border-b border-border pb-3 md:flex-row md:items-center md:justify-between md:pb-4">
              <div>
                <h2 id="related-heading" className="text-base md:text-lg font-bold text-foreground tracking-tight">
                  ANDA MUNGKIN SUKA
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Buku bertema serupa dengan <strong>{book.kategori_nama}</strong>
                </p>
              </div>

              <Link
                href={`/pencarian?kategori=${encodeURIComponent(book.kategori_nama)}`}
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <span>Lihat kategori</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div
              role="region"
              aria-label="Buku yang mungkin Anda suka, geser ke samping untuk melihat lainnya"
              tabIndex={0}
              className="min-w-0 w-full max-w-full flex gap-3 overflow-x-auto overflow-y-hidden contain-paint pb-2 no-scrollbar [scroll-snap-type:x_mandatory] [overscroll-behavior-x:contain] lg:hidden"
            >
              {relatedBooks.map((relBook, index) => (
                <div key={relBook.id} className="shrink-0 [scroll-snap-align:start]">
                  <BookCard book={relBook} layout="horizontal" className="max-w-full" />
                  <span className="sr-only">Buku {index + 1} dari {relatedBooks.length}</span>
                </div>
              ))}
            </div>

            {/* Grid untuk layar lebar */}
            <div className="hidden grid-cols-2 gap-4 lg:grid lg:grid-cols-3 xl:grid-cols-4">
              {relatedBooks.slice(carouselIndex, carouselIndex + 4).map((relBook) => (
                <BookCard key={relBook.id} book={relBook} />
              ))}
            </div>

            {/* Navigasi Carousel [ ← ] [ → ] */}
            {relatedBooks.length > 4 && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setCarouselIndex((i) => Math.max(0, i - 1))}
                  disabled={carouselIndex <= 0}
                  className="h-8 w-8 rounded-full"
                  aria-label="Buku sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-xs font-mono text-muted-foreground">
                  {carouselIndex + 1} - {Math.min(carouselIndex + 4, relatedBooks.length)} dari {relatedBooks.length}
                </span>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setCarouselIndex((i) => Math.min(maxCarouselIndex, i + 1))}
                  disabled={carouselIndex >= maxCarouselIndex}
                  className="h-8 w-8 rounded-full"
                  aria-label="Buku berikutnya"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* DIALOG FORMULIR TULIS / UBAH ULASAN */}
      <Dialog
        open={isWriteReviewOpen}
        onOpenChange={(open) => {
          if (open || !isSubmittingReview) setIsWriteReviewOpen(open);
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tulis Ulasan Buku</DialogTitle>
            <DialogDescription>
              Bagikan penilaian Anda tentang buku <strong>{book.judul}</strong> untuk membantu warga lain.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitReview} className="space-y-4 py-2">
            <div className="space-y-1.5 text-center">
              <label className="text-xs font-semibold text-foreground block">Pilih Bintang Penilaian</label>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setNewReviewRating(s)}
                    disabled={isSubmittingReview}
                    className="p-1 focus:outline-none"
                  >
                    <Star
                      className={`h-6 w-6 transition-colors ${s <= newReviewRating ? "fill-amber-400 text-amber-500" : "text-muted-foreground/30"
                        }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Isi Ulasan &amp; Kesan Membaca</label>
              <textarea
                rows={4}
                required
                disabled={isSubmittingReview}
                value={newReviewText}
                onChange={(e) => setNewReviewText(e.target.value)}
                placeholder="Tuliskan ulasan mengenai alur cerita, gaya penulisan, atau wawasan yang Anda dapatkan..."
                className="w-full rounded-md border border-border bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none leading-relaxed"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsWriteReviewOpen(false)}
                disabled={isSubmittingReview}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                loading={isSubmittingReview}
                loadingText="Mengirim ulasan..."
                className="font-semibold gap-1.5"
              >
                <Check className="h-4 w-4" />
                <span>Kirim Ulasan</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG KONFIRMASI PENGAJUAN / ANTRE BUKU */}
      <Dialog open={actionType !== null} onOpenChange={(open) => !open && setActionType(null)}>
        <DialogContent showCloseButton={false} className="!left-0 !top-auto !bottom-0 !z-[90] !flex !h-auto !max-h-[88dvh] !w-full !max-w-none !translate-x-0 !translate-y-0 !flex-col !gap-4 !overflow-y-auto !overscroll-contain !rounded-t-2xl !rounded-b-none !border-x-0 !border-b-0 !px-4 !pt-3 !pb-[max(1rem,env(safe-area-inset-bottom))] sm:!left-1/2 sm:!top-1/2 sm:!bottom-auto sm:!-translate-x-1/2 sm:!-translate-y-1/2 sm:!max-h-[85dvh] sm:!w-[calc(100%-2rem)] sm:!max-w-md sm:!rounded-xl sm:!border sm:!p-6">
          <div aria-hidden="true" className="mx-auto h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30 sm:hidden" />
          <DialogHeader className="shrink-0">
            <DialogTitle>
              {actionType === "booking" ? "Ajukan Peminjaman" : "Antrean Buku"}
            </DialogTitle>
            <DialogDescription>
              {actionType === "booking"
                ? "Buku yang disetujui perlu diambil sebelum batas waktu yang tercantum pada pengajuan."
                : "Antrean mengikuti urutan FIFO. Anda akan dihubungi saat buku tersedia."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
            <div className="relative h-[66px] w-11 shrink-0 overflow-hidden rounded-md border border-border bg-background">
              <BookCover src={book.cover_url} judul={book.judul} kategoriSlug={book.kategori_id.replace("cat-", "")} fit="cover" borderless className="h-full w-full" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="break-words text-sm font-semibold leading-snug text-foreground">{book.judul}</p>
              <p className="truncate text-xs text-muted-foreground">{book.penulis}</p>
              <p className="text-xs font-medium text-primary">
                {actionType === "booking"
                  ? `${book.eksemplar_tersedia} eksemplar tersedia`
                  : "Buku sedang tidak tersedia"}
              </p>
              {actionType === "booking" && (
                <p className="text-xs text-muted-foreground">Durasi pilihan: {selectedDuration} hari</p>
              )}
            </div>
          </div>

          <DialogFooter className="!flex-col sticky bottom-0 -mx-4 -mb-[max(1rem,env(safe-area-inset-bottom))] mt-auto shrink-0 gap-2 border-t border-border bg-card px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:!flex-row sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:bg-transparent sm:p-0">
            <Button type="button" variant="outline" onClick={() => setActionType(null)} className="min-h-11">
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleConfirmAction}
              disabled={isSubmittingAction}
              aria-busy={isSubmittingAction}
              className="min-h-11 font-semibold"
            >
              {isSubmittingAction && (
                <LoaderCircle
                  aria-hidden="true"
                  className="h-4 w-4 motion-safe:animate-spin"
                />
              )}
              <span aria-live="polite" aria-atomic="true">
                {isSubmittingAction
                  ? actionType === "booking"
                    ? "Mengirim pengajuan..."
                    : "Memproses antrean..."
                  : actionType === "booking"
                    ? "Ya, Ajukan Peminjaman"
                    : "Ya, Masuk Antrean"}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG LAPORKAN ULASAN */}
      <Dialog
        open={reportTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isSubmittingReport) {
            setReportTarget(null);
            setReportReason(null);
            setReportDescription("");
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="!left-0 !top-auto !bottom-0 !z-[90] !flex !h-auto !max-h-[88dvh] !w-full !max-w-none !translate-x-0 !translate-y-0 !flex-col !gap-4 !overflow-y-auto !overscroll-contain !rounded-t-2xl !rounded-b-none !border-x-0 !border-b-0 !px-4 !pt-3 !pb-[max(1rem,env(safe-area-inset-bottom))] sm:!left-1/2 sm:!top-1/2 sm:!bottom-auto sm:!-translate-x-1/2 sm:!-translate-y-1/2 sm:!max-h-[85dvh] sm:!w-[calc(100%-2rem)] sm:!max-w-md sm:!rounded-xl sm:!border sm:!p-6"
        >
          <div aria-hidden="true" className="mx-auto h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30 sm:hidden" />
          <DialogHeader className="shrink-0">
            <DialogTitle>Laporkan Ulasan Ini</DialogTitle>
            <DialogDescription>
              Pilih alasan mengapa ulasan oleh <strong>{reportTarget?.pengguna_nama}</strong> perlu ditinjau admin.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reportTarget || !reportReason || isSubmittingReport) return;
              setIsSubmittingReport(true);
              try {
                const res = await fetch(`/api/v1/ulasan/${reportTarget.id}/laporan`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    alasan: reportReason,
                    deskripsi: reportDescription.trim() || undefined,
                  }),
                });
                const json = await res.json().catch(() => null);
                if (!res.ok) {
                  toast({
                    message: json?.detail || "Gagal mengirim laporan ulasan.",
                    variant: "error",
                  });
                  return;
                }
                toast({
                  message: "Laporan berhasil dikirim dan akan ditinjau oleh Admin.",
                  variant: "success",
                });
                setReportTarget(null);
                setReportReason(null);
                setReportDescription("");
              } catch {
                toast({
                  message: "Gagal terhubung ke server.",
                  variant: "error",
                });
              } finally {
                setIsSubmittingReport(false);
              }
            }}
            className="space-y-4"
          >
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-heading mb-1.5">
                Pilih Alasan
              </legend>
              <div className="space-y-1.5">
                {ALASAN_LAPORAN_OPTIONS.map((opt) => {
                  const isSelected = reportReason === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={cn(
                        "flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors cursor-pointer",
                        isSelected
                          ? "border-primary bg-primary-soft/50 text-heading font-medium"
                          : "border-border bg-card hover:bg-muted/40 text-foreground"
                      )}
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        value={opt.value}
                        checked={isSelected}
                        onChange={() => setReportReason(opt.value)}
                        className="mt-0.5 h-4 w-4 accent-primary shrink-0"
                      />
                      <span className="leading-relaxed">{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {reportReason && (
              <div className="space-y-1.5">
                <label htmlFor="report-description" className="text-xs font-semibold text-heading block">
                  Deskripsikan Alasan {reportReason === "lainnya" ? "(Wajib)" : "(Opsional)"}
                </label>
                <textarea
                  id="report-description"
                  rows={3}
                  required={reportReason === "lainnya"}
                  minLength={reportReason === "lainnya" ? 5 : undefined}
                  maxLength={500}
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                  disabled={isSubmittingReport}
                  placeholder="Tuliskan keterangan tambahan untuk membantu admin meninjau ulasan ini..."
                  className="w-full rounded-lg border border-border bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none leading-relaxed"
                />
              </div>
            )}

            <DialogFooter className="!flex-col sticky bottom-0 -mx-4 -mb-[max(1rem,env(safe-area-inset-bottom))] mt-auto shrink-0 gap-2 border-t border-border bg-card px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:!flex-row sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:bg-transparent sm:p-0">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmittingReport}
                onClick={() => {
                  setReportTarget(null);
                  setReportReason(null);
                  setReportDescription("");
                }}
                className="min-h-11"
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={!reportReason || isSubmittingReport}
                loading={isSubmittingReport}
                loadingText="Mengirim..."
                className="min-h-11 font-semibold"
              >
                Laporkan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {!isWriteReviewOpen && actionType === null && reportTarget === null && (
        <div className="fixed inset-x-0 bottom-0 z-[70] mx-auto w-full border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_-6px_rgba(0,0,0,0.16)] lg:hidden">
          <div className="mx-auto flex w-full max-w-lg">
            {book.eksemplar_tersedia > 0 ? (
              <Button type="button" onClick={() => handleActionClick("booking")} className="h-12 min-h-11 w-full gap-2 px-4 text-xs font-semibold">
                <Clock className="h-4 w-4 shrink-0" />
                <span>Ajukan Peminjaman</span>
              </Button>
            ) : (
              <Button type="button" onClick={() => handleActionClick("antre")} className="h-12 min-h-11 w-full gap-2 px-4 text-xs font-semibold">
                <Users className="h-4 w-4 shrink-0" />
                <span>Antre Buku</span>
              </Button>
            )}
          </div>
        </div>
      )}
      <Footer desktopOnly />
    </div>
  );
}
