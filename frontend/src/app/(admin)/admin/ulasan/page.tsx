"use client";

import * as React from "react";
import {
  Archive,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  MessageSquare,
  Pencil,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { BookCover } from "@/components/media/book-cover";
import { UserAvatar } from "@/components/media/user-avatar";
import { RatingBintang } from "@/components/review/rating-bintang";
import { useToast } from "@/components/ui/toast";

interface UlasanAdmin {
  id: string;
  rating: number;
  komentar: string;
  created_at: string;
  disembunyikan: boolean;
  dihapus_pada: string | null;
  jumlah_laporan: number;
  pembuat: {
    id: string;
    nama_lengkap: string;
    nomor_induk: string;
    jabatan: string;
    kelas: string;
    jurusan: string;
    foto_url: string | null;
  };
  buku: {
    id: string;
    slug: string;
    judul: string;
    penulis: string;
    cover_url: string;
  };
}

type AksiUlasan = "sembunyikan" | "pulihkan" | "arsipkan" | "pulihkan_arsip";

interface KelompokUlasan {
  pembuat: UlasanAdmin["pembuat"];
  ulasan: UlasanAdmin[];
}

interface WargaUlasan {
  id: string;
  nama_lengkap: string;
  nomor_induk: string;
  jabatan: string;
  kelas: string;
  jurusan: string;
  foto_url: string | null;
  jumlah_ulasan: number;
}

interface DetailUlasanWarga {
  data: UlasanAdmin[];
  total: number;
  page: number;
  total_pages: number;
  isLoading: boolean;
  error: string | null;
}

function formatTanggal(value: string) {
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ManajemenUlasanPage() {
  const { toast } = useToast();
  const [tampilan, setTampilan] = React.useState<"warga" | "ulasan">("warga");
  const [warga, setWarga] = React.useState<WargaUlasan[]>([]);
  const [wargaPage, setWargaPage] = React.useState(1);
  const [wargaTotal, setWargaTotal] = React.useState(0);
  const [wargaTotalPages, setWargaTotalPages] = React.useState(1);
  const [wargaLoading, setWargaLoading] = React.useState(true);
  const [wargaError, setWargaError] = React.useState<string | null>(null);
  const [pencarianWarga, setPencarianWarga] = React.useState("");
  const [pencarianWargaAktif, setPencarianWargaAktif] = React.useState("");
  const [wargaTerbuka, setWargaTerbuka] = React.useState<Set<string>>(new Set());
  const [detailUlasanWarga, setDetailUlasanWarga] = React.useState<Record<string, DetailUlasanWarga>>({});
  const [items, setItems] = React.useState<UlasanAdmin[]>([]);
  const [page, setPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [pencarian, setPencarian] = React.useState("");
  const [pencarianAktif, setPencarianAktif] = React.useState("");
  const [status, setStatus] = React.useState("semua");
  const [rating, setRating] = React.useState("");
  const [dari, setDari] = React.useState("");
  const [sampai, setSampai] = React.useState("");
  const [urutan, setUrutan] = React.useState("terbaru");
  const [hanyaTerlapor, setHanyaTerlapor] = React.useState(false);
  const [terbuka, setTerbuka] = React.useState<Set<string>>(new Set());
  const [dipilih, setDipilih] = React.useState<Set<string>>(new Set());
  const [aksiBerjalan, setAksiBerjalan] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<UlasanAdmin | null>(null);
  const [editRating, setEditRating] = React.useState(5);
  const [editKomentar, setEditKomentar] = React.useState("");
  const [alasanEdit, setAlasanEdit] = React.useState("");
  const [hapusTarget, setHapusTarget] = React.useState<string[] | null>(null);

  const muatWarga = React.useCallback(async () => {
    setWargaLoading(true);
    setWargaError(null);
    const params = new URLSearchParams({
      page: String(wargaPage),
      limit: "20",
    });
    if (pencarianWargaAktif) params.set("q", pencarianWargaAktif);

    try {
      const response = await fetch(`/api/v1/admin/ulasan/warga?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.detail || "Daftar warga belum dapat dimuat.");
      if (
        !Array.isArray(json?.data)
        || typeof json?.pagination?.total !== "number"
        || typeof json?.pagination?.total_pages !== "number"
      ) {
        throw new Error("Respons daftar warga tidak valid.");
      }
      setWarga(json.data);
      setWargaTotal(json.pagination.total);
      setWargaTotalPages(Math.max(1, json.pagination.total_pages));
    } catch (loadError) {
      console.error("Admin ulasan warga GET error:", loadError);
      setWargaError(loadError instanceof Error ? loadError.message : "Daftar warga belum dapat dimuat.");
    } finally {
      setWargaLoading(false);
    }
  }, [pencarianWargaAktif, wargaPage]);

  const muatUlasan = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const params = new URLSearchParams({
      page: String(page),
      limit: "20",
      status,
      terlapor: hanyaTerlapor ? "1" : "0",
    });
    if (pencarianAktif) params.set("q", pencarianAktif);
    if (rating) params.set("rating", rating);
    if (dari) params.set("dari", dari);
    if (sampai) params.set("sampai", sampai);
    params.set("urutan", urutan);

    try {
      const response = await fetch(`/api/v1/admin/ulasan?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.detail || "Daftar ulasan belum dapat dimuat.");
      setItems(Array.isArray(json?.data) ? json.data : []);
      setTotal(typeof json?.pagination?.total === "number" ? json.pagination.total : 0);
      setTotalPages(
        typeof json?.pagination?.total_pages === "number"
          ? Math.max(1, json.pagination.total_pages)
          : 1
      );
    } catch (loadError) {
      console.error("Admin ulasan GET error:", loadError);
      setError(loadError instanceof Error ? loadError.message : "Daftar ulasan belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  }, [dari, hanyaTerlapor, page, pencarianAktif, rating, sampai, status, urutan]);

  React.useEffect(() => {
    if (tampilan !== "warga") return;
    const timer = window.setTimeout(() => void muatWarga(), 0);
    return () => window.clearTimeout(timer);
  }, [muatWarga, tampilan]);

  React.useEffect(() => {
    if (tampilan !== "ulasan") return;
    const timer = window.setTimeout(() => void muatUlasan(), 0);
    return () => window.clearTimeout(timer);
  }, [muatUlasan, tampilan]);

  const kelompok = React.useMemo(() => {
    const hasil = new Map<string, KelompokUlasan>();
    for (const item of items) {
      const existing = hasil.get(item.pembuat.id);
      if (existing) existing.ulasan.push(item);
      else hasil.set(item.pembuat.id, { pembuat: item.pembuat, ulasan: [item] });
    }
    return Array.from(hasil.values());
  }, [items]);

  const terapkanFilter = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDipilih(new Set());
    setPage(1);
    setPencarianAktif(pencarian.trim());
  };

  const terapkanPencarianWarga = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setWargaPage(1);
    setPencarianWargaAktif(pencarianWarga.trim());
  };

  const muatUlasanWarga = async (penggunaId: string, pageToLoad: number) => {
    setDetailUlasanWarga((current) => {
      const previous = current[penggunaId];
      return {
        ...current,
        [penggunaId]: {
          data: pageToLoad === 1 ? [] : previous?.data ?? [],
          total: previous?.total ?? 0,
          page: previous?.page ?? 0,
          total_pages: previous?.total_pages ?? 1,
          isLoading: true,
          error: null,
        },
      };
    });

    const params = new URLSearchParams({
      pengguna_id: penggunaId,
      page: String(pageToLoad),
      limit: "20",
      status: "semua",
      terlapor: "0",
      urutan: "terbaru",
    });

    try {
      const response = await fetch(`/api/v1/admin/ulasan?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.detail || "Ulasan warga belum dapat dimuat.");
      if (
        !Array.isArray(json?.data)
        || typeof json?.pagination?.total !== "number"
        || typeof json?.pagination?.total_pages !== "number"
      ) {
        throw new Error("Respons ulasan warga tidak valid.");
      }
      setDetailUlasanWarga((current) => {
        const previous = current[penggunaId];
        return {
          ...current,
          [penggunaId]: {
            data: pageToLoad === 1
              ? json.data
              : [...(previous?.data ?? []), ...json.data],
            total: json.pagination.total,
            page: pageToLoad,
            total_pages: Math.max(1, json.pagination.total_pages),
            isLoading: false,
            error: null,
          },
        };
      });
    } catch (loadError) {
      console.error("Admin ulasan per warga GET error:", loadError);
      setDetailUlasanWarga((current) => {
        const previous = current[penggunaId];
        return {
          ...current,
          [penggunaId]: {
            data: previous?.data ?? [],
            total: previous?.total ?? 0,
            page: previous?.page ?? 0,
            total_pages: previous?.total_pages ?? 1,
            isLoading: false,
            error: loadError instanceof Error ? loadError.message : "Ulasan warga belum dapat dimuat.",
          },
        };
      });
    }
  };

  const ubahWargaTerbuka = (item: WargaUlasan) => {
    const sedangTerbuka = wargaTerbuka.has(item.id);
    setWargaTerbuka((current) => {
      const next = new Set(current);
      if (sedangTerbuka) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
    if (!sedangTerbuka && item.jumlah_ulasan > 0 && !detailUlasanWarga[item.id]) {
      void muatUlasanWarga(item.id, 1);
    }
  };

  const bukaPengelolaanUlasanWarga = (item: WargaUlasan) => {
    setTampilan("ulasan");
    setDipilih(new Set());
    setPage(1);
    setPencarian(item.nomor_induk);
    setPencarianAktif(item.nomor_induk);
    setStatus("semua");
    setRating("");
    setDari("");
    setSampai("");
    setUrutan("terbaru");
    setHanyaTerlapor(false);
  };

  const ubahFilter = (callback: () => void) => {
    setDipilih(new Set());
    setPage(1);
    callback();
  };
  const adaFilterAktif =
    Boolean(pencarianAktif || rating || dari || sampai || hanyaTerlapor) || status !== "semua";

  const ubahPilihan = (id: string, checked: boolean) => {
    setDipilih((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const prosesAksi = async (aksi: AksiUlasan, ids: string[]) => {
    if (!ids.length || aksiBerjalan) return;
    setAksiBerjalan(true);
    try {
      const response = await fetch("/api/v1/admin/ulasan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi, ulasan_ids: ids }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        toast({ message: json?.detail || "Perubahan ulasan gagal disimpan.", variant: "error" });
        return;
      }
      setDipilih(new Set());
      toast({ message: `${json.jumlah_diproses} ulasan berhasil diperbarui.`, variant: "success" });
      setDetailUlasanWarga({});
      await Promise.all([muatUlasan(), muatWarga()]);
    } catch {
      toast({ message: "Gagal terhubung ke server.", variant: "error" });
    } finally {
      setAksiBerjalan(false);
    }
  };

  const mulaiEdit = (item: UlasanAdmin) => {
    setEditTarget(item);
    setEditRating(item.rating);
    setEditKomentar(item.komentar);
    setAlasanEdit("");
  };

  const simpanEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editTarget || aksiBerjalan) return;
    setAksiBerjalan(true);
    try {
      const response = await fetch("/api/v1/admin/ulasan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aksi: "ubah",
          ulasan_ids: [editTarget.id],
          rating: editRating,
          komentar: editKomentar.trim(),
          alasan: alasanEdit.trim() || undefined,
        }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        toast({ message: json?.detail || "Ulasan gagal diperbarui.", variant: "error" });
        return;
      }
      setEditTarget(null);
      toast({ message: "Ulasan berhasil diperbarui.", variant: "success" });
      setDetailUlasanWarga({});
      await Promise.all([muatUlasan(), muatWarga()]);
    } catch {
      toast({ message: "Gagal terhubung ke server.", variant: "error" });
    } finally {
      setAksiBerjalan(false);
    }
  };

  const hapusPermanen = async () => {
    if (!hapusTarget || aksiBerjalan) return;
    setAksiBerjalan(true);
    try {
      const response = await fetch("/api/v1/admin/ulasan", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ulasan_ids: hapusTarget }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        toast({ message: json?.detail || "Ulasan gagal dihapus.", variant: "error" });
        return;
      }
      setHapusTarget(null);
      setDipilih(new Set());
      toast({
        message: `${json.jumlah_dihapus} ulasan dihapus. Riwayat laporan tetap tersimpan.`,
        variant: "success",
      });
      setDetailUlasanWarga({});
      await Promise.all([muatUlasan(), muatWarga()]);
    } catch {
      toast({ message: "Gagal terhubung ke server.", variant: "error" });
    } finally {
      setAksiBerjalan(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">
            Manajemen Ulasan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {tampilan === "warga"
              ? "Semua akun warga aktif, termasuk yang belum menulis ulasan."
              : "Ulasan dikelompokkan berdasarkan akun warga."}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {tampilan === "warga" ? (
            <>
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>{wargaTotal.toLocaleString("id-ID")} warga</span>
            </>
          ) : (
            <>
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span>{total.toLocaleString("id-ID")} ulasan</span>
            </>
          )}
        </div>
      </header>

      <nav aria-label="Tampilan manajemen ulasan" className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={tampilan === "warga" ? "default" : "outline"}
          aria-pressed={tampilan === "warga"}
          className="min-h-11"
          onClick={() => setTampilan("warga")}
        >
          Semua warga
        </Button>
        <Button
          type="button"
          variant={tampilan === "ulasan" ? "default" : "outline"}
          aria-pressed={tampilan === "ulasan"}
          className="min-h-11"
          onClick={() => setTampilan("ulasan")}
        >
          Daftar ulasan
        </Button>
      </nav>

      {tampilan === "warga" ? (
        <div className="space-y-4">
          <section className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
            <form
              aria-label="Pencarian warga"
              onSubmit={terapkanPencarianWarga}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <label htmlFor="warga-ulasan-cari" className="block text-xs font-semibold text-heading">
                  Cari warga
                </label>
                <input
                  id="warga-ulasan-cari"
                  name="q"
                  type="search"
                  value={pencarianWarga}
                  onChange={(event) => setPencarianWarga(event.target.value)}
                  placeholder="Nama, nomor induk, kelas, atau jurusan"
                  className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <Button type="submit" className="min-h-11">
                Cari
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={!pencarianWarga && !pencarianWargaAktif}
                onClick={() => {
                  setPencarianWarga("");
                  setPencarianWargaAktif("");
                  setWargaPage(1);
                  setWargaTerbuka(new Set());
                }}
              >
                Reset
              </Button>
            </form>
          </section>

          {wargaError ? (
            <section role="alert" className="rounded-xl border border-destructive/30 bg-card p-6 text-center">
              <p className="text-sm text-destructive">{wargaError}</p>
              <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => void muatWarga()}>
                Coba lagi
              </Button>
            </section>
          ) : wargaLoading ? (
            <div role="status" aria-label="Memuat daftar warga" className="space-y-3">
              <span className="sr-only">Memuat daftar warga...</span>
              {[0, 1, 2].map((item) => (
                <div key={item} aria-hidden="true" className="h-20 animate-pulse rounded-xl border border-border bg-card" />
              ))}
            </div>
          ) : warga.length === 0 ? (
            <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
              <Users className="mx-auto h-9 w-9 text-muted-foreground" aria-hidden="true" />
              <h2 className="mt-3 text-base font-semibold text-heading">
                {pencarianWargaAktif ? "Warga tidak ditemukan" : "Belum ada akun warga"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {pencarianWargaAktif
                  ? "Coba nama, nomor induk, kelas, atau jurusan yang berbeda."
                  : "Akun warga akan tampil di sini."}
              </p>
            </section>
          ) : (
            <div className="space-y-3">
              {warga.map((item) => {
                const isOpen = wargaTerbuka.has(item.id);
                const detail = detailUlasanWarga[item.id];
                return (
                  <section key={item.id} className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                    <div className="flex items-center gap-2 px-3 py-3 sm:px-4">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`ulasan-warga-${item.id}`}
                        onClick={() => ubahWargaTerbuka(item)}
                        className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <UserAvatar src={item.foto_url} nama={item.nama_lengkap} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-heading">
                            {item.nama_lengkap}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {item.nomor_induk} · {[item.kelas, item.jurusan].filter(Boolean).join(" ") || item.jabatan}
                          </span>
                        </span>
                        <Badge variant={item.jumlah_ulasan > 0 ? "secondary" : "outline"} className="shrink-0">
                          {item.jumlah_ulasan === 0
                            ? "Belum ada ulasan"
                            : `${item.jumlah_ulasan} ulasan`}
                        </Badge>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    {isOpen && (
                      <div id={`ulasan-warga-${item.id}`} className="border-t border-border">
                        {item.jumlah_ulasan === 0 ? (
                          <p className="p-4 text-sm text-muted-foreground">
                            Warga ini belum memiliki ulasan.
                          </p>
                        ) : detail?.error ? (
                          <div role="alert" className="p-4">
                            <p className="text-sm text-destructive">{detail.error}</p>
                            <Button
                              type="button"
                              variant="outline"
                              className="mt-3 min-h-11"
                              onClick={() => void muatUlasanWarga(item.id, 1)}
                            >
                              Coba lagi
                            </Button>
                          </div>
                        ) : detail?.isLoading ? (
                          <p role="status" className="p-4 text-sm text-muted-foreground">
                            Memuat ulasan warga...
                          </p>
                        ) : detail?.data.length ? (
                          <>
                            <div className="divide-y divide-border">
                              {detail.data.map((ulasan) => (
                                <article key={ulasan.id} className="space-y-2 p-4">
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <h3 className="wrap-break-word text-sm font-semibold text-heading">
                                        {ulasan.buku.judul}
                                      </h3>
                                      <p className="text-xs text-muted-foreground">{ulasan.buku.penulis}</p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      {ulasan.disembunyikan ? (
                                        <Badge variant="outline">Disembunyikan</Badge>
                                      ) : (
                                        <Badge variant="secondary">Tayang</Badge>
                                      )}
                                      {ulasan.jumlah_laporan > 0 && (
                                        <Badge variant="destructive">{ulasan.jumlah_laporan} laporan</Badge>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <RatingBintang nilai={ulasan.rating} ukuran={15} />
                                    <span className="text-xs font-semibold text-heading">{ulasan.rating}/5</span>
                                    <span className="text-xs text-muted-foreground">
                                      {formatTanggal(ulasan.created_at)}
                                    </span>
                                  </div>
                                  <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-foreground">
                                    {ulasan.komentar}
                                  </p>
                                </article>
                              ))}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                              <p className="text-xs text-muted-foreground">
                                Menampilkan {detail.data.length} dari {detail.total} ulasan
                              </p>
                              {detail.page < detail.total_pages && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="min-h-11"
                                  onClick={() => void muatUlasanWarga(item.id, detail.page + 1)}
                                >
                                  Muat ulasan lainnya
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                className="min-h-11"
                                onClick={() => bukaPengelolaanUlasanWarga(item)}
                              >
                                Kelola ulasan
                              </Button>
                            </div>
                          </>
                        ) : (
                          <p className="p-4 text-sm text-muted-foreground">
                            Tidak ada ulasan aktif untuk warga ini.
                          </p>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {!wargaLoading && !wargaError && wargaTotalPages > 1 && (
            <nav aria-label="Halaman warga" className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Halaman {wargaPage} dari {wargaTotalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Halaman warga sebelumnya"
                  disabled={wargaPage <= 1}
                  onClick={() => {
                    setWargaTerbuka(new Set());
                    setWargaPage((current) => Math.max(1, current - 1));
                  }}
                  className="min-h-11 min-w-11 px-3"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="sr-only">Sebelumnya</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Halaman warga berikutnya"
                  disabled={wargaPage >= wargaTotalPages}
                  onClick={() => {
                    setWargaTerbuka(new Set());
                    setWargaPage((current) => Math.min(wargaTotalPages, current + 1));
                  }}
                  className="min-h-11 min-w-11 px-3"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span className="sr-only">Berikutnya</span>
                </Button>
              </div>
            </nav>
          )}
        </div>
      ) : (
        <div className="space-y-5">
      <section className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
        <search>
          <form
            aria-label="Pencarian dan filter ulasan"
            onSubmit={terapkanFilter}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            <div className="space-y-1">
              <label htmlFor="ulasan-cari" className="block text-xs font-semibold text-heading">
                Cari ulasan
              </label>
              <input
                id="ulasan-cari"
                name="q"
                type="search"
                value={pencarian}
                onChange={(event) => setPencarian(event.target.value)}
                placeholder="Nama, nomor induk, buku, atau isi"
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ulasan-status" className="block text-xs font-semibold text-heading">
                Status
              </label>
              <select
                id="ulasan-status"
                name="status"
                value={status}
                onChange={(event) => ubahFilter(() => setStatus(event.target.value))}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="semua">Semua</option>
                <option value="tayang">Tayang</option>
                <option value="tersembunyi">Disembunyikan</option>
                <option value="arsip">Diarsipkan</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="ulasan-rating" className="block text-xs font-semibold text-heading">
                Rating
              </label>
              <select
                id="ulasan-rating"
                name="rating"
                value={rating}
                onChange={(event) => ubahFilter(() => setRating(event.target.value))}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Semua rating</option>
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value} bintang
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="ulasan-dari" className="block text-xs font-semibold text-heading">
                Dari tanggal
              </label>
              <input
                id="ulasan-dari"
                name="dari"
                type="date"
                value={dari}
                onChange={(event) => ubahFilter(() => setDari(event.target.value))}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ulasan-sampai" className="block text-xs font-semibold text-heading">
                Sampai tanggal
              </label>
              <input
                id="ulasan-sampai"
                name="sampai"
                type="date"
                value={sampai}
                onChange={(event) => ubahFilter(() => setSampai(event.target.value))}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ulasan-urutan" className="block text-xs font-semibold text-heading">
                Urutkan
              </label>
              <select
                id="ulasan-urutan"
                name="urutan"
                value={urutan}
                onChange={(event) => ubahFilter(() => setUrutan(event.target.value))}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="terbaru">Terbaru</option>
                <option value="terlama">Terlama</option>
                <option value="rating_tertinggi">Rating tertinggi</option>
                <option value="rating_terendah">Rating terendah</option>
                <option value="laporan_terbanyak">Laporan terbanyak</option>
              </select>
            </div>
            <label className="flex min-h-11 items-center gap-2 self-end rounded-lg border border-border px-3 text-sm text-foreground">
              <input
                type="checkbox"
                name="terlapor"
                checked={hanyaTerlapor}
                onChange={(event) => ubahFilter(() => setHanyaTerlapor(event.target.checked))}
                className="h-4 w-4 accent-primary"
              />
              Ada laporan
            </label>
            <Button type="submit" className="min-h-11 self-end">
              Terapkan
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 self-end"
              disabled={!adaFilterAktif && urutan === "terbaru"}
              onClick={() => {
                setDipilih(new Set());
                setPage(1);
                setPencarian("");
                setPencarianAktif("");
                setStatus("semua");
                setRating("");
                setDari("");
                setSampai("");
                setUrutan("terbaru");
                setHanyaTerlapor(false);
              }}
            >
              Reset filter
            </Button>
          </form>
        </search>

        {dipilih.size > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <span className="mr-1 text-sm font-semibold text-heading">
              {dipilih.size} dipilih
            </span>
            {status !== "arsip" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={aksiBerjalan}
                  onClick={() => void prosesAksi("sembunyikan", Array.from(dipilih))}
                  className="min-h-11"
                >
                  <EyeOff className="mr-2 h-4 w-4" />
                  Sembunyikan
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={aksiBerjalan}
                  onClick={() => void prosesAksi("pulihkan", Array.from(dipilih))}
                  className="min-h-11"
                >
                  <Eye className="mr-2 h-4 w-4" />
                  Pulihkan
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={aksiBerjalan}
                  onClick={() => void prosesAksi("arsipkan", Array.from(dipilih))}
                  className="min-h-11"
                >
                  <Archive className="mr-2 h-4 w-4" />
                  Arsipkan
                </Button>
              </>
            )}
            {status === "arsip" && (
              <Button
                type="button"
                variant="outline"
                disabled={aksiBerjalan}
                onClick={() => void prosesAksi("pulihkan_arsip", Array.from(dipilih))}
                className="min-h-11"
              >
                <Archive className="mr-2 h-4 w-4" />
                Pulihkan dari arsip
              </Button>
            )}
            <Button
              type="button"
              variant="destructive"
              disabled={aksiBerjalan}
              onClick={() => setHapusTarget(Array.from(dipilih))}
              className="min-h-11"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Hapus permanen
            </Button>
          </div>
        )}
      </section>

      {error ? (
        <section role="alert" className="rounded-xl border border-destructive/30 bg-card p-6 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => void muatUlasan()}>
            Coba lagi
          </Button>
        </section>
      ) : isLoading ? (
        <div className="space-y-3" aria-label="Memuat daftar ulasan">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-24 animate-pulse rounded-xl border border-border bg-card" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
          <Users className="mx-auto h-9 w-9 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-heading">
            {!adaFilterAktif
              ? "Belum ada ulasan warga"
              : "Tidak ada ulasan yang sesuai"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {!adaFilterAktif
              ? "Ulasan warga akan tampil di sini setelah tersedia."
              : "Ubah pencarian atau filter untuk melihat hasil lain."}
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {kelompok.map((grup) => {
            const isOpen = terbuka.has(grup.pembuat.id);
            const groupIds = grup.ulasan.map((item) => item.id);
            const selectedCount = groupIds.filter((id) => dipilih.has(id)).length;
            const allSelected = selectedCount === groupIds.length;
            return (
              <section key={grup.pembuat.id} className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                <div className="flex items-center gap-2 px-3 py-3 sm:px-4">
                  <label className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-muted">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      aria-label={`Pilih semua ulasan ${grup.pembuat.nama_lengkap}`}
                      onChange={(event) =>
                        groupIds.forEach((id) => ubahPilihan(id, event.target.checked))
                      }
                      className="h-4 w-4 accent-primary"
                    />
                  </label>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`ulasan-warga-${grup.pembuat.id}`}
                    onClick={() =>
                      setTerbuka((current) => {
                        const next = new Set(current);
                        if (next.has(grup.pembuat.id)) next.delete(grup.pembuat.id);
                        else next.add(grup.pembuat.id);
                        return next;
                      })
                    }
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <UserAvatar
                      src={grup.pembuat.foto_url}
                      nama={grup.pembuat.nama_lengkap}
                      size={40}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-heading">
                        {grup.pembuat.nama_lengkap}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {grup.pembuat.nomor_induk} · {grup.pembuat.kelas} {grup.pembuat.jurusan}
                      </span>
                    </span>
                    <Badge variant="secondary" className="hidden shrink-0 sm:inline-flex">
                      {grup.ulasan.length} ulasan
                    </Badge>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {isOpen && (
                  <div id={`ulasan-warga-${grup.pembuat.id}`} className="border-t border-border">
                    {grup.ulasan.map((item) => (
                      <article
                        key={item.id}
                        className="grid gap-3 border-b border-border p-3 last:border-b-0 sm:grid-cols-[auto_3.5rem_minmax(0,1fr)_auto] sm:items-start sm:gap-4 sm:p-4"
                      >
                        <label className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-muted sm:mt-1">
                          <input
                            type="checkbox"
                            checked={dipilih.has(item.id)}
                            aria-label={`Pilih ulasan ${item.buku.judul} oleh ${item.pembuat.nama_lengkap}`}
                            onChange={(event) => ubahPilihan(item.id, event.target.checked)}
                            className="h-4 w-4 accent-primary"
                          />
                        </label>
                        <div className="hidden w-14 overflow-hidden rounded-md border border-border sm:block">
                          <BookCover
                            src={item.buku.cover_url}
                            judul={item.buku.judul}
                            fit="cover"
                            borderless
                            sizes="56px"
                          />
                        </div>
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="wrap-break-word text-sm font-semibold text-heading">
                                {item.buku.judul}
                              </h3>
                              <p className="text-xs text-muted-foreground">{item.buku.penulis}</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {item.dihapus_pada ? (
                                <Badge variant="outline">Diarsipkan</Badge>
                              ) : item.disembunyikan ? (
                                <Badge variant="outline">Disembunyikan</Badge>
                              ) : (
                                <Badge variant="secondary">Tayang</Badge>
                              )}
                              {item.jumlah_laporan > 0 && (
                                <Badge variant="destructive">
                                  {item.jumlah_laporan} laporan
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <RatingBintang nilai={item.rating} ukuran={15} />
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-heading">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                              {item.rating}/5
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatTanggal(item.created_at)}
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-foreground">
                            {item.komentar}
                          </p>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Aksi ulasan buku ${item.buku.judul}`}
                              className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <ChevronDown className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            {!item.dihapus_pada && (
                              <>
                                <DropdownMenuItem
                                  onClick={() => mulaiEdit(item)}
                                  className="min-h-10 cursor-pointer gap-2"
                                >
                                  <Pencil className="h-4 w-4" />
                                  Edit isi dan rating
                                </DropdownMenuItem>
                                {item.disembunyikan ? (
                                  <DropdownMenuItem
                                    onClick={() => void prosesAksi("pulihkan", [item.id])}
                                    className="min-h-10 cursor-pointer gap-2"
                                  >
                                    <Eye className="h-4 w-4" />
                                    Tampilkan kembali
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    onClick={() => void prosesAksi("sembunyikan", [item.id])}
                                    className="min-h-10 cursor-pointer gap-2"
                                  >
                                    <EyeOff className="h-4 w-4" />
                                    Sembunyikan
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  onClick={() => void prosesAksi("arsipkan", [item.id])}
                                  className="min-h-10 cursor-pointer gap-2"
                                >
                                  <Archive className="h-4 w-4" />
                                  Arsipkan ulasan
                                </DropdownMenuItem>
                              </>
                            )}
                            {item.dihapus_pada && (
                              <DropdownMenuItem
                                onClick={() => void prosesAksi("pulihkan_arsip", [item.id])}
                                className="min-h-10 cursor-pointer gap-2"
                              >
                                <Archive className="h-4 w-4" />
                                Pulihkan dari arsip
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              onClick={() => setHapusTarget([item.id])}
                              className="min-h-10 cursor-pointer gap-2 text-destructive focus:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                              Hapus permanen
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {!isLoading && !error && totalPages > 1 && (
        <nav aria-label="Halaman ulasan" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Halaman {page} dari {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              aria-label="Halaman sebelumnya"
              disabled={page <= 1}
              onClick={() => {
                setDipilih(new Set());
                setPage((current) => Math.max(1, current - 1));
              }}
              className="min-h-11 min-w-11 px-3"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="sr-only">Sebelumnya</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-label="Halaman berikutnya"
              disabled={page >= totalPages}
              onClick={() => {
                setDipilih(new Set());
                setPage((current) => Math.min(totalPages, current + 1));
              }}
              className="min-h-11 min-w-11 px-3"
            >
              <ChevronRight className="h-4 w-4" />
              <span className="sr-only">Berikutnya</span>
            </Button>
          </div>
        </nav>
      )}
        </div>
      )}

      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit ulasan warga</DialogTitle>
            <DialogDescription>
              Nama penulis tetap milik warga. Perubahan isi dan rating dicatat di Audit Log.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={simpanEdit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="edit-ulasan-rating" className="block text-sm font-medium text-heading">
                Rating
              </label>
              <select
                id="edit-ulasan-rating"
                name="rating"
                required
                value={editRating}
                onChange={(event) => setEditRating(Number(event.target.value))}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>{value} dari 5</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-ulasan-komentar" className="block text-sm font-medium text-heading">
                Isi ulasan
              </label>
              <textarea
                id="edit-ulasan-komentar"
                name="komentar"
                required
                minLength={3}
                maxLength={500}
                rows={5}
                value={editKomentar}
                onChange={(event) => setEditKomentar(event.target.value)}
                className="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p className="text-right text-xs text-muted-foreground">{editKomentar.length}/500</p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-ulasan-alasan" className="block text-sm font-medium text-heading">
                Catatan perubahan (opsional)
              </label>
              <input
                id="edit-ulasan-alasan"
                name="alasan"
                maxLength={500}
                value={alasanEdit}
                onChange={(event) => setAlasanEdit(event.target.value)}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)} disabled={aksiBerjalan}>
                Batal
              </Button>
              <Button type="submit" loading={aksiBerjalan} loadingText="Menyimpan...">
                Simpan perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={hapusTarget !== null} onOpenChange={(open) => !open && !aksiBerjalan && setHapusTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus ulasan secara permanen?</DialogTitle>
            <DialogDescription>
              {hapusTarget?.length ?? 0} ulasan akan dihapus dari katalog. Riwayat laporan tetap disimpan untuk audit.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setHapusTarget(null)}
              disabled={aksiBerjalan}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={aksiBerjalan}
              loadingText="Menghapus..."
              onClick={() => void hapusPermanen()}
            >
              Hapus permanen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
