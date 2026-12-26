"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Pencil,
  Plus,
  Search,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import {
  bulanBerikutnya,
  bulanDariTanggal,
  jamDanTanggalWib,
  jarakAwalMingguBulan,
  labelBulan,
  labelTanggal,
  tanggalDalamBulan,
} from "@/lib/kalender-operasional";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

type StatusOperasional =
  | "belum_dicatat"
  | "mendatang"
  | "belum_ada_kunjungan"
  | "dibuka"
  | "ditutup";

interface HariKalender {
  tanggal: string;
  jumlah_hadir: number;
  jumlah_kunjungan: number;
  jumlah_agenda: number;
  status_operasional: StatusOperasional;
}

interface AgendaOperasional {
  id: string;
  tanggal: string;
  judul: string;
  catatan: string;
  dibuat_oleh_nama: string;
  diubah_oleh_nama: string;
  created_at: string;
  updated_at: string;
}

interface WargaOperasional {
  id: string;
  nomor_induk: string;
  nama_lengkap: string;
  keterangan_warga: string;
  hadir: boolean;
  sesi: { pagi: boolean; siang: boolean };
}

interface KunjunganOperasional {
  id: string;
  pengguna_id: string;
  nama_lengkap: string;
  nomor_induk: string;
  keterangan_warga: string;
  metode: "kartu" | "manual";
  sesi_kunjungan: "pagi" | "siang";
  waktu_kunjungan: string;
  admin_nama: string;
  dibatalkan_pada: string | null;
  dibatalkan_oleh_nama: string | null;
}

interface DetailOperasional {
  tanggal: string;
  status_operasional: StatusOperasional;
  penanda_tanpa_kunjungan: boolean;
  summary: {
    jumlah_warga: number;
    jumlah_hadir: number;
    jumlah_tidak_hadir: number;
    jumlah_kunjungan: number;
  };
  warga: WargaOperasional[];
  kunjungan: KunjunganOperasional[];
  agenda: AgendaOperasional[];
}

const namaHari = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function labelStatus(status: StatusOperasional): string {
  switch (status) {
    case "dibuka":
      return "Ada kunjungan";
    case "ditutup":
      return "Tidak ada kunjungan tercatat";
    case "belum_ada_kunjungan":
      return "Belum ada kunjungan hari ini";
    case "mendatang":
      return "Tanggal mendatang";
    default:
      return "Belum ada data";
  }
}

function gayaStatus(status: StatusOperasional): string {
  if (status === "dibuka") return "bg-primary-soft text-primary";
  if (status === "ditutup") return "bg-muted text-muted-foreground";
  if (status === "belum_ada_kunjungan") return "bg-background text-foreground";
  return "bg-card text-muted-foreground";
}

function pesanStatus(status: StatusOperasional): string {
  if (status === "belum_ada_kunjungan") {
    return "Daftar kehadiran hari ini masih berjalan.";
  }
  if (status === "belum_dicatat") {
    return "Belum ada data final untuk tanggal ini.";
  }
  if (status === "mendatang") {
    return "Tanggal mendatang belum memiliki data kehadiran.";
  }
  return "";
}

export default function KalenderOperasionalClient({
  tanggalAwal,
}: {
  tanggalAwal: string;
}) {
  const { toast } = useToast();
  const [tanggal, setTanggal] = React.useState(tanggalAwal);
  const [bulan, setBulan] = React.useState(() =>
    bulanDariTanggal(tanggalAwal)
  );
  const [hari, setHari] = React.useState<HariKalender[]>([]);
  const [detail, setDetail] = React.useState<DetailOperasional | null>(null);
  const [penyegaran, setPenyegaran] = React.useState(0);
  const [statusPemuatan, setStatusPemuatan] = React.useState<{
    kunci: string;
    status: "berhasil" | "gagal";
  } | null>(null);
  const kunciPemuatan = `${bulan}:${tanggal}:${penyegaran}`;
  const memuat =
    !tanggal ||
    !bulan ||
    statusPemuatan?.kunci !== kunciPemuatan;
  const gagal =
    statusPemuatan?.kunci === kunciPemuatan &&
    statusPemuatan.status === "gagal";
  const [pencarianWarga, setPencarianWarga] = React.useState("");
  const [dialogAgendaTerbuka, setDialogAgendaTerbuka] = React.useState(false);
  const [agendaSunting, setAgendaSunting] =
    React.useState<AgendaOperasional | null>(null);
  const [judulAgenda, setJudulAgenda] = React.useState("");
  const [catatanAgenda, setCatatanAgenda] = React.useState("");
  const [tanggalAgenda, setTanggalAgenda] = React.useState("");
  const [agendaSibuk, setAgendaSibuk] = React.useState(false);
  const [agendaUntukDihapus, setAgendaUntukDihapus] =
    React.useState<AgendaOperasional | null>(null);
  const [agendaDihapusSibuk, setAgendaDihapusSibuk] = React.useState(false);
  const [kunjunganUntukDibatalkan, setKunjunganUntukDibatalkan] =
    React.useState<KunjunganOperasional | null>(null);
  const [pembatalanSibuk, setPembatalanSibuk] = React.useState(false);

  React.useEffect(() => {
    if (!tanggal || !bulan) return;
    const pengendali = new AbortController();

    Promise.all([
      fetch(
        `/api/v1/admin/kalender-operasional?bulan=${encodeURIComponent(bulan)}`,
        { cache: "no-store", signal: pengendali.signal }
      ),
      fetch(
        `/api/v1/admin/kalender-operasional?tanggal=${encodeURIComponent(tanggal)}`,
        { cache: "no-store", signal: pengendali.signal }
      ),
    ])
      .then(async ([resBulan, resHari]) => {
        if (!resBulan.ok || !resHari.ok) {
          throw new Error("Gagal memuat data kalender operasional.");
        }
        const [jsonBulan, jsonHari] = await Promise.all([
          resBulan.json(),
          resHari.json(),
        ]);
        if (pengendali.signal.aborted) return;
        setHari(Array.isArray(jsonBulan.hari) ? jsonBulan.hari : []);
        setDetail(jsonHari);
        setStatusPemuatan({ kunci: kunciPemuatan, status: "berhasil" });
      })
      .catch((error: unknown) => {
        if (pengendali.signal.aborted) return;
        console.error("Pemuatan kalender operasional gagal:", error);
        setStatusPemuatan({ kunci: kunciPemuatan, status: "gagal" });
      })

    return () => pengendali.abort();
  }, [tanggal, bulan, penyegaran, kunciPemuatan]);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["kalender_operasional", "buku_tamu"],
    onSync: () => setPenyegaran((nomor) => nomor + 1),
  });

  const tanggalKalender = React.useMemo(() => {
    if (!bulan) return [];
    const ringkasan = new Map(hari.map((item) => [item.tanggal, item]));
    const kosong: HariKalender = {
      tanggal: "",
      jumlah_hadir: 0,
      jumlah_kunjungan: 0,
      jumlah_agenda: 0,
      status_operasional: "belum_dicatat",
    };
    return [
      ...Array.from({ length: jarakAwalMingguBulan(bulan) }, (_, index) => ({
        ...kosong,
        tanggal: `kosong-${index}`,
      })),
      ...tanggalDalamBulan(bulan).map(
        (tanggalItem) =>
          ringkasan.get(tanggalItem) ?? { ...kosong, tanggal: tanggalItem }
      ),
    ];
  }, [bulan, hari]);

  const wargaTersaring = React.useMemo(() => {
    const warga = detail?.warga ?? [];
    const query = pencarianWarga.trim().toLocaleLowerCase("id");
    if (!query) return warga;
    return warga.filter(
      (item) =>
        item.nama_lengkap.toLocaleLowerCase("id").includes(query) ||
        item.nomor_induk.toLocaleLowerCase("id").includes(query) ||
        item.keterangan_warga.toLocaleLowerCase("id").includes(query)
    );
  }, [detail?.warga, pencarianWarga]);

  const pindahBulan = (selisih: number) => {
    if (!bulan || !tanggal) return;
    const bulanTujuan = bulanBerikutnya(bulan, selisih);
    const hariTujuan = tanggalDalamBulan(bulanTujuan);
    const nomorHari = Number(tanggal.slice(-2));
    setBulan(bulanTujuan);
    setTanggal(hariTujuan[Math.min(nomorHari, hariTujuan.length) - 1]);
  };

  const bukaFormAgenda = (agenda?: AgendaOperasional) => {
    setAgendaSunting(agenda ?? null);
    setJudulAgenda(agenda?.judul ?? "");
    setCatatanAgenda(agenda?.catatan ?? "");
    setTanggalAgenda(agenda?.tanggal ?? tanggal);
    setDialogAgendaTerbuka(true);
  };

  const simpanAgenda = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (agendaSibuk) return;
    setAgendaSibuk(true);
    try {
      const res = await fetch(
        agendaSunting
          ? `/api/v1/admin/kalender-operasional/agenda/${agendaSunting.id}`
          : "/api/v1/admin/kalender-operasional/agenda",
        {
          method: agendaSunting ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tanggal: tanggalAgenda,
            judul: judulAgenda,
            catatan: catatanAgenda,
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.detail || "Gagal menyimpan agenda.");
      }
      toast({
        message: agendaSunting ? "Agenda berhasil diperbarui." : "Agenda berhasil dibuat.",
        variant: "success",
      });
      setDialogAgendaTerbuka(false);
      setBulan(bulanDariTanggal(tanggalAgenda));
      setTanggal(tanggalAgenda);
      setPenyegaran((nomor) => nomor + 1);
    } catch (error) {
      console.error("Penyimpanan agenda operasional gagal:", error);
      toast({
        message: error instanceof Error ? error.message : "Gagal menyimpan agenda.",
        variant: "error",
      });
    } finally {
      setAgendaSibuk(false);
    }
  };

  const hapusAgenda = async () => {
    if (!agendaUntukDihapus || agendaDihapusSibuk) return;
    setAgendaDihapusSibuk(true);
    try {
      const res = await fetch(
        `/api/v1/admin/kalender-operasional/agenda/${agendaUntukDihapus.id}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.detail || "Gagal membatalkan agenda.");
      }
      toast({ message: "Agenda berhasil dibatalkan.", variant: "success" });
      setAgendaUntukDihapus(null);
      setPenyegaran((nomor) => nomor + 1);
    } catch (error) {
      console.error("Pembatalan agenda operasional gagal:", error);
      toast({
        message: error instanceof Error ? error.message : "Gagal membatalkan agenda.",
        variant: "error",
      });
    } finally {
      setAgendaDihapusSibuk(false);
    }
  };

  const batalkanKunjungan = async () => {
    if (!kunjunganUntukDibatalkan || pembatalanSibuk) return;
    setPembatalanSibuk(true);
    try {
      const res = await fetch(
        `/api/v1/admin/kalender-operasional/kunjungan/${kunjunganUntukDibatalkan.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "batalkan" }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.detail || "Gagal membatalkan kunjungan.");
      }
      toast({ message: "Catatan kunjungan berhasil dibatalkan.", variant: "success" });
      setKunjunganUntukDibatalkan(null);
      setPenyegaran((nomor) => nomor + 1);
    } catch (error) {
      console.error("Pembatalan kunjungan operasional gagal:", error);
      toast({
        message: error instanceof Error ? error.message : "Gagal membatalkan kunjungan.",
        variant: "error",
      });
    } finally {
      setPembatalanSibuk(false);
    }
  };

  if (!tanggal || !bulan) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <p role="status" className="text-sm text-muted-foreground">
          Menyiapkan kalender operasional...
        </p>
      </main>
    );
  }

  const statusHari = detail?.status_operasional ?? "belum_dicatat";
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-heading sm:text-3xl">
            <CalendarDays className="h-7 w-7 text-primary" aria-hidden="true" />
            Kalender Operasional
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Agenda bersama dan kehadiran warga per tanggal.
          </p>
        </div>
        <Button asChild variant="outline" className="min-h-11 self-start sm:self-auto">
          <Link href="/admin/buku-tamu">Buka Buku Tamu</Link>
        </Button>
      </header>

      {gagal && (
        <section
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-danger-fg">
            Data kalender gagal dimuat. Periksa koneksi lalu coba lagi.
          </p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setPenyegaran((nomor) => nomor + 1)}
          >
            Muat ulang
          </Button>
        </section>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.2fr)]">
        <section
          aria-label="Pilih tanggal kalender"
          className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold capitalize text-heading">
                {labelBulan(bulan)}
              </h2>
              <p className="text-xs text-muted-foreground">
                Pilih tanggal untuk melihat detail.
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11"
                aria-label="Bulan sebelumnya"
                onClick={() => pindahBulan(-1)}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11"
                aria-label="Bulan berikutnya"
                onClick={() => pindahBulan(1)}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground">
            {namaHari.map((nama) => (
              <span key={nama} className="py-2">
                {nama}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {tanggalKalender.map((item) =>
              item.tanggal.startsWith("kosong-") ? (
                <span key={item.tanggal} aria-hidden="true" />
              ) : (
                <button
                  key={item.tanggal}
                  type="button"
                  onClick={() => setTanggal(item.tanggal)}
                  aria-label={`${labelTanggal(item.tanggal)}: ${labelStatus(item.status_operasional)}`}
                  aria-pressed={tanggal === item.tanggal}
                  title={`${labelStatus(item.status_operasional)}${item.jumlah_agenda ? `, ${item.jumlah_agenda} agenda` : ""}`}
                  className={`relative flex h-11 min-w-0 items-center justify-center rounded-lg text-sm font-semibold transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${gayaStatus(item.status_operasional)} ${tanggal === item.tanggal ? "ring-2 ring-primary ring-offset-1" : ""}`}
                >
                  {Number(item.tanggal.slice(-2))}
                  {item.jumlah_agenda > 0 && (
                    <span
                      className="absolute bottom-1 h-1 w-1 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                  )}
                </button>
              )
            )}
          </div>

          <ul className="mt-4 grid gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-primary-soft ring-1 ring-primary/30" />
              Ada kunjungan
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-muted ring-1 ring-border" />
              Tidak ada kunjungan tercatat
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm border border-border bg-card" />
              Belum ada data final atau tanggal mendatang
            </li>
          </ul>
        </section>

        <section className="min-w-0 rounded-xl border border-border bg-card shadow-xs">
          <header className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
            <div>
              <h2 className="text-lg font-bold capitalize text-heading">
                {labelTanggal(tanggal)}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className={`min-h-7 ${gayaStatus(statusHari)}`}
                >
                  {labelStatus(statusHari)}
                </Badge>
                {detail?.penanda_tanpa_kunjungan && (
                  <span className="text-xs text-muted-foreground">
                    Penanda tanggal final
                  </span>
                )}
              </div>
            </div>
            <Button
              type="button"
              onClick={() => bukaFormAgenda()}
              className="min-h-11 shrink-0"
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Tambah agenda
            </Button>
          </header>

          {memuat ? (
            <p role="status" className="p-8 text-center text-sm text-muted-foreground">
              Memuat detail kalender...
            </p>
          ) : detail ? (
            <div className="p-4 sm:p-5">
              <Tabs defaultValue="agenda">
                <TabsList className="grid h-11 w-full max-w-sm grid-cols-2">
                  <TabsTrigger value="agenda">Agenda</TabsTrigger>
                  <TabsTrigger value="kunjungan">Kunjungan</TabsTrigger>
                </TabsList>

                <TabsContent value="agenda" className="mt-4">
                  {detail.agenda.length ? (
                    <ul className="space-y-3">
                      {detail.agenda.map((agenda) => (
                        <li
                          key={agenda.id}
                          className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-start sm:justify-between sm:p-4"
                        >
                          <div className="min-w-0">
                            <h3 className="break-words text-sm font-semibold text-heading">
                              {agenda.judul}
                            </h3>
                            {agenda.catatan && (
                              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                                {agenda.catatan}
                              </p>
                            )}
                            <p className="mt-2 text-xs text-muted-foreground">
                              Dibuat oleh {agenda.dibuat_oleh_nama}. Diubah{" "}
                              {jamDanTanggalWib(new Date(agenda.updated_at))} oleh{" "}
                              {agenda.diubah_oleh_nama}.
                            </p>
                          </div>
                          <div className="flex shrink-0 gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-11 w-11"
                              aria-label={`Ubah agenda ${agenda.judul}`}
                              onClick={() => bukaFormAgenda(agenda)}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-11 w-11"
                              aria-label={`Batalkan agenda ${agenda.judul}`}
                              onClick={() => setAgendaUntukDihapus(agenda)}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center">
                      <CalendarDays
                        className="mx-auto h-6 w-6 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <p className="mt-2 text-sm font-medium text-heading">
                        Belum ada agenda pada tanggal ini.
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Tambahkan catatan bersama agar Admin lain mengetahui kegiatannya.
                      </p>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="kunjungan" className="mt-4 space-y-5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">Warga</p>
                      <p className="mt-1 text-xl font-bold text-heading">
                        {detail.summary.jumlah_warga}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">Hadir</p>
                      <p className="mt-1 text-xl font-bold text-primary">
                        {detail.summary.jumlah_hadir}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">Tidak hadir</p>
                      <p className="mt-1 text-xl font-bold text-heading">
                        {detail.summary.jumlah_tidak_hadir}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">Kunjungan sah</p>
                      <p className="mt-1 text-xl font-bold text-heading">
                        {detail.summary.jumlah_kunjungan}
                      </p>
                    </div>
                  </div>

                  {pesanStatus(statusHari) && (
                    <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                      {pesanStatus(statusHari)}
                    </p>
                  )}

                  {statusHari === "mendatang" ? (
                    <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                      Belum ada daftar kehadiran untuk tanggal mendatang.
                    </p>
                  ) : detail.warga.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                      Belum ada roster warga untuk tanggal ini.
                    </p>
                  ) : (
                    <section aria-labelledby="judul-roster" className="space-y-3">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <h3
                          id="judul-roster"
                          className="flex items-center gap-2 text-sm font-bold text-heading"
                        >
                          <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                          Daftar warga
                        </h3>
                        <div className="relative w-full sm:max-w-xs">
                          <label htmlFor="cari-warga-kalender" className="sr-only">
                            Cari warga
                          </label>
                          <Search
                            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <input
                            id="cari-warga-kalender"
                            type="search"
                            value={pencarianWarga}
                            onChange={(event) =>
                              setPencarianWarga(event.target.value)
                            }
                            placeholder="Cari nama, NIS, kelas"
                            className="min-h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          />
                        </div>
                      </div>
                      <ul className="divide-y divide-border rounded-lg border border-border">
                        {wargaTersaring.length ? (
                          wargaTersaring.map((warga) => {
                            const labelHadir = warga.hadir
                              ? "Hadir"
                              : statusHari === "ditutup"
                                ? "Tidak hadir"
                                : "Belum tercatat";
                            return (
                              <li
                                key={warga.id}
                                className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0">
                                  <p className="break-words text-sm font-semibold text-heading">
                                    {warga.nama_lengkap}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {warga.nomor_induk} · {warga.keterangan_warga}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge
                                    variant={warga.hadir ? "default" : "outline"}
                                  >
                                    {labelHadir}
                                  </Badge>
                                  <span className="text-xs text-muted-foreground">
                                    Pagi {warga.sesi.pagi ? "hadir" : "belum tap"}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    Siang {warga.sesi.siang ? "hadir" : "belum tap"}
                                  </span>
                                </div>
                              </li>
                            );
                          })
                        ) : (
                          <li className="p-5 text-center text-sm text-muted-foreground">
                            Tidak ada warga yang cocok dengan pencarian.
                          </li>
                        )}
                      </ul>
                    </section>
                  )}

                  <section aria-labelledby="judul-riwayat-kunjungan" className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Clock3 className="h-4 w-4 text-primary" aria-hidden="true" />
                      <h3
                        id="judul-riwayat-kunjungan"
                        className="text-sm font-bold text-heading"
                      >
                        Riwayat kunjungan
                      </h3>
                    </div>
                    {detail.kunjungan.length ? (
                      <ul className="space-y-2">
                        {detail.kunjungan.map((kunjungan) => (
                          <li
                            key={kunjungan.id}
                            className={`flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between ${kunjungan.dibatalkan_pada ? "bg-muted/40" : "bg-card"}`}
                          >
                            <div className="min-w-0">
                              <p
                                className={`break-words text-sm font-semibold text-heading ${kunjungan.dibatalkan_pada ? "line-through" : ""}`}
                              >
                                {kunjungan.nama_lengkap}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {kunjungan.nomor_induk} · Sesi{" "}
                                {kunjungan.sesi_kunjungan} ·{" "}
                                {jamDanTanggalWib(new Date(kunjungan.waktu_kunjungan))}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {kunjungan.metode} · dicatat {kunjungan.admin_nama}
                                {kunjungan.dibatalkan_pada &&
                                  ` · dibatalkan ${kunjungan.dibatalkan_oleh_nama ?? "Admin"}`}
                              </p>
                            </div>
                            {kunjungan.dibatalkan_pada ? (
                              <Badge variant="outline">Dibatalkan</Badge>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                className="min-h-11 shrink-0"
                                onClick={() =>
                                  setKunjunganUntukDibatalkan(kunjungan)
                                }
                              >
                                Batalkan catatan
                              </Button>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                        Belum ada kunjungan yang tercatat pada tanggal ini.
                      </p>
                    )}
                  </section>
                </TabsContent>
              </Tabs>
            </div>
          ) : (
            <p className="p-8 text-center text-sm text-muted-foreground">
              Detail kalender belum tersedia.
            </p>
          )}
        </section>
      </div>

      <Dialog open={dialogAgendaTerbuka} onOpenChange={setDialogAgendaTerbuka}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {agendaSunting ? "Ubah agenda" : "Tambah agenda"}
            </DialogTitle>
            <DialogDescription>
              Perubahan agenda tercatat pada riwayat Admin.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={simpanAgenda} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="tanggal-agenda-operasional"
                className="text-sm font-medium text-heading"
              >
                Tanggal
              </label>
              <input
                id="tanggal-agenda-operasional"
                type="date"
                required
                value={tanggalAgenda}
                onChange={(event) => setTanggalAgenda(event.target.value)}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="judul-agenda-operasional"
                className="text-sm font-medium text-heading"
              >
                Judul
              </label>
              <input
                id="judul-agenda-operasional"
                type="text"
                required
                maxLength={120}
                value={judulAgenda}
                onChange={(event) => setJudulAgenda(event.target.value)}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="catatan-agenda-operasional"
                className="text-sm font-medium text-heading"
              >
                Catatan
              </label>
              <textarea
                id="catatan-agenda-operasional"
                maxLength={2000}
                rows={4}
                value={catatanAgenda}
                onChange={(event) => setCatatanAgenda(event.target.value)}
                className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setDialogAgendaTerbuka(false)}
                disabled={agendaSibuk}
              >
                Batal
              </Button>
              <Button type="submit" className="min-h-11" disabled={agendaSibuk}>
                {agendaSibuk ? "Menyimpan..." : "Simpan agenda"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(agendaUntukDihapus)}
        onOpenChange={(open) => !open && setAgendaUntukDihapus(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan agenda?</DialogTitle>
            <DialogDescription>
              Agenda “{agendaUntukDihapus?.judul}” akan disembunyikan dari kalender.
              Riwayat perubahan tetap tersimpan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setAgendaUntukDihapus(null)}
              disabled={agendaDihapusSibuk}
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              onClick={hapusAgenda}
              disabled={agendaDihapusSibuk}
            >
              {agendaDihapusSibuk ? "Membatalkan..." : "Batalkan agenda"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(kunjunganUntukDibatalkan)}
        onOpenChange={(open) => !open && setKunjunganUntukDibatalkan(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan catatan kunjungan?</DialogTitle>
            <DialogDescription>
              Catatan {kunjunganUntukDibatalkan?.nama_lengkap} tetap tersimpan
              sebagai riwayat pembatalan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setKunjunganUntukDibatalkan(null)}
              disabled={pembatalanSibuk}
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              onClick={batalkanKunjungan}
              disabled={pembatalanSibuk}
            >
              {pembatalanSibuk ? "Membatalkan..." : "Batalkan catatan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
