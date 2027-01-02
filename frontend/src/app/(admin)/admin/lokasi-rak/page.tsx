"use client";

import * as React from "react";
import { Boxes, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface LokasiRakRow {
  kode: string;
  zona: string | null;
  rentang_ddc: string | null;
  aktif: boolean;
  jumlah_eksemplar: number;
}

export default function AdminLokasiRakPage() {
  const { toast } = useToast();
  const [locations, setLocations] = React.useState<LokasiRakRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingCode, setEditingCode] = React.useState<string | null>(null);
  const [kode, setKode] = React.useState("");
  const [zona, setZona] = React.useState("");
  const [rentangDdc, setRentangDdc] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const loadLocations = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/v1/admin/lokasi-rak", { cache: "no-store" });
      if (!response.ok) throw new Error("Respons lokasi rak gagal dimuat.");
      const result = await response.json();
      setLocations(Array.isArray(result.data) ? result.data : []);
    } catch (error) {
      console.error("Gagal memuat lokasi rak:", error);
      setLoadError("Lokasi rak tidak dapat dimuat. Coba muat ulang.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLocations();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadLocations]);

  const resetForm = () => {
    setEditingCode(null);
    setKode("");
    setZona("");
    setRentangDdc("");
  };

  const openCreateDialog = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const openEditDialog = (location: LokasiRakRow) => {
    setEditingCode(location.kode);
    setKode(location.kode);
    setZona(location.zona ?? "");
    setRentangDdc(location.rentang_ddc ?? "");
    setIsDialogOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    try {
      const response = await fetch("/api/v1/admin/lokasi-rak", {
        method: editingCode ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode,
          zona,
          rentang_ddc: rentangDdc,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({ message: result?.detail || "Gagal menyimpan lokasi rak.", variant: "error" });
        return;
      }

      setIsDialogOpen(false);
      resetForm();
      await loadLocations();
      toast({
        message: editingCode ? "Lokasi rak berhasil diperbarui." : "Lokasi rak berhasil ditambahkan.",
        variant: "success",
      });
    } catch (error) {
      console.error("Penyimpanan lokasi rak gagal:", error);
      toast({ message: "Gagal terhubung ke server saat menyimpan lokasi rak.", variant: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleActive = async (location: LokasiRakRow) => {
    try {
      const response = await fetch("/api/v1/admin/lokasi-rak", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kode: location.kode, aktif: !location.aktif }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({ message: result?.detail || "Status lokasi rak gagal diperbarui.", variant: "error" });
        return;
      }
      await loadLocations();
      toast({
        message: location.aktif ? "Lokasi rak dinonaktifkan." : "Lokasi rak diaktifkan.",
        variant: "success",
      });
    } catch (error) {
      console.error("Perubahan status lokasi rak gagal:", error);
      toast({ message: "Gagal terhubung ke server saat mengubah lokasi rak.", variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            <Boxes className="h-7 w-7 text-primary" />
            Lokasi Rak
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Kelola zona fisik dan label rentang DDC tanpa mengubah klasifikasi buku secara otomatis.
          </p>
        </div>
        <Button onClick={openCreateDialog} className="gap-1.5 text-xs font-semibold">
          <Plus className="h-4 w-4" />
          Tambah Lokasi
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-4 rounded-lg border border-primary/20 bg-primary-soft/40 px-3 py-2.5 text-xs leading-relaxed text-foreground">
          Rentang DDC di sini hanya menjadi panduan papan rak. Penempatan eksemplar tetap diatur per salinan dan tidak disimpulkan dari kategori.
        </div>
        <div
          role="region"
          aria-label="Daftar lokasi rak"
          tabIndex={0}
          className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <caption className="sr-only">Daftar lokasi rak</caption>
            <thead className="border-b border-border bg-muted/60 font-semibold text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3">Kode / Nama Lokasi</th>
                <th scope="col" className="px-4 py-3">Zona</th>
                <th scope="col" className="px-4 py-3">Label Rentang DDC</th>
                <th scope="col" className="px-4 py-3 text-right">Eksemplar</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Memuat lokasi rak...</td></tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-destructive">
                    <div className="space-y-3">
                      <p>{loadError}</p>
                      <Button type="button" variant="outline" size="sm" onClick={() => void loadLocations()}>
                        Coba Lagi
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : locations.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Belum ada lokasi rak.</td></tr>
              ) : (
                locations.map((location) => (
                  <tr key={location.kode} className="hover:bg-muted/40">
                    <td className="px-4 py-3 font-semibold text-heading">{location.kode}</td>
                    <td className="px-4 py-3 text-muted-foreground">{location.zona || "-"}</td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">{location.rentang_ddc || "Belum ditetapkan"}</td>
                    <td className="px-4 py-3 text-right font-semibold">{location.jumlah_eksemplar}</td>
                    <td className="px-4 py-3">
                      <span className={location.aktif ? "text-success-fg" : "text-muted-foreground"}>
                        {location.aktif ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => openEditDialog(location)} className="min-h-11">
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={location.kode === "Belum ditentukan"}
                          onClick={() => void toggleActive(location)}
                          className="min-h-11"
                        >
                          {location.aktif ? "Nonaktifkan" : "Aktifkan"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          if (!isSaving) {
            setIsDialogOpen(open);
            if (!open) resetForm();
          }
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingCode ? "Edit Metadata Lokasi" : "Tambah Lokasi Rak"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <label htmlFor="rack-code" className="block space-y-1.5 text-xs font-medium text-foreground">
              <span>Kode / nama lokasi</span>
              <input
                id="rack-code"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={kode}
                onChange={(event) => setKode(event.target.value)}
                disabled={Boolean(editingCode)}
                placeholder="Contoh: Rak B1"
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm disabled:opacity-70"
              />
            </label>
            <label htmlFor="rack-zone" className="block space-y-1.5 text-xs font-medium text-foreground">
              <span>Zona / area (opsional)</span>
              <input
                id="rack-zone"
                type="text"
                maxLength={120}
                value={zona}
                onChange={(event) => setZona(event.target.value)}
                placeholder="Contoh: Lantai 1, sisi timur"
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </label>
            <label htmlFor="rack-ddc-range" className="block space-y-1.5 text-xs font-medium text-foreground">
              <span>Label rentang DDC (opsional)</span>
              <input
                id="rack-ddc-range"
                type="text"
                maxLength={120}
                value={rentangDdc}
                onChange={(event) => setRentangDdc(event.target.value)}
                placeholder="Contoh: 800-899"
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm"
              />
            </label>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Isi rentang hanya setelah peta rak fisik dikonfirmasi. Perubahan label tidak memindahkan eksemplar.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} disabled={isSaving} className="min-h-11">
                Batal
              </Button>
              <Button type="submit" loading={isSaving} loadingText="Menyimpan..." className="min-h-11">
                {editingCode ? "Simpan Perubahan" : "Simpan Lokasi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
