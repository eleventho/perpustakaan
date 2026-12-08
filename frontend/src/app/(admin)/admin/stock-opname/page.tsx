"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { ClipboardCheck, CheckCircle2, AlertCircle, Plus } from "lucide-react";

interface OpnameDetailRow {
  id: string;
  kode_barcode: string;
  judul_buku: string;
  lokasi_rak: string;
  status_sistem_awal: string;
  status_fisik_temuan: string | null;
  sudah_dipindai: boolean;
}

interface OpnameSesiRow {
  id: string;
  kode_sesi: string;
  judul: string;
  status: string;
  petugas_nama: string;
  pesan_commit: string | null;
  detail: OpnameDetailRow[];
}

export default function StockOpnamePage() {
  const { toast } = useToast();
  const [sesiList, setSesiList] = React.useState<OpnameSesiRow[]>([]);
  const [judulBaru, setJudulBaru] = React.useState("");
  const [barcodeScan, setBarcodeScan] = React.useState("");
  const [commitMsg, setCommitMsg] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [pendingAction, setPendingAction] = React.useState<"buat_sesi" | "pindai" | "commit" | null>(null);
  const [pendingBarcode, setPendingBarcode] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/admin/opname", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSesiList(data.data || []);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/admin/opname", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setSesiList(data.data || []);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeSession = sesiList.find((s) => s.status === "berjalan") || sesiList[0];

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!judulBaru.trim() || pendingAction) return;
    setPendingAction("buat_sesi");
    try {
      const res = await fetch("/api/v1/admin/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buat_sesi", judul: judulBaru.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal membuat sesi stock opname.", variant: "error" });
        return;
      }
      setJudulBaru("");
      await loadData();
    } catch (error) {
      console.error("Pembuatan sesi stock opname gagal:", error);
      toast({ message: "Gagal terhubung ke server saat membuat sesi.", variant: "error" });
    } finally {
      setPendingAction(null);
    }
  };

  const handleScan = async (kodeBarcode: string) => {
    if (!activeSession || activeSession.status !== "berjalan" || pendingAction) return;
    setPendingAction("pindai");
    setPendingBarcode(kodeBarcode);
    try {
      const res = await fetch("/api/v1/admin/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pindai",
          sesi_id: activeSession.id,
          kode_barcode: kodeBarcode,
          temuan: "cocok",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal memproses pemindaian.", variant: "error" });
        return;
      }
      setBarcodeScan("");
      await loadData();
    } catch (error) {
      console.error("Pemindaian stock opname gagal:", error);
      toast({ message: "Gagal terhubung ke server saat memindai eksemplar.", variant: "error" });
    } finally {
      setPendingAction(null);
      setPendingBarcode(null);
    }
  };

  const handleCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !commitMsg.trim() || pendingAction) return;
    setPendingAction("commit");
    try {
      const res = await fetch("/api/v1/admin/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "commit",
          sesi_id: activeSession.id,
          pesan_commit: commitMsg.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal mengesahkan stock opname.", variant: "error" });
        return;
      }
      setCommitMsg("");
      await loadData();
      toast({ message: "Stock opname berhasil disahkan.", variant: "success" });
    } catch (error) {
      console.error("Pengesahan stock opname gagal:", error);
      toast({ message: "Gagal terhubung ke server saat mengesahkan opname.", variant: "error" });
    } finally {
      setPendingAction(null);
    }
  };

  const totalDetail = activeSession?.detail.length || 0;
  const scannedCount = activeSession?.detail.filter((d) => d.sudah_dipindai).length || 0;
  const progressPercent = totalDetail > 0 ? Math.round((scannedCount / totalDetail) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <ClipboardCheck className="h-7 w-7 text-primary" />
          <span>Stock Opname</span>
        </h1>

        <form onSubmit={handleCreateSession} className="flex gap-2">
          <input
            type="text"
            value={judulBaru}
            onChange={(e) => setJudulBaru(e.target.value)}
            placeholder="Judul sesi opname baru..."
            className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
          />
          <Button
            type="submit"
            size="sm"
            disabled={pendingAction !== null}
            loading={pendingAction === "buat_sesi"}
            loadingText="Membuat sesi..."
            className="text-xs gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Buat Sesi</span>
          </Button>
        </form>
      </div>

      {isLoading ? (
        <div className="py-12 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
        </div>
      ) : !activeSession ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-xs text-muted-foreground">
          Belum ada sesi stock opname. Buat sesi baru di atas untuk memulai audit fisik.
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-heading">
                  {activeSession.judul} ({activeSession.kode_sesi})
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {scannedCount} dari {totalDetail} eksemplar dipindai ({progressPercent}%)
                </p>
              </div>
              <Badge variant="outline" className="capitalize text-xs">
                {activeSession.status.replace("_", " ")}
              </Badge>
            </div>

            <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {activeSession.status === "berjalan" && (
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (barcodeScan.trim()) handleScan(barcodeScan.trim());
                  }}
                  className="flex gap-2 flex-1"
                >
                  <input
                    type="text"
                    value={barcodeScan}
                    onChange={(e) => setBarcodeScan(e.target.value)}
                    disabled={pendingAction !== null}
                    placeholder="Fast-scan barcode eksemplar..."
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-mono"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    disabled={!barcodeScan.trim() || pendingAction !== null}
                    loading={pendingAction === "pindai" && pendingBarcode === barcodeScan.trim()}
                    loadingText="Memproses..."
                    className="text-xs"
                  >
                    Pindai
                  </Button>
                </form>

                <form onSubmit={handleCommit} className="flex gap-2 flex-1">
                  <input
                    type="text"
                    required
                    value={commitMsg}
                    onChange={(e) => setCommitMsg(e.target.value)}
                    disabled={pendingAction !== null}
                    placeholder="Pesan commit pengesahan opname..."
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={pendingAction !== null}
                    loading={pendingAction === "commit"}
                    loadingText="Mengesahkan..."
                    className="text-xs"
                  >
                    Sahkan Opname
                  </Button>
                </form>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center">Status</th>
                    <th className="py-3 px-4">Barcode</th>
                    <th className="py-3 px-4">Judul Buku</th>
                    <th className="py-3 px-4">Rak</th>
                    <th className="py-3 px-4 text-right">Verifikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {activeSession.detail.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/40">
                      <td className="py-3 px-4 text-center">
                        {item.sudah_dipindai ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 inline" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-muted-foreground inline" />
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">{item.kode_barcode}</td>
                      <td className="py-3 px-4 font-semibold text-heading">{item.judul_buku}</td>
                      <td className="py-3 px-4 text-muted-foreground">{item.lokasi_rak}</td>
                      <td className="py-3 px-4 text-right">
                        {activeSession.status === "berjalan" && !item.sudah_dipindai && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleScan(item.kode_barcode)}
                            disabled={pendingAction !== null}
                            loading={pendingAction === "pindai" && pendingBarcode === item.kode_barcode}
                            loadingText="Memproses..."
                            className="h-7 text-[11px]"
                          >
                            Tandai Cocok
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
