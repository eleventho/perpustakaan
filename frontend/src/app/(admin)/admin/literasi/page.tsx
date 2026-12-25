"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CalendarDays, Plus, Search, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaginationControls } from "@/components/admin/pagination-controls";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

interface SesiLiterasiRow {
  id: string;
  slug: string;
  judul: string;
  status: "aktif" | "selesai";
  created_at: string;
  selesai_pada: string | null;
  dibuat_oleh: string;
  total_warga: number;
  hadir: number;
}

function pesanDariRespons(body: unknown, fallback: string) {
  if (typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string") {
    return body.detail;
  }
  return fallback;
}

function formatTanggal(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

export default function LiterasiAdminPage() {
  const router = useRouter();
  const [sesi, setSesi] = React.useState<SesiLiterasiRow[]>([]);
  const [terpilih, setTerpilih] = React.useState<string[]>([]);
  const [cari, setCari] = React.useState("");
  const [tanggalDari, setTanggalDari] = React.useState("");
  const [tanggalSampai, setTanggalSampai] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalSesi, setTotalSesi] = React.useState(0);
  const [sedangMemuat, setSedangMemuat] = React.useState(true);
  const [galat, setGalat] = React.useState("");
  const [versiMuat, setVersiMuat] = React.useState(0);
  const [dialogBuatTerbuka, setDialogBuatTerbuka] = React.useState(false);
  const [dialogHapusTerbuka, setDialogHapusTerbuka] = React.useState(false);
  const [judul, setJudul] = React.useState("");
  const [pin, setPin] = React.useState("");
  const [galatForm, setGalatForm] = React.useState("");
  const [sedangMenyimpan, setSedangMenyimpan] = React.useState(false);
  const [sedangMenghapus, setSedangMenghapus] = React.useState(false);

  const muatSesi = React.useCallback(async (signal?: AbortSignal) => {
    setSedangMemuat(true);
    setGalat("");
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", "25");
    if (cari.trim()) params.set("q", cari.trim());
    if (tanggalDari) params.set("dari", tanggalDari);
    if (tanggalSampai) params.set("sampai", tanggalSampai);
    try {
      const response = await fetch(`/api/v1/admin/literasi?${params.toString()}`, {
        cache: "no-store",
        signal,
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(pesanDariRespons(body, "Gagal memuat sesi Pekan Literasi."));
      setSesi(Array.isArray(body?.data) ? body.data : []);
      setTotalPages(Math.max(Number(body?.pagination?.total_pages) || 1, 1));
      setTotalSesi(Number(body?.pagination?.total) || 0);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setGalat(error instanceof Error ? error.message : "Gagal memuat sesi Pekan Literasi.");
    } finally {
      if (!signal?.aborted) setSedangMemuat(false);
    }
  }, [cari, page, tanggalDari, tanggalSampai]);

  React.useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void muatSesi(controller.signal);
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [muatSesi, versiMuat]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setTerpilih([]), 0);
    return () => window.clearTimeout(timer);
  }, [cari, page, tanggalDari, tanggalSampai]);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["literasi"],
    onSync: () => setVersiMuat((nilai) => nilai + 1),
  });

  const sesiDapatDiarsipkan = sesi.filter((baris) => baris.status === "selesai");
  const semuaTerpilih = sesiDapatDiarsipkan.length > 0 && sesiDapatDiarsipkan.every((baris) => terpilih.includes(baris.id));

  const toggleSemua = () => {
    setTerpilih((pilihan) =>
      semuaTerpilih
        ? pilihan.filter((id) => !sesiDapatDiarsipkan.some((baris) => baris.id === id))
        : Array.from(new Set([...pilihan, ...sesiDapatDiarsipkan.map((baris) => baris.id)]))
    );
  };

  const toggleSesi = (id: string) => {
    setTerpilih((pilihan) => pilihan.includes(id)
      ? pilihan.filter((pilihanId) => pilihanId !== id)
      : [...pilihan, id]
    );
  };

  const buatSesi = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalatForm("");
    setSedangMenyimpan(true);
    try {
      const response = await fetch("/api/v1/admin/literasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ judul, pin }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(pesanDariRespons(body, "Sesi gagal dibuat."));
      setDialogBuatTerbuka(false);
      setJudul("");
      setPin("");
      router.push(`/admin/literasi/${body.data.slug}?baru=1`);
    } catch (error) {
      setGalatForm(error instanceof Error ? error.message : "Sesi gagal dibuat.");
    } finally {
      setSedangMenyimpan(false);
    }
  };

  const hapusSesi = async () => {
    setGalat("");
    setSedangMenghapus(true);
    try {
      const response = await fetch("/api/v1/admin/literasi", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: terpilih }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(pesanDariRespons(body, "Sesi gagal diarsipkan."));
      setTerpilih([]);
      setDialogHapusTerbuka(false);
      setVersiMuat((nilai) => nilai + 1);
    } catch (error) {
      setGalat(error instanceof Error ? error.message : "Sesi gagal diarsipkan.");
    } finally {
      setSedangMenghapus(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-heading sm:text-3xl">
            <BookOpen className="h-7 w-7 text-primary" aria-hidden="true" />
            Pekan Literasi
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Buat sesi, pantau kehadiran, dan buka arsip bacaan warga.
          </p>
        </div>
        <Button type="button" onClick={() => setDialogBuatTerbuka(true)}>
          <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
          Buat Sesi
        </Button>
      </header>

      <section aria-label="Pencarian sesi" className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[minmax(14rem,1fr)_repeat(2,minmax(9rem,12rem))_auto] md:items-end">
          <div className="space-y-1.5">
            <label htmlFor="cari-sesi-literasi" className="text-sm font-medium text-heading">Cari sesi</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="cari-sesi-literasi"
                type="search"
                value={cari}
                onChange={(event) => { setCari(event.target.value); setPage(1); }}
                placeholder="Judul sesi"
                className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tanggal-dari-literasi" className="text-sm font-medium text-heading">Dari tanggal</label>
            <input
              id="tanggal-dari-literasi"
              type="date"
              value={tanggalDari}
              onChange={(event) => { setTanggalDari(event.target.value); setPage(1); }}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="tanggal-sampai-literasi" className="text-sm font-medium text-heading">Sampai tanggal</label>
            <input
              id="tanggal-sampai-literasi"
              type="date"
              min={tanggalDari || undefined}
              value={tanggalSampai}
              onChange={(event) => { setTanggalSampai(event.target.value); setPage(1); }}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>
          {terpilih.length > 0 && (
            <Button type="button" variant="outline" onClick={() => setDialogHapusTerbuka(true)}>
              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
              Arsipkan ({terpilih.length})
            </Button>
          )}
        </div>

        {galat && (
          <div role="alert" className="mt-4 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {galat}
          </div>
        )}

        <section aria-labelledby="daftar-sesi-literasi-mobile" className="mt-5 xl:hidden">
          <h2 id="daftar-sesi-literasi-mobile" className="sr-only">Daftar sesi Pekan Literasi</h2>
          {sedangMemuat ? (
            <p role="status" className="rounded-lg border border-border px-4 py-8 text-center text-sm text-muted-foreground">
              Memuat sesi Pekan Literasi...
            </p>
          ) : galat ? (
            <p className="rounded-lg border border-border px-4 py-8 text-center text-sm text-muted-foreground">
              Daftar sesi tidak tersedia. Periksa pesan di atas, lalu coba muat ulang.
            </p>
          ) : sesi.length === 0 ? (
            <div className="rounded-lg border border-border px-4 py-10 text-center">
              <CalendarDays className="mx-auto mb-3 h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <p className="font-semibold text-heading">
                {cari || tanggalDari || tanggalSampai ? "Tidak ada sesi yang cocok" : "Belum ada sesi Pekan Literasi"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {cari || tanggalDari || tanggalSampai
                  ? "Ubah kata pencarian atau rentang tanggal."
                  : "Buat sesi untuk mulai mencatat bacaan warga."}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {sesi.map((baris) => (
                <li key={baris.id} className="rounded-lg border border-border bg-card p-3.5">
                  <div className="flex min-w-0 items-start gap-3">
                    <label className={`flex h-11 w-11 shrink-0 items-center justify-center ${
                      baris.status === "aktif" ? "cursor-not-allowed" : "cursor-pointer"
                    }`}>
                      <input
                        type="checkbox"
                        aria-label={`Pilih sesi ${baris.judul}`}
                        checked={terpilih.includes(baris.id)}
                        disabled={baris.status === "aktif"}
                        onChange={() => toggleSesi(baris.id)}
                        className="h-5 w-5 cursor-pointer accent-primary disabled:cursor-not-allowed"
                      />
                    </label>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                        <h3 className="min-w-0 flex-1 break-words font-semibold text-heading">
                          {baris.judul}
                        </h3>
                        <span className={`inline-flex min-h-7 shrink-0 items-center rounded-md border px-2.5 text-xs font-semibold ${
                          baris.status === "aktif"
                            ? "border-success-fg/30 bg-success-bg text-success-fg"
                            : "border-border bg-muted text-muted-foreground"
                        }`}>
                          {baris.status === "aktif" ? "Aktif" : "Selesai"}
                        </span>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                        <div className="min-w-0">
                          <dt className="text-muted-foreground">Waktu dibuat</dt>
                          <dd className="mt-1 break-words font-medium text-heading">{formatTanggal(baris.created_at)}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-muted-foreground">Kehadiran</dt>
                          <dd className="mt-1 font-medium text-heading">{baris.hadir} / {baris.total_warga} hadir</dd>
                        </div>
                        <div className="col-span-2 min-w-0">
                          <dt className="text-muted-foreground">Dibuat oleh</dt>
                          <dd className="mt-1 break-words font-medium text-heading">{baris.dibuat_oleh}</dd>
                        </div>
                      </dl>
                      <div className="mt-3 flex justify-end">
                        <Button asChild type="button" variant="outline" size="sm">
                          <Link href={`/admin/literasi/${baris.slug}`}>
                            {baris.status === "aktif" ? "Buka sesi" : "Lihat detail"}
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div
          role="region"
          aria-label="Daftar sesi Pekan Literasi"
          tabIndex={0}
          className="mt-5 hidden max-w-full overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary xl:block"
        >
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <caption className="sr-only">Sesi Pekan Literasi yang dapat dibuka dan diarsipkan</caption>
            <thead className="bg-muted/70 text-xs font-semibold text-muted-foreground">
              <tr>
                <th scope="col" className="w-12 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua sesi selesai yang terlihat"
                    checked={semuaTerpilih}
                    disabled={sesiDapatDiarsipkan.length === 0}
                    onChange={toggleSemua}
                    className="h-4 w-4 cursor-pointer accent-primary"
                  />
                </th>
                <th scope="col" className="px-4 py-3">Sesi</th>
                <th scope="col" className="px-4 py-3">Waktu dibuat</th>
                <th scope="col" className="px-4 py-3">Kehadiran</th>
                <th scope="col" className="px-4 py-3">Dibuat oleh</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Buka sesi</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sedangMemuat ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground" aria-live="polite">
                    Memuat sesi Pekan Literasi...
                  </td>
                </tr>
              ) : galat ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    Periksa koneksi, lalu coba muat ulang daftar sesi.
                  </td>
                </tr>
              ) : sesi.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <CalendarDays className="mx-auto mb-3 h-6 w-6 text-muted-foreground" aria-hidden="true" />
                    <p className="font-semibold text-heading">
                      {cari || tanggalDari || tanggalSampai ? "Tidak ada sesi yang cocok" : "Belum ada sesi Pekan Literasi"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {cari || tanggalDari || tanggalSampai
                        ? "Ubah kata pencarian atau rentang tanggal."
                        : "Buat sesi untuk mulai mencatat bacaan warga."}
                    </p>
                  </td>
                </tr>
              ) : (
                sesi.map((baris) => (
                  <tr key={baris.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Pilih sesi ${baris.judul}`}
                        checked={terpilih.includes(baris.id)}
                        disabled={baris.status === "aktif"}
                        onChange={() => toggleSesi(baris.id)}
                        className="h-4 w-4 cursor-pointer accent-primary disabled:cursor-not-allowed"
                      />
                    </td>
                    <th scope="row" className="px-4 py-3 font-semibold text-heading">
                      <span className="block max-w-[24rem] truncate">{baris.judul}</span>
                    </th>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatTanggal(baris.created_at)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-heading">
                        <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        {baris.hadir} / {baris.total_warga} hadir
                      </span>
                    </td>
                    <td className="max-w-[13rem] truncate px-4 py-3 text-muted-foreground">{baris.dibuat_oleh}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex min-h-7 items-center rounded-md border px-2.5 text-xs font-semibold ${
                        baris.status === "aktif"
                          ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                          : "border-border bg-muted text-muted-foreground"
                      }`}>
                        {baris.status === "aktif" ? "Aktif" : "Selesai"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button asChild type="button" variant="outline" size="sm">
                        <Link href={`/admin/literasi/${baris.slug}`}>
                          {baris.status === "aktif" ? "Buka sesi" : "Lihat detail"}
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationControls
          page={page}
          totalPages={totalPages}
          total={totalSesi}
          limit={25}
          itemCount={sesi.length}
          label="Halaman daftar sesi Pekan Literasi"
          onPageChange={setPage}
        />
      </section>

      <Dialog open={dialogBuatTerbuka} onOpenChange={setDialogBuatTerbuka}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle id="buat-sesi-literasi-title">Buat sesi Pekan Literasi</DialogTitle>
            <DialogDescription>
              Sesi dimulai setelah dibuat. Peserta yang aktif akan ditambahkan ke daftar kehadiran dan menerima notifikasi.
            </DialogDescription>
          </DialogHeader>
          <form aria-labelledby="buat-sesi-literasi-title" onSubmit={buatSesi} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="judul-sesi-literasi" className="text-sm font-medium text-heading">
                Judul sesi <span aria-hidden="true">*</span>
              </label>
              <input
                id="judul-sesi-literasi"
                name="judul"
                required
                minLength={3}
                maxLength={120}
                autoComplete="off"
                value={judul}
                onChange={(event) => setJudul(event.target.value)}
                className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pin-sesi-literasi" className="text-sm font-medium text-heading">
                Kode keamanan (PIN) <span aria-hidden="true">*</span>
              </label>
              <input
                id="pin-sesi-literasi"
                name="pin"
                required
                type="password"
                inputMode="numeric"
                pattern="[0-9]{4,12}"
                minLength={4}
                maxLength={12}
                autoComplete="new-password"
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 12))}
                aria-describedby="pin-sesi-literasi-hint"
                className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <p id="pin-sesi-literasi-hint" className="text-xs text-muted-foreground">
                Gunakan 4 sampai 12 angka. PIN diperlukan saat membuka kembali sesi aktif.
              </p>
            </div>
            {galatForm && <p role="alert" className="text-sm text-destructive">{galatForm}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogBuatTerbuka(false)}>
                Batal
              </Button>
              <Button type="submit" loading={sedangMenyimpan} loadingText="Membuat sesi...">
                Buat sesi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogHapusTerbuka} onOpenChange={setDialogHapusTerbuka}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Arsipkan sesi terpilih?</DialogTitle>
            <DialogDescription>
              Sesi dan jejak audit tetap tersimpan, tetapi tidak lagi ditampilkan di daftar utama.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogHapusTerbuka(false)}>
              Batal
            </Button>
            <Button type="button" variant="destructive" loading={sedangMenghapus} loadingText="Mengarsipkan..." onClick={hapusSesi}>
              Arsipkan sesi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
