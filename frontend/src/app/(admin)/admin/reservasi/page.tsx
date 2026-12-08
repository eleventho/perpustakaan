"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Clock, XCircle } from "lucide-react";
import { useRealtimeSync } from "@/lib/use-realtime-sync";

interface ReservasiRow {
  id: string;
  kode_reservasi: string;
  jenis: string;
  status: string;
  nama_peminjam: string;
  nomor_induk: string;
  judul_buku: string;
  kode_barcode: string | null;
  waktu_tenggat: string | null;
  created_at: string;
}

export default function ReservasiAdminPage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<ReservasiRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/admin/reservasi", { cache: "no-store" });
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
    fetch("/api/v1/admin/reservasi", { cache: "no-store" })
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

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["reservasi", "eksemplar"],
    onSync: () => {
      loadData();
    },
  });

  const handleTolak = async (id: string) => {
    if (pendingId) return;
    setPendingId(id);
    try {
      const res = await fetch(`/api/v1/admin/reservasi/${id}/batal-atau-tolak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ditolak", alasan: "Ditolak oleh admin di meja sirkulasi" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal menolak pengajuan.", variant: "error" });
        return;
      }
      await loadData();
    } catch (error) {
      console.error("Penolakan reservasi gagal:", error);
      toast({ message: "Gagal terhubung ke server saat menolak pengajuan.", variant: "error" });
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <Clock className="h-7 w-7 text-primary" />
          <span>Antrean &amp; Pengajuan</span>
        </h1>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-4">Warga</th>
                <th className="py-3 px-4">Buku &amp; Barcode</th>
                <th className="py-3 px-4">Jenis</th>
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
                    Tidak ada data pengajuan atau antrean.
                  </td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4 font-mono font-bold">{r.kode_reservasi}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-heading">{r.nama_peminjam}</div>
                      <div className="text-[11px] text-muted-foreground">{r.nomor_induk}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{r.judul_buku}</div>
                      {r.kode_barcode && (
                        <div className="text-[11px] font-mono text-muted-foreground">{r.kode_barcode}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 capitalize">{r.jenis}</td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="capitalize text-[11px]">
                        {r.status.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {["menunggu", "siap_diambil"].includes(r.status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleTolak(r.id)}
                          disabled={pendingId !== null}
                          loading={pendingId === r.id}
                          loadingText="Memproses..."
                          className="h-7 text-[11px] text-destructive gap-1"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Tolak</span>
                        </Button>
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
