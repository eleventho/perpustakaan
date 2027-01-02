"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  BookOpen,
} from "lucide-react";
import { UtilityBar } from "@/components/layout/utility-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BookCover } from "@/components/media/book-cover";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

interface DetailLoan {
  kind: "pinjaman";
  id: string;
  buku_id: string;
  slug: string;
  judul: string;
  penulis: string;
  kategori_nama: string;
  cover_url: string;
  kode_pinjaman: string;
  kode_barcode: string;
  status: string;
  tanggal_pinjam: string;
  tanggal_jatuh_tempo: string;
  tanggal_kembali: string | null;
  denda_nominal: number;
}

interface DetailReservation {
  kind: "reservasi";
  id: string;
  buku_id: string;
  slug: string;
  judul: string;
  penulis: string;
  kategori_nama: string;
  cover_url: string;
  kode_reservasi: string;
  kode_antrean: string | null;
  kode_barcode: string | null;
  status: string;
  created_at: string;
  waktu_tenggat: string | null;
}

type DetailItem = DetailLoan | DetailReservation;

function formatTanggal(iso: string | null | undefined) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function DetailPeminjamanPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [item, setItem] = React.useState<DetailItem | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/masuk?next=/profil/peminjaman/${params.id}`);
      return;
    }
    if (authLoading || !user) return;

    let cancelled = false;
    fetch("/api/v1/pinjaman/saya", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const foundLoan = (data.pinjaman || []).find(
          (p: Record<string, unknown>) => String(p.id) === params.id
        );
        if (foundLoan) {
          setItem({
            kind: "pinjaman",
            id: String(foundLoan.id),
            buku_id: String(foundLoan.buku_id),
            slug: String(foundLoan.slug),
            judul: String(foundLoan.judul),
            penulis: String(foundLoan.penulis),
            kategori_nama: String(foundLoan.kategori_nama || ""),
            cover_url: String(foundLoan.cover_url || "/images/defaults/cover-umum.webp"),
            kode_pinjaman: String(foundLoan.kode_pinjaman),
            kode_barcode: String(foundLoan.kode_barcode || "-"),
            status: String(foundLoan.status),
            tanggal_pinjam: String(foundLoan.tanggal_pinjam),
            tanggal_jatuh_tempo: String(foundLoan.tanggal_jatuh_tempo),
            tanggal_kembali: foundLoan.tanggal_kembali ? String(foundLoan.tanggal_kembali) : null,
            denda_nominal:
              typeof foundLoan.denda_nominal === "number" ? foundLoan.denda_nominal : 0,
          });
          return;
        }

        const foundRes = (data.reservasi || []).find(
          (r: Record<string, unknown>) => String(r.id) === params.id
        );
        if (foundRes) {
          setItem({
            kind: "reservasi",
            id: String(foundRes.id),
            buku_id: String(foundRes.buku_id),
            slug: String(foundRes.slug),
            judul: String(foundRes.judul),
            penulis: String(foundRes.penulis),
            kategori_nama: String(foundRes.kategori_nama || ""),
            cover_url: String(foundRes.cover_url || "/images/defaults/cover-umum.webp"),
            kode_reservasi: String(foundRes.kode_reservasi),
            kode_antrean: foundRes.kode_antrean ? String(foundRes.kode_antrean) : null,
            kode_barcode: foundRes.kode_barcode ? String(foundRes.kode_barcode) : null,
            status: String(foundRes.status),
            created_at: String(foundRes.created_at),
            waktu_tenggat: foundRes.waktu_tenggat ? String(foundRes.waktu_tenggat) : null,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, params.id, router]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="hidden lg:block">
        <UtilityBar />
        <Header />
      </div>

      {/* Mobile Fullscreen Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center bg-card px-2 pt-[env(safe-area-inset-top,0px)] shadow-[0_2px_10px_-2px_rgba(15,23,42,0.06)] lg:hidden">
        <Link
          href="/profil?tab=peminjaman"
          aria-label="Kembali ke Peminjaman Buku"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition-all duration-200 ease-[cubic-bezier(0.2,0.0,0,1.0)] hover:bg-muted active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="truncate text-base font-bold text-heading">Detail Peminjaman</h1>
      </header>

      <main className="flex-1 py-0 pb-10 md:py-8">
        <div className="mx-auto w-full md:w-[min(calc(100%-48px),860px)] space-y-5">
          {/* Desktop & Tablet Breadcrumb */}
          <nav aria-label="Breadcrumb" className="hidden lg:flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link href="/" className="hover:text-primary transition-colors">
              Beranda
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
            <Link href="/profil?tab=peminjaman" className="hover:text-primary transition-colors">
              Peminjaman Buku
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
            <span className="font-semibold text-heading">Detail Peminjaman</span>
          </nav>

          {isLoading ? (
            <div className="flex justify-center rounded-xl border border-border bg-card py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
            </div>
          ) : !item ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-heading">Data peminjaman tidak ditemukan</p>
              <Button asChild variant="outline" size="sm">
                <Link href="/profil?tab=peminjaman">Kembali ke Peminjaman Buku</Link>
              </Button>
            </div>
          ) : (
            <div className="bg-background p-4 space-y-5 md:rounded-xl md:border md:border-border md:bg-card md:p-6 md:shadow-xs">
              {/* Info Buku */}
              <div className="flex items-start gap-4">
                <div className="relative w-20 sm:w-24 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-muted/20 shadow-xs">
                  <BookCover
                    src={item.cover_url}
                    judul={item.judul}
                    kategoriSlug={item.kategori_nama.toLowerCase().replace(/ & /g, "-").replace(/\s+/g, "-")}
                    fit="cover"
                    borderless
                    className="w-full aspect-[2/3]"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    Tema: {item.kategori_nama}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-heading leading-snug">
                    {item.judul}
                  </h2>
                  <p className="text-xs sm:text-sm text-muted-foreground">{item.penulis}</p>

                  {/* Status Detail */}
                  <div className="pt-1">
                    {item.kind === "pinjaman" ? (
                      item.status === "selesai" ? (
                        item.denda_nominal > 0 ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-destructive/30 bg-danger-bg px-2.5 py-1 text-xs font-semibold text-danger-fg">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Terlambat · Denda Rp{item.denda_nominal.toLocaleString("id-ID")}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-success-bg px-2.5 py-1 text-xs font-semibold text-success-fg">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Selesai (Tepat Waktu)</span>
                          </span>
                        )
                      ) : item.status === "terlambat" ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-destructive/30 bg-danger-bg px-2.5 py-1 text-xs font-semibold text-danger-fg">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>Terlambat</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>Sedang Dipinjam</span>
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning-fg">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {item.status === "siap_diambil" ? "Siap Diambil" : item.status}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-border" />

              {/* Rincian Tanggal & Kode */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                {item.kind === "pinjaman" ? (
                  <>
                    <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1 border-b border-border/50 sm:border-0">
                      <dt className="text-muted-foreground">Kode Peminjaman</dt>
                      <dd className="font-mono font-semibold text-heading">{item.kode_pinjaman}</dd>
                    </div>
                    <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1 border-b border-border/50 sm:border-0">
                      <dt className="text-muted-foreground">Kode Eksemplar</dt>
                      <dd className="font-mono font-semibold text-heading">{item.kode_barcode}</dd>
                    </div>
                    <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1 border-b border-border/50 sm:border-0">
                      <dt className="text-muted-foreground">Tanggal Dipinjam</dt>
                      <dd className="font-semibold text-heading">{formatTanggal(item.tanggal_pinjam)}</dd>
                    </div>
                    <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1 border-b border-border/50 sm:border-0">
                      <dt className="text-muted-foreground">Jatuh Tempo</dt>
                      <dd className="font-semibold text-heading">{formatTanggal(item.tanggal_jatuh_tempo)}</dd>
                    </div>
                    <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1">
                      <dt className="text-muted-foreground">Tanggal Dikembalikan</dt>
                      <dd className="font-semibold text-heading">
                        {item.tanggal_kembali ? formatTanggal(item.tanggal_kembali) : "Belum dikembalikan"}
                      </dd>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1 border-b border-border/50 sm:border-0">
                      <dt className="text-muted-foreground">Kode Pengajuan</dt>
                      <dd className="font-mono font-semibold text-heading">{item.kode_reservasi}</dd>
                    </div>
                    {item.kode_antrean && (
                      <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1 border-b border-border/50 sm:border-0">
                        <dt className="text-muted-foreground">Kode Antrean</dt>
                        <dd className="font-mono font-semibold text-heading">{item.kode_antrean}</dd>
                      </div>
                    )}
                    <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1 border-b border-border/50 sm:border-0">
                      <dt className="text-muted-foreground">Tanggal Diajukan</dt>
                      <dd className="font-semibold text-heading">{formatTanggal(item.created_at)}</dd>
                    </div>
                    {item.kode_barcode && (
                      <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1 border-b border-border/50 sm:border-0">
                        <dt className="text-muted-foreground">Kode Eksemplar</dt>
                        <dd className="font-mono font-semibold text-heading">{item.kode_barcode}</dd>
                      </div>
                    )}
                    {item.waktu_tenggat && (
                      <div className="flex justify-between sm:flex-col sm:gap-0.5 py-1">
                        <dt className="text-muted-foreground">Batas Pengambilan</dt>
                        <dd className="font-semibold text-heading">{formatTanggal(item.waktu_tenggat)}</dd>
                      </div>
                    )}
                  </>
                )}
              </dl>

              <div className="pt-2 border-t border-border flex flex-wrap gap-2.5">
                <Button asChild variant="outline" className="min-h-[44px] gap-2">
                  <Link href={`/buku/${item.slug}`}>
                    <BookOpen className="h-4 w-4" />
                    <span>Lihat Halaman Buku</span>
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer desktopOnly />
    </div>
  );
}
