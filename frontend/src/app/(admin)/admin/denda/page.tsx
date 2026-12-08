"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

interface DendaRow {
  id: string;
  nama_peminjam: string;
  nomor_induk: string;
  kelas_atau_jabatan: string;
  judul_buku: string;
  kode_barcode: string;
  jumlah_hari_terlambat: number;
  nominal: number;
  status: string;
  created_at: string;
}

export default function DendaAdminPage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<DendaRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [pendingAction, setPendingAction] = React.useState<{
    id: string;
    status: "lunas" | "dibebaskan";
  } | null>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/admin/denda", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.data || []);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/admin/denda", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setItems(data.data || []);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSettle = async (id: string, status: "lunas" | "dibebaskan") => {
    if (pendingAction) return;
    setPendingAction({ id, status });
    try {
      const res = await fetch(`/api/v1/admin/denda/${id}/lunas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal memperbarui status denda.", variant: "error" });
        return;
      }
      await loadData();
      toast({ message: status === "lunas" ? "Denda berhasil dilunasi." : "Denda berhasil dibebaskan.", variant: "success" });
    } catch (error) {
      console.error("Pembaruan denda gagal:", error);
      toast({ message: "Gagal terhubung ke server saat memperbarui denda.", variant: "error" });
    } finally {
      setPendingAction(null);
    }
  };

  const totalBelumLunas = items
    .filter((d) => d.status === "belum_lunas")
    .reduce((acc, d) => acc + d.nominal, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <AlertTriangle className="h-7 w-7 text-destructive" />
          <span>Denda &amp; Pelanggaran</span>
        </h1>

        <div className="rounded-lg border border-border bg-card px-4 py-2 text-xs">
          <span className="text-muted-foreground">Total Belum Lunas: </span>
          <span className="font-bold text-destructive">
            Rp {totalBelumLunas.toLocaleString("id-ID")}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Warga</th>
                <th className="py-3 px-4">Buku &amp; Barcode</th>
                <th className="py-3 px-4">Keterlambatan</th>
                <th className="py-3 px-4">Nominal</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Tidak ada catatan denda.
                  </td>
                </tr>
              ) : (
                items.map((d) => (
                  <tr key={d.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4">
                      <div className="font-bold text-heading">{d.nama_peminjam}</div>
                      <div className="text-[11px] text-muted-foreground">{d.nomor_induk}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{d.judul_buku}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">{d.kode_barcode}</div>
                    </td>
                    <td className="py-3 px-4">{d.jumlah_hari_terlambat} hari</td>
                    <td className="py-3 px-4 font-mono font-bold text-destructive">
                      Rp {d.nominal.toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={d.status === "belum_lunas" ? "destructive" : "outline"}
                        className="capitalize text-[11px]"
                      >
                        {d.status.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {d.status === "belum_lunas" && (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => handleSettle(d.id, "lunas")}
                            disabled={pendingAction !== null}
                            loading={pendingAction?.id === d.id && pendingAction.status === "lunas"}
                            loadingText="Melunasi..."
                            className="h-7 text-[11px] gap-1"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Lunasi</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSettle(d.id, "dibebaskan")}
                            disabled={pendingAction !== null}
                            loading={pendingAction?.id === d.id && pendingAction.status === "dibebaskan"}
                            loadingText="Memproses..."
                            className="h-7 text-[11px]"
                          >
                            Bebaskan
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
