"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  awalTanggalWib,
  bulanBerikutnya,
  bulanDariTanggal,
  jamDanTanggalWib,
  jarakAwalMingguBulan,
  labelBulan,
  labelTanggal,
  tanggalDalamBulan,
  tanggalWibDariWaktu,
  tambahHari,
} from "@/lib/kalender-operasional";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

interface HariKalender {
  tanggal: string;
  jumlah_hadir: number;
  jumlah_kunjungan: number;
  jumlah_agenda: number;
  status_operasional:
    | "belum_dicatat"
    | "mendatang"
    | "belum_ada_kunjungan"
    | "dibuka"
    | "ditutup";
}

interface AgendaKalender {
  id: string;
  tanggal: string;
  judul: string;
  catatan: string;
  dibuat_oleh_nama: string;
  diubah_oleh_nama: string;
  updated_at: string;
}

interface DetailKalender {
  status_operasional: HariKalender["status_operasional"];
  summary: {
    jumlah_warga: number;
    jumlah_hadir: number;
    jumlah_tidak_hadir: number;
    jumlah_kunjungan: number;
  };
  agenda: AgendaKalender[];
}

const namaHari = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function subscribeHariIniWib(beriTahu: () => void) {
  let aktif = true;
  let timer: number;

  const jadwalkanPembaruan = () => {
    const sekarang = new Date();
    const awalBesok = awalTanggalWib(
      tambahHari(tanggalWibDariWaktu(sekarang), 1)
    );
    const tunggu = Math.max(1, awalBesok.getTime() - sekarang.getTime() + 1);
    timer = window.setTimeout(() => {
      if (!aktif) return;
      beriTahu();
      jadwalkanPembaruan();
    }, tunggu);
  };
  const saatTabAktif = () => beriTahu();

  document.addEventListener("visibilitychange", saatTabAktif);
  jadwalkanPembaruan();

  return () => {
    aktif = false;
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", saatTabAktif);
  };
}

function ambilHariIniWib() {
  return tanggalWibDariWaktu(new Date());
}

function ambilHariIniWibServer() {
  return "";
}

function labelStatus(status: HariKalender["status_operasional"]): string {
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

function warnaStatus(status: HariKalender["status_operasional"]): string {
  if (status === "dibuka") return "bg-primary-soft text-primary";
  if (status === "ditutup") return "bg-muted text-muted-foreground";
  if (status === "belum_ada_kunjungan") return "bg-background text-foreground";
  return "bg-card text-muted-foreground";
}

export function KalenderModule() {
  const hariIni = React.useSyncExternalStore(
    subscribeHariIniWib,
    ambilHariIniWib,
    ambilHariIniWibServer
  );
  const [bulanPilihan, setBulanPilihan] = React.useState<string | null>(null);
  const [tanggalPilihan, setTanggalPilihan] = React.useState<string | null>(
    null
  );
  const bulan =
    bulanPilihan ?? (hariIni ? bulanDariTanggal(hariIni) : "");
  const tanggal = tanggalPilihan ?? hariIni;
  const [hari, setHari] = React.useState<HariKalender[]>([]);
  const [detail, setDetail] = React.useState<DetailKalender | null>(null);
  const [penyegaran, setPenyegaran] = React.useState(0);
  const [statusPemuatan, setStatusPemuatan] = React.useState<{
    kunci: string;
    status: "berhasil" | "gagal";
  } | null>(null);
  const kunciPemuatan = `${bulan}:${tanggal}:${penyegaran}`;
  const memuat =
    !bulan ||
    !tanggal ||
    statusPemuatan?.kunci !== kunciPemuatan;
  const gagal =
    statusPemuatan?.kunci === kunciPemuatan &&
    statusPemuatan.status === "gagal";

  React.useEffect(() => {
    if (!bulan || !tanggal) return;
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
        if (!resBulan.ok || !resHari.ok) throw new Error("Gagal memuat kalender.");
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
        console.error("Pemuatan kalender panel gagal:", error);
        setStatusPemuatan({ kunci: kunciPemuatan, status: "gagal" });
      })

    return () => pengendali.abort();
  }, [bulan, tanggal, penyegaran, kunciPemuatan]);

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

  const pindahBulan = (selisih: number) => {
    if (!bulan || !tanggal) return;
    const bulanTujuan = bulanBerikutnya(bulan, selisih);
    const hariTujuan = tanggalDalamBulan(bulanTujuan);
    const nomorHari = Number(tanggal.slice(-2));
    setBulanPilihan(bulanTujuan);
    setTanggalPilihan(hariTujuan[Math.min(nomorHari, hariTujuan.length) - 1]);
  };

  return (
    <section
      aria-label="Kalender operasional"
      className="flex h-[460px] max-h-[calc(100vh-140px)] w-[calc(100vw-100px)] max-w-[384px] flex-col overflow-hidden rounded-[24px] border border-border bg-card shadow-lg sm:h-[528px] sm:w-[432px] sm:max-w-none"
    >
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-heading">
              Kalender Operasional
            </h2>
            <p className="text-xs text-muted-foreground">
              {bulan ? labelBulan(bulan) : "Memuat kalender..."}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Bulan sebelumnya"
            className="h-11 w-11"
            disabled={!bulan}
            onClick={() => pindahBulan(-1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Bulan berikutnya"
            className="h-11 w-11"
            disabled={!bulan}
            onClick={() => pindahBulan(1)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted-foreground">
          {namaHari.map((nama) => (
            <span key={nama} className="py-1">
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
                onClick={() => setTanggalPilihan(item.tanggal)}
                aria-label={`${labelTanggal(item.tanggal)}: ${labelStatus(item.status_operasional)}`}
                aria-pressed={tanggal === item.tanggal}
                title={`${labelStatus(item.status_operasional)}${item.jumlah_agenda ? `, ${item.jumlah_agenda} agenda` : ""}`}
                className={`relative flex h-11 min-w-0 items-center justify-center rounded-lg text-xs font-semibold transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${warnaStatus(item.status_operasional)} ${tanggal === item.tanggal ? "ring-2 ring-primary ring-offset-1" : ""} ${hariIni === item.tanggal ? "font-extrabold" : ""}`}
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

        <div className="rounded-xl border border-border bg-muted/30 p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-heading">
                {tanggal ? labelTanggal(tanggal) : "Memuat kalender..."}
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {detail ? labelStatus(detail.status_operasional) : "Memuat status..."}
              </p>
            </div>
            {tanggal && (
              <Link
                href={`/admin/kalender-operasional?tanggal=${encodeURIComponent(tanggal)}`}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Buka kalender
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        {gagal ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
            <p role="alert" className="text-xs text-destructive">
              Kalender gagal dimuat. Coba lagi.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 min-h-11"
              onClick={() => setPenyegaran((nomor) => nomor + 1)}
            >
              Muat ulang
            </Button>
          </div>
        ) : memuat ? (
          <p role="status" className="py-3 text-center text-xs text-muted-foreground">
            Memuat kalender operasional...
          </p>
        ) : (
          <Tabs defaultValue="agenda">
            <TabsList className="grid h-11 w-full grid-cols-2">
              <TabsTrigger value="agenda">Agenda</TabsTrigger>
              <TabsTrigger value="kunjungan">Kunjungan</TabsTrigger>
            </TabsList>
            <TabsContent value="agenda" className="mt-3 space-y-2">
              {detail?.agenda.length ? (
                detail.agenda.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-lg border border-border bg-card px-3 py-2.5"
                  >
                    <h4 className="text-xs font-semibold text-heading">
                      {item.judul}
                    </h4>
                    {item.catatan && (
                      <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">
                        {item.catatan}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Diubah {jamDanTanggalWib(new Date(item.updated_at))} oleh{" "}
                      {item.diubah_oleh_nama}
                    </p>
                  </article>
                ))
              ) : (
                <p className="py-3 text-center text-xs text-muted-foreground">
                  Belum ada agenda pada tanggal ini.
                </p>
              )}
            </TabsContent>
            <TabsContent value="kunjungan" className="mt-3">
              {detail && (
                <div className="rounded-lg border border-border bg-card p-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                    <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>Kehadiran warga</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <strong className="text-2xl font-bold text-heading">
                      {detail.summary.jumlah_hadir}
                    </strong>
                    <span className="text-xs text-muted-foreground">
                      dari {detail.summary.jumlah_warga} warga
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {detail.summary.jumlah_kunjungan} kunjungan tercatat
                  </p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>
    </section>
  );
}
