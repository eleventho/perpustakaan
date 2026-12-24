"use client";

import * as React from "react";
import { CalendarDays, BookOpen, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import { BookCover } from "@/components/media/book-cover";
import { PaginationControls } from "@/components/admin/pagination-controls";
import Link from "next/link";

interface SesiWarga {
  id: string;
  status: "hadir" | "tidak_hadir";
  buku_id: string | null;
  judul_buku: string | null;
  penulis_buku: string | null;
  halaman_dari: number | null;
  halaman_sampai: number | null;
  metode: "kiosk" | "mandiri" | null;
  waktu_input: string | null;
  buku_ada: boolean;
  cover_url: string | null;
  kategori_slug: string | null;
  dapat_input: boolean;
  sesi: {
    slug: string;
    judul: string;
    status: "aktif" | "selesai";
    created_at: string;
    selesai_pada: string | null;
  };
}

interface BukuKatalog {
  id: string;
  judul: string;
  penulis: string;
}

function pesanDariRespons(body: unknown, fallback: string) {
  if (typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string") {
    return body.detail;
  }
  return fallback;
}

function formatTanggal(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

interface TabRiwayatMembacaProps {
  previewLimit?: number;
}

export function TabRiwayatMembaca({ previewLimit }: TabRiwayatMembacaProps) {
  const { user } = useAuth();
  const [sesi, setSesi] = React.useState<SesiWarga[]>([]);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalSesi, setTotalSesi] = React.useState(0);
  const [sedangMemuat, setSedangMemuat] = React.useState(true);
  const [galat, setGalat] = React.useState("");
  const [sesiDipilih, setSesiDipilih] = React.useState<SesiWarga | null>(null);
  const [judulBuku, setJudulBuku] = React.useState("");
  const [penulisBuku, setPenulisBuku] = React.useState("");
  const [bukuId, setBukuId] = React.useState<string | null>(null);
  const [halamanDari, setHalamanDari] = React.useState("");
  const [halamanSampai, setHalamanSampai] = React.useState("");
  const [saranBuku, setSaranBuku] = React.useState<BukuKatalog[]>([]);
  const [fokus_judul_buku, set_fokus_judul_buku] = React.useState(false);
  const [saran_buku_terbuka, set_saran_buku_terbuka] = React.useState(false);
  const [indeks_saran_buku_aktif, set_indeks_saran_buku_aktif] = React.useState(-1);
  const [buku_sedang_dicari, set_buku_sedang_dicari] = React.useState(false);
  const [galat_cari_buku, set_galat_cari_buku] = React.useState("");
  const [dialogBacaanContainer, setDialogBacaanContainer] = React.useState<HTMLDivElement | null>(null);
  const [galatForm, setGalatForm] = React.useState("");
  const [sedangMenyimpan, setSedangMenyimpan] = React.useState(false);
  const id_daftar_saran_buku = React.useId();
  const pilihan_saran_buku = saranBuku.slice(0, 5);
  const daftar_saran_buku_terbuka =
    saran_buku_terbuka && fokus_judul_buku && judulBuku.trim().length >= 2 && !bukuId;

  const muatSesi = React.useCallback(async () => {
    setSedangMemuat(true);
    setGalat("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });
      const response = await fetch(`/api/v1/profil/literasi?${params}`, { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(pesanDariRespons(body, "Gagal memuat Pekan Literasi."));
      setSesi(Array.isArray(body?.data) ? body.data : []);
      setTotalPages(Math.max(Number(body?.pagination?.total_pages) || 1, 1));
      setTotalSesi(Number(body?.pagination?.total) || 0);
    } catch (error) {
      setGalat(error instanceof Error ? error.message : "Gagal memuat Pekan Literasi.");
    } finally {
      setSedangMemuat(false);
    }
  }, [page]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => void muatSesi(), 0);
    return () => window.clearTimeout(timer);
  }, [muatSesi]);

  useRealtimeSync({
    enabled: Boolean(user),
    konteks: "warga",
    userId: user?.id,
    topics: ["literasi"],
    onSync: muatSesi,
  });

  React.useEffect(() => {
    const term = judulBuku.trim();
    if (!sesiDipilih || term.length < 2 || bukuId || !fokus_judul_buku) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      set_buku_sedang_dicari(true);
      set_galat_cari_buku("");
      set_saran_buku_terbuka(true);
      try {
        const response = await fetch(`/api/v1/katalog?q=${encodeURIComponent(term)}&limit=5`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(pesanDariRespons(body, "Gagal mencari katalog buku."));
        const books = Array.isArray(body?.data) ? body.data as BukuKatalog[] : [];
        const cocok = books.find((buku) => buku.judul.toLocaleLowerCase("id-ID") === term.toLocaleLowerCase("id-ID"));
        if (cocok) {
          setBukuId(cocok.id);
          setJudulBuku(cocok.judul);
          setPenulisBuku(cocok.penulis);
          setSaranBuku([]);
          set_saran_buku_terbuka(false);
          set_indeks_saran_buku_aktif(-1);
        } else {
          setSaranBuku(books);
          set_indeks_saran_buku_aktif(-1);
          set_saran_buku_terbuka(true);
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          set_galat_cari_buku(error instanceof Error ? error.message : "Gagal mencari katalog buku.");
          setSaranBuku([]);
          set_saran_buku_terbuka(true);
        }
      } finally {
        if (!controller.signal.aborted) set_buku_sedang_dicari(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [judulBuku, sesiDipilih, bukuId, fokus_judul_buku]);

  const bukaForm = (baris: SesiWarga) => {
    setSesiDipilih(baris);
    setJudulBuku(baris.judul_buku ?? "");
    setPenulisBuku(baris.penulis_buku ?? "");
    setBukuId(baris.buku_id);
    setHalamanDari(baris.halaman_dari?.toString() ?? "");
    setHalamanSampai(baris.halaman_sampai?.toString() ?? "");
    setGalatForm("");
    setSaranBuku([]);
    set_fokus_judul_buku(false);
    set_saran_buku_terbuka(false);
    set_indeks_saran_buku_aktif(-1);
    set_buku_sedang_dicari(false);
    set_galat_cari_buku("");
  };

  const pilihBuku = (buku: BukuKatalog) => {
    setBukuId(buku.id);
    setJudulBuku(buku.judul);
    setPenulisBuku(buku.penulis);
    setSaranBuku([]);
    set_saran_buku_terbuka(false);
    set_indeks_saran_buku_aktif(-1);
    set_galat_cari_buku("");
  };

  const simpanBacaan = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sesiDipilih) return;
    setGalatForm("");
    setSedangMenyimpan(true);
    try {
      const dari = Number(halamanDari);
      const sampai = Number(halamanSampai);
      if (!Number.isInteger(dari) || !Number.isInteger(sampai) || dari < 1 || sampai < dari) {
        throw new Error("Rentang halaman harus berupa angka positif dan halaman akhir tidak boleh lebih kecil.");
      }
      const response = await fetch(`/api/v1/profil/literasi/${encodeURIComponent(sesiDipilih.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          judul_buku: judulBuku.trim(),
          penulis_buku: penulisBuku.trim() || null,
          buku_id: bukuId,
          halaman_dari: dari,
          halaman_sampai: sampai,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(pesanDariRespons(body, "Bacaan gagal disimpan."));
      setSesiDipilih(null);
      await muatSesi();
    } catch (error) {
      setGalatForm(error instanceof Error ? error.message : "Bacaan gagal disimpan.");
    } finally {
      setSedangMenyimpan(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="hidden border-b border-border pb-4 lg:block">
        <h2 className="text-xl font-bold tracking-tight text-heading sm:text-2xl">Pekan Literasi</h2>
        <p className="mt-1 text-sm text-muted-foreground">Sesi dan bacaan yang tercatat untuk akun Anda.</p>
      </header>

      {galat && (
        <div role="alert" className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between">
          <p>{galat}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void muatSesi()}>Coba lagi</Button>
        </div>
      )}

      {sedangMemuat ? (
        <div role="status" className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Memuat sesi Pekan Literasi...
        </div>
      ) : !galat && sesi.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-5 py-12 text-center">
          <BookOpen className="mx-auto mb-3 h-7 w-7 text-primary" aria-hidden="true" />
          <h3 className="font-semibold text-heading">Belum ada sesi Pekan Literasi</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Sesi yang dibuat admin akan muncul di sini. Guru dan staf dapat mengisi bacaan selama sesi masih aktif.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {(previewLimit ? sesi.slice(0, previewLimit) : sesi).map((baris) => (
            <article key={baris.id} className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className={`break-words text-base font-semibold ${baris.status === "tidak_hadir" ? "line-through text-muted-foreground" : "text-heading"}`}>
                      {baris.sesi.judul}
                    </h3>
                    <span className={`inline-flex min-h-7 items-center rounded-md border px-2.5 text-xs font-semibold ${
                      baris.sesi.status === "aktif"
                        ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                        : "border-border bg-muted text-muted-foreground"
                    }`}>
                      {baris.sesi.status === "aktif" ? "Aktif" : "Selesai"}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <CalendarDays className="h-4 w-4" aria-hidden="true" />
                    {formatTanggal(baris.sesi.created_at)}
                  </p>
                </div>
                <span className={`inline-flex min-h-8 w-fit items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold ${
                  baris.status === "hadir"
                    ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                    : "border-border bg-muted text-muted-foreground"
                }`}>
                  {baris.status === "hadir" && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  {baris.status === "hadir" ? "Hadir" : "Tidak hadir"}
                </span>
              </div>

              {baris.status === "hadir" ? (
                <div className="mt-4 border-t border-border pt-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    {baris.buku_ada ? (
                      <div className="w-16 shrink-0 overflow-hidden rounded-lg">
                        <BookCover
                          src={baris.cover_url}
                          judul={baris.judul_buku ?? "Buku"}
                          kategoriSlug={baris.kategori_slug ?? undefined}
                          fit="cover"
                          sizes="64px"
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-[2/3] w-16 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40 text-xs font-semibold text-muted-foreground">
                        None
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-heading">{baris.judul_buku}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{baris.penulis_buku || "Penulis tidak dicatat"}</p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Halaman {baris.halaman_dari} sampai {baris.halaman_sampai}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {baris.metode === "mandiri" ? "Diisi mandiri" : "Dicatat petugas"}
                        {baris.waktu_input ? ` pukul ${new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date(baris.waktu_input))}` : ""}
                      </p>
                    </div>
                    {baris.dapat_input && (
                      <Button type="button" variant="outline" onClick={() => bukaForm(baris)}>Ubah bacaan</Button>
                    )}
                  </div>
                </div>
              ) : baris.dapat_input ? (
                <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground">Isi judul buku dan halaman yang Anda baca pada sesi ini.</p>
                  <Button type="button" onClick={() => bukaForm(baris)}>Isi bacaan</Button>
                </div>
              ) : (
                <div className="mt-4 flex gap-3 border-t border-border pt-4">
                  <div className="flex aspect-[2/3] w-16 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40 text-xs font-semibold text-muted-foreground">
                    None
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Bacaan belum dicatat. Minta petugas mencatat kehadiran Anda.
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {previewLimit && totalSesi > previewLimit && (
        <div className="flex justify-center pt-1">
            <Button asChild variant="outline" className="min-h-[44px] min-w-[220px]">
              <Link href="/profil/literasi">Muat Lebih Banyak</Link>
            </Button>
        </div>
      )}
      {!previewLimit && (
        <PaginationControls
          page={page}
          totalPages={totalPages}
          total={totalSesi}
          limit={20}
          itemCount={sesi.length}
          label="Halaman riwayat Pekan Literasi"
          onPageChange={setPage}
        />
      )}

      <Dialog open={Boolean(sesiDipilih)} onOpenChange={(open) => { if (!open) setSesiDipilih(null); }}>
        <DialogContent ref={setDialogBacaanContainer}>
          <DialogHeader>
            <DialogTitle id="form-mandiri-literasi-title">Catat bacaan</DialogTitle>
            <DialogDescription>{sesiDipilih?.sesi.judul}</DialogDescription>
          </DialogHeader>
          <form aria-labelledby="form-mandiri-literasi-title" onSubmit={simpanBacaan} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="judul-mandiri-literasi" className="text-sm font-medium text-heading">Judul buku</label>
              <Popover
                open={daftar_saran_buku_terbuka}
                onOpenChange={(open) => {
                  set_saran_buku_terbuka(open);
                  if (!open) set_indeks_saran_buku_aktif(-1);
                }}
              >
                <PopoverAnchor asChild>
                  <input
                    id="judul-mandiri-literasi"
                    name="judul_buku"
                    required
                    maxLength={200}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={daftar_saran_buku_terbuka}
                    aria-controls={daftar_saran_buku_terbuka && pilihan_saran_buku.length > 0 ? id_daftar_saran_buku : undefined}
                    aria-activedescendant={
                      daftar_saran_buku_terbuka && indeks_saran_buku_aktif >= 0
                        ? `${id_daftar_saran_buku}-opsi-${indeks_saran_buku_aktif}`
                        : undefined
                    }
                    aria-busy={buku_sedang_dicari}
                    value={judulBuku}
                    onFocus={() => {
                      set_fokus_judul_buku(true);
                      if (judulBuku.trim().length >= 2 && !bukuId) set_saran_buku_terbuka(true);
                    }}
                    onBlur={() => {
                      set_fokus_judul_buku(false);
                      set_saran_buku_terbuka(false);
                      set_indeks_saran_buku_aktif(-1);
                      set_buku_sedang_dicari(false);
                    }}
                    onChange={(event) => {
                      setJudulBuku(event.target.value);
                      setBukuId(null);
                      setPenulisBuku("");
                      setSaranBuku([]);
                      set_saran_buku_terbuka(false);
                      set_indeks_saran_buku_aktif(-1);
                      set_buku_sedang_dicari(false);
                      set_galat_cari_buku("");
                    }}
                    onKeyDown={(event) => {
                      if (event.nativeEvent.isComposing) return;
                      if (event.key === "ArrowDown" && pilihan_saran_buku.length > 0) {
                        event.preventDefault();
                        set_saran_buku_terbuka(true);
                        set_indeks_saran_buku_aktif((indeks) =>
                          indeks < 0 ? 0 : Math.min(indeks + 1, pilihan_saran_buku.length - 1)
                        );
                      } else if (event.key === "ArrowUp" && pilihan_saran_buku.length > 0) {
                        event.preventDefault();
                        set_saran_buku_terbuka(true);
                        set_indeks_saran_buku_aktif((indeks) =>
                          indeks <= 0 ? pilihan_saran_buku.length - 1 : indeks - 1
                        );
                      } else if (
                        event.key === "Enter" &&
                        daftar_saran_buku_terbuka &&
                        indeks_saran_buku_aktif >= 0 &&
                        pilihan_saran_buku[indeks_saran_buku_aktif]
                      ) {
                        event.preventDefault();
                        pilihBuku(pilihan_saran_buku[indeks_saran_buku_aktif]);
                      } else if (event.key === "Escape" && saran_buku_terbuka) {
                        event.preventDefault();
                        event.stopPropagation();
                        set_saran_buku_terbuka(false);
                        set_indeks_saran_buku_aktif(-1);
                      }
                    }}
                    aria-describedby="judul-mandiri-hint"
                    className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </PopoverAnchor>
                <PopoverContent
                  portalContainer={dialogBacaanContainer}
                  id={pilihan_saran_buku.length > 0 ? id_daftar_saran_buku : undefined}
                  role={pilihan_saran_buku.length > 0 ? "listbox" : "presentation"}
                  aria-label={pilihan_saran_buku.length > 0 ? "Saran buku katalog" : undefined}
                  align="start"
                  side="bottom"
                  sideOffset={4}
                  collisionPadding={8}
                  onOpenAutoFocus={(event) => event.preventDefault()}
                  className="z-[90] max-h-60 w-[var(--radix-popover-trigger-width)] overflow-y-auto p-1"
                >
                  {buku_sedang_dicari ? (
                    <p role="status" className="px-3 py-2 text-sm text-muted-foreground">Mencari buku...</p>
                  ) : galat_cari_buku ? (
                    <p role="alert" className="px-3 py-2 text-sm text-destructive">{galat_cari_buku}</p>
                  ) : pilihan_saran_buku.length > 0 ? (
                    pilihan_saran_buku.map((buku, indeks) => (
                      <div
                        key={buku.id}
                        id={`${id_daftar_saran_buku}-opsi-${indeks}`}
                        role="option"
                        aria-selected={indeks === indeks_saran_buku_aktif}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => pilihBuku(buku)}
                        className={`min-h-11 cursor-pointer rounded-md px-3 py-2 text-sm ${
                          indeks === indeks_saran_buku_aktif
                            ? "bg-primary-soft text-heading"
                            : "text-foreground hover:bg-muted"
                        }`}
                      >
                        <span className="block font-medium">{buku.judul}</span>
                        <span className="block text-xs text-muted-foreground">{buku.penulis}</span>
                      </div>
                    ))
                  ) : (
                    <p role="status" className="px-3 py-2 text-sm text-muted-foreground">
                      Tidak ada judul katalog yang cocok. Judul bebas tetap bisa dicatat.
                    </p>
                  )}
                </PopoverContent>
              </Popover>
              <p id="judul-mandiri-hint" className="text-xs text-muted-foreground">
                Ketik judul atau pilih saran katalog. Judul di luar katalog tetap dapat dicatat.
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="penulis-mandiri-literasi" className="text-sm font-medium text-heading">Penulis</label>
              <input
                id="penulis-mandiri-literasi"
                name="penulis_buku"
                maxLength={160}
                value={penulisBuku}
                onChange={(event) => setPenulisBuku(event.target.value)}
                className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="halaman-dari-mandiri" className="text-sm font-medium text-heading">Halaman dari</label>
                <input id="halaman-dari-mandiri" name="halaman_dari" type="number" min={1} step={1} required value={halamanDari} onChange={(event) => setHalamanDari(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="halaman-sampai-mandiri" className="text-sm font-medium text-heading">Halaman sampai</label>
                <input id="halaman-sampai-mandiri" name="halaman_sampai" type="number" min={1} step={1} required value={halamanSampai} onChange={(event) => setHalamanSampai(event.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </div>
            </div>
            {galatForm && <p role="alert" className="text-sm text-destructive">{galatForm}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSesiDipilih(null)}>Batal</Button>
              <Button type="submit" loading={sedangMenyimpan} loadingText="Menyimpan...">Simpan bacaan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
