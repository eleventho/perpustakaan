"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Settings, Save, CheckCircle2 } from "lucide-react";

type Kebijakan = {
  durasi_pinjam_hari: number;
  denda_per_hari: number;
  batas_pengambilan_jam: number;
  kuota_aktif_maks: number;
  jeda_perpanjangan_jam: number;
  batas_percobaan_perpanjangan: number;
  batas_ulasan_hari: number;
  batas_laporan_ulasan_hari: number;
  maks_durasi_perpanjangan_hari: number;
  jendela_pelanggaran_hari: number;
  batas_pengajuan_tidak_diambil: number;
  durasi_blokir_sementara_hari: number;
  blokir_permanen_setelah: number;
};

const defaults: Kebijakan = {
  durasi_pinjam_hari: 7,
  denda_per_hari: 500,
  batas_pengambilan_jam: 24,
  kuota_aktif_maks: 1,
  jeda_perpanjangan_jam: 24,
  batas_percobaan_perpanjangan: 2,
  batas_ulasan_hari: 10,
  batas_laporan_ulasan_hari: 3,
  maks_durasi_perpanjangan_hari: 14,
  jendela_pelanggaran_hari: 30,
  batas_pengajuan_tidak_diambil: 3,
  durasi_blokir_sementara_hari: 7,
  blokir_permanen_setelah: 3,
};

export default function PengaturanAdminPage() {
  const { toast } = useToast();
  const [kebijakan, setKebijakan] = React.useState<Kebijakan>(defaults);
  const [saved, setSaved] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/v1/admin/pengaturan", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.data) setKebijakan({ ...defaults, ...data.data });
      });
  }, []);

  const setValue = (key: keyof Kebijakan, value: number) => {
    setSaved(false);
    setKebijakan((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    setSaved(false);
    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/admin/pengaturan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kebijakan),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal menyimpan kebijakan.", variant: "error" });
        return;
      }
      setSaved(true);
      toast({ message: "Kebijakan berhasil disimpan.", variant: "success" });
    } catch (error) {
      console.error("Penyimpanan kebijakan gagal:", error);
      toast({ message: "Gagal terhubung ke server saat menyimpan kebijakan.", variant: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const numberField = (
    key: keyof Kebijakan,
    label: string,
    min: number,
    max: number,
    suffix?: string
  ) => (
    <div className="space-y-1.5">
      <label htmlFor={key} className="block text-xs font-semibold text-foreground">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={key}
          type="number"
          min={min}
          max={max}
          value={kebijakan[key]}
          onChange={(event) => setValue(key, Number(event.target.value))}
          className="min-h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        {suffix && <span className="shrink-0 text-xs text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );

  const section = (
    title: string,
    description: string,
    fields: React.ReactNode
  ) => (
    <section className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-5 py-4">
        <h2 className="text-sm font-bold text-heading">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
        {fields}
      </div>
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <Settings className="h-7 w-7 text-primary" />
          Pengaturan Kebijakan
        </h1>
        {saved && (
          <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600">
            <CheckCircle2 className="h-4 w-4" />
            Tersimpan
          </span>
        )}
      </div>

      <form onSubmit={submit} className="space-y-4">
        {section(
          "Sirkulasi",
          "Aturan peminjaman, pengambilan, denda, dan kuota aktif.",
          <>
            {numberField("durasi_pinjam_hari", "Durasi peminjaman standar", 1, 30, "hari")}
            {numberField("denda_per_hari", "Tarif denda keterlambatan", 0, 50000, "Rp/24 jam")}
            {numberField("batas_pengambilan_jam", "Batas pengambilan pengajuan", 1, 72, "jam")}
            {numberField("kuota_aktif_maks", "Kuota buku aktif per warga", 1, 5, "buku")}
          </>
        )}

        {section(
          "Perpanjangan",
          "Batas pengajuan dan jeda sebelum warga dapat mengajukan ulang.",
          <>
            {numberField("jeda_perpanjangan_jam", "Jeda setelah ditolak", 1, 168, "jam")}
            {numberField("batas_percobaan_perpanjangan", "Maksimal percobaan per pinjaman", 1, 5, "kali")}
            {numberField("maks_durasi_perpanjangan_hari", "Maksimal durasi perpanjangan", 1, 30, "hari")}
          </>
        )}

        {section(
          "Pelanggaran Pengajuan",
          "Ambang pengajuan tidak diambil dan blokir akun.",
          <>
            {numberField("jendela_pelanggaran_hari", "Jendela pelanggaran", 1, 365, "hari")}
            {numberField("batas_pengajuan_tidak_diambil", "Ambang pengajuan tidak diambil", 1, 20, "kali")}
            {numberField("durasi_blokir_sementara_hari", "Durasi blokir sementara", 1, 365, "hari")}
            {numberField("blokir_permanen_setelah", "Blokir permanen setelah", 1, 20, "blokir")}
          </>
        )}

        {section(
          "Ulasan",
          "Kuota aktivitas ulasan dan pelaporan harian.",
          <>
            {numberField("batas_ulasan_hari", "Maksimal ulasan baru", 1, 100, "per hari")}
            {numberField("batas_laporan_ulasan_hari", "Maksimal laporan ulasan", 1, 50, "per hari")}
          </>
        )}

        <div className="sticky bottom-3 flex justify-end rounded-xl border border-border bg-card/95 p-3 shadow-sm backdrop-blur">
          <Button type="submit" loading={isSaving} loadingText="Menyimpan..." className="gap-1.5">
            <Save className="h-4 w-4" />
            Simpan Kebijakan
          </Button>
        </div>
      </form>
    </div>
  );
}
