"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Settings, Save, CheckCircle2 } from "lucide-react";

export default function PengaturanAdminPage() {
  const { toast } = useToast();
  const [durasi, setDurasi] = React.useState(7);
  const [denda, setDenda] = React.useState(500);
  const [batasJam, setBatasJam] = React.useState(24);
  const [kuotaMaks, setKuotaMaks] = React.useState(1);
  const [saved, setSaved] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/v1/admin/pengaturan", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.data) {
          setDurasi(data.data.durasi_pinjam_hari);
          setDenda(data.data.denda_per_hari);
          setBatasJam(data.data.batas_pengambilan_jam);
          setKuotaMaks(data.data.kuota_aktif_maks);
        }
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setSaved(false);
    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/admin/pengaturan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durasi_pinjam_hari: durasi,
          denda_per_hari: denda,
          batas_pengambilan_jam: batasJam,
          kuota_aktif_maks: kuotaMaks,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal menyimpan kebijakan.", variant: "error" });
        return;
      }
      setSaved(true);
    } catch (error) {
      console.error("Penyimpanan kebijakan gagal:", error);
      toast({ message: "Gagal terhubung ke server saat menyimpan kebijakan.", variant: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <Settings className="h-7 w-7 text-primary" />
          <span>Pengaturan Kebijakan</span>
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-xl rounded-xl border border-border bg-card p-6 space-y-4"
      >
        <div className="space-y-1.5">
          <label htmlFor="durasi" className="text-xs font-semibold text-foreground">
            Durasi Peminjaman Standar (Hari)
          </label>
          <input
            id="durasi"
            type="number"
            min={1}
            max={30}
            value={durasi}
            onChange={(e) => setDurasi(Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="denda" className="text-xs font-semibold text-foreground">
            Tarif Denda Keterlambatan per Hari (Rp)
          </label>
          <input
            id="denda"
            type="number"
            min={0}
            value={denda}
            onChange={(e) => setDenda(Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="batas-jam" className="text-xs font-semibold text-foreground">
            Batas Pengambilan Pengajuan (Jam)
          </label>
          <input
            id="batas-jam"
            type="number"
            min={1}
            max={72}
            value={batasJam}
            onChange={(e) => setBatasJam(Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="kuota" className="text-xs font-semibold text-foreground">
            Kuota Buku Aktif per Warga
          </label>
          <input
            id="kuota"
            type="number"
            min={1}
            max={5}
            value={kuotaMaks}
            onChange={(e) => setKuotaMaks(Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          {saved ? (
            <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4" />
              Tersimpan
            </span>
          ) : (
            <span />
          )}
          <Button
            type="submit"
            loading={isSaving}
            loadingText="Menyimpan..."
            className="text-xs font-semibold gap-1.5"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Simpan Kebijakan</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
