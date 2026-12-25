"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import {
  ScanLine,
  Search,
  CheckCircle2,
  RotateCcw,
  BookOpen,
  ShieldCheck,
  ShieldAlert,
  Clock,
} from "lucide-react";

interface WargaSirkulasi {
  id: string;
  nomor_induk: string;
  nama_lengkap: string;
  keterangan_warga: string;
  status_blokir: string;
  denda_aktif: number;
  pinjaman_aktif_count: number;
  reservasi_aktif: {
    id: string;
    kode_reservasi: string;
    jenis: string;
    status: string;
    buku_judul: string;
    kode_barcode: string | null;
    durasi_hari: number;
    waktu_tenggat: string | null;
  } | null;
}

interface EksemplarScan {
  id: string;
  kode_barcode: string;
  lokasi_rak: string;
  status: string;
  buku_id: string;
  judul: string;
  penulis: string;
  reservasi_aktif: {
    id: string;
    kode_reservasi: string;
    pengguna_id: string;
    nama_lengkap: string;
    nomor_induk: string;
    durasi_hari: number;
  } | null;
  pinjaman_aktif: {
    id: string;
    pengguna_id: string;
    nama_lengkap: string;
    nomor_induk: string;
    keterangan_warga: string;
    tanggal_pinjam: string;
    tanggal_jatuh_tempo: string;
    status: string;
  } | null;
}

interface PinjamanAktifRow {
  id: string;
  status: string;
  nama_peminjam: string;
  nomor_induk: string;
  keterangan_warga: string;
  judul_buku: string;
  kode_barcode: string;
  tanggal_pinjam: string;
  tanggal_jatuh_tempo: string;
}

function MejaSirkulasiContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "peminjaman";
  const wargaParam = searchParams.get("warga");
  const reservasiParam = searchParams.get("reservasi");
  const [activeTab, setActiveTab] = React.useState(initialTab);
  const deepLinkAppliedRef = React.useRef(false);

  const [wargaList, setWargaList] = React.useState<WargaSirkulasi[]>([]);
  const [pinjamanAktif, setPinjamanAktif] = React.useState<PinjamanAktifRow[]>([]);
  const [notification, setNotification] = React.useState<{
    type: "success" | "error" | "warning";
    message: string;
  } | null>(null);

  // Tab 1: Peminjaman
  const [wargaQuery, setWargaQuery] = React.useState("");
  const [selectedWarga, setSelectedWarga] = React.useState<WargaSirkulasi | null>(null);
  const [barcodeInput, setBarcodeInput] = React.useState("");
  const [scannedCopy, setScannedCopy] = React.useState<EksemplarScan | null>(null);
  const [durasiHari, setDurasiHari] = React.useState(7);
  const [durasiStandarHari, setDurasiStandarHari] = React.useState(7);
  const [isSubmittingLoan, setIsSubmittingLoan] = React.useState(false);

  // Tab 2: Pengembalian
  const [returnBarcode, setReturnBarcode] = React.useState("");
  const [returnCopy, setReturnCopy] = React.useState<EksemplarScan | null>(null);
  const [kondisiKembali, setKondisiKembali] = React.useState<"baik" | "rusak" | "hilang">("baik");
  const [isSubmittingReturn, setIsSubmittingReturn] = React.useState(false);

  const loadSirkulasiData = React.useCallback(async (
    q = "",
    muatTautan = false,
    signal?: AbortSignal
  ) => {
    const terapkanTautan = muatTautan && Boolean(wargaParam) && !deepLinkAppliedRef.current;
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (terapkanTautan && wargaParam) params.set("warga_id", wargaParam);
    if (terapkanTautan && reservasiParam) params.set("reservasi_id", reservasiParam);
    const query = params.toString();

    try {
      const res = await fetch(
        `/api/v1/admin/sirkulasi${query ? `?${query}` : ""}`,
        { cache: "no-store", signal }
      );
      const data: {
        warga?: WargaSirkulasi[];
        pinjaman_aktif?: PinjamanAktifRow[];
        kebijakan?: { durasi_pinjam_hari?: number };
      } | null = await res.json().catch(() => null);

      if (signal?.aborted) return;
      if (!res.ok || !data) {
        if (terapkanTautan) {
          deepLinkAppliedRef.current = true;
          setNotification({
            type: "error",
            message: "Data pengajuan tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.",
          });
        }
        return;
      }

      const loadedWarga = data.warga || [];
      const durasiStandar =
        typeof data.kebijakan?.durasi_pinjam_hari === "number"
          ? data.kebijakan.durasi_pinjam_hari
          : 7;
      setDurasiStandarHari(durasiStandar);
      setWargaList(loadedWarga);
      setPinjamanAktif(data.pinjaman_aktif || []);
      setSelectedWarga((terpilih) =>
        terpilih
          ? loadedWarga.find((warga) => warga.id === terpilih.id) ?? null
          : null
      );

      if (!terapkanTautan || !wargaParam) return;
      deepLinkAppliedRef.current = true;
      const matched = loadedWarga.find((warga) => warga.id === wargaParam);
      if (!matched) {
        setNotification({
          type: "warning",
          message: "Pengajuan peminjaman tidak ditemukan atau sudah tidak aktif.",
        });
        return;
      }

      setNotification(null);
      setSelectedWarga(matched);
      setActiveTab("peminjaman");
      setScannedCopy(null);

      const reservasiAktif = matched.reservasi_aktif;
      const reservasiTarget = reservasiParam || reservasiAktif?.id;
      if (!reservasiAktif || !reservasiTarget || reservasiAktif.id !== reservasiTarget) {
        setNotification({
          type: "warning",
          message: "Pengajuan ini sudah tidak aktif. Periksa status warga sebelum melanjutkan.",
        });
        return;
      }

      setDurasiHari(reservasiAktif.durasi_hari);
      const kodeBarcode = reservasiAktif.kode_barcode;
      if (!kodeBarcode) {
        setNotification({
          type: "warning",
          message: "Pengajuan tidak memiliki barcode eksemplar. Verifikasi eksemplar secara manual.",
        });
        return;
      }
      setBarcodeInput(kodeBarcode);

      const verifikasi = await fetch(
        `/api/v1/admin/sirkulasi?barcode=${encodeURIComponent(kodeBarcode)}`,
        { cache: "no-store", signal }
      );
      const hasilVerifikasi: {
        detail?: string;
        eksemplar?: EksemplarScan;
      } | null = await verifikasi.json().catch(() => null);
      if (signal?.aborted) return;
      if (!verifikasi.ok || !hasilVerifikasi?.eksemplar) {
        setNotification({
          type: "error",
          message: hasilVerifikasi?.detail || "Eksemplar pengajuan tidak dapat diverifikasi.",
        });
        return;
      }

      const eksemplar = hasilVerifikasi.eksemplar;
      if (
        eksemplar.status !== "direservasi" ||
        eksemplar.reservasi_aktif?.id !== reservasiTarget ||
        eksemplar.reservasi_aktif.pengguna_id !== matched.id
      ) {
        setNotification({
          type: "warning",
          message: "Eksemplar tidak lagi cocok dengan pengajuan warga ini. Periksa barcode sebelum melanjutkan.",
        });
        return;
      }

      setScannedCopy(eksemplar);
      setDurasiHari(eksemplar.reservasi_aktif.durasi_hari);
      setNotification({
        type: "success",
        message: `Eksemplar ${eksemplar.kode_barcode} terverifikasi untuk ${matched.nama_lengkap}. Durasi permintaan: ${eksemplar.reservasi_aktif.durasi_hari} hari.`,
      });
    } catch (error) {
      if (signal?.aborted) return;
      console.error("Gagal memuat data meja sirkulasi:", error);
      setNotification({
        type: "error",
        message: "Data meja sirkulasi tidak dapat dimuat. Periksa koneksi lalu coba lagi.",
      });
    }
  }, [wargaParam, reservasiParam]);

  React.useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadSirkulasiData("", true, controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadSirkulasiData]);

  useRealtimeSync({
    enabled: true,
    konteks: "admin",
    topics: ["reservasi", "pinjaman", "eksemplar", "denda", "pengguna"],
    onSync: () => {
      loadSirkulasiData(wargaQuery);
    },
  });

  const handleSearchWarga = async (e: React.FormEvent) => {
    e.preventDefault();
    await loadSirkulasiData(wargaQuery);
  };

  const handleScanBarcode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    setNotification(null);

    const res = await fetch(
      `/api/v1/admin/sirkulasi?barcode=${encodeURIComponent(barcodeInput.trim())}`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (!res.ok) {
      setScannedCopy(null);
      setNotification({ type: "error", message: data?.detail || "Barcode tidak ditemukan." });
      return;
    }
    setScannedCopy(data.eksemplar);
  };

  const handleConfirmLoan = async () => {
    if (!selectedWarga || !scannedCopy || isSubmittingLoan) return;
    setIsSubmittingLoan(true);
    setNotification(null);

    try {
      const res = await fetch("/api/v1/admin/sirkulasi/konfirmasi-pinjam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pengguna_id: selectedWarga.id,
          kode_barcode: scannedCopy.kode_barcode,
          durasi_hari: durasiHari,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotification({ type: "error", message: data?.detail || "Gagal mengonfirmasi peminjaman." });
        return;
      }

      setNotification({
        type: "success",
        message: `Peminjaman ${scannedCopy.kode_barcode} oleh ${selectedWarga.nama_lengkap} berhasil dikonfirmasi.`,
      });
      setBarcodeInput("");
      setScannedCopy(null);
      setSelectedWarga(null);
      await loadSirkulasiData(wargaQuery);
    } finally {
      setIsSubmittingLoan(false);
    }
  };

  const handleScanReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnBarcode.trim()) return;
    setNotification(null);

    const res = await fetch(
      `/api/v1/admin/sirkulasi?barcode=${encodeURIComponent(returnBarcode.trim())}`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (!res.ok) {
      setReturnCopy(null);
      setNotification({ type: "error", message: data?.detail || "Barcode tidak ditemukan." });
      return;
    }
    if (!data.eksemplar?.pinjaman_aktif) {
      setReturnCopy(null);
      setNotification({ type: "warning", message: "Eksemplar ini tidak sedang dipinjam." });
      return;
    }
    setReturnCopy(data.eksemplar);
  };

  const handleConfirmReturn = async () => {
    if (!returnCopy || isSubmittingReturn) return;
    setIsSubmittingReturn(true);
    setNotification(null);

    try {
      const res = await fetch("/api/v1/admin/sirkulasi/pengembalian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode_barcode: returnCopy.kode_barcode,
          kondisi: kondisiKembali,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotification({ type: "error", message: data?.detail || "Gagal memproses pengembalian." });
        return;
      }

      setNotification({
        type: "success",
        message:
          data.denda_nominal > 0
            ? `Pengembalian ${returnCopy.kode_barcode} dicatat. Denda keterlambatan: Rp${Number(data.denda_nominal).toLocaleString("id-ID")}.`
            : `Pengembalian ${returnCopy.kode_barcode} berhasil dicatat.`,
      });
      setReturnBarcode("");
      setReturnCopy(null);
      await loadSirkulasiData(wargaQuery);
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <ScanLine className="h-7 w-7 text-primary" />
          <span>Meja Sirkulasi</span>
        </h1>
      </div>

      {notification && (
        <div
          role="alert"
          className={`flex items-start justify-between gap-3 rounded-xl border p-4 text-xs font-medium ${
            notification.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900"
              : notification.type === "warning"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-900"
                : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          <span>{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-xs hover:opacity-70 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="peminjaman" className="text-xs font-semibold gap-1.5">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Peminjaman</span>
          </TabsTrigger>
          <TabsTrigger value="pengembalian" className="text-xs font-semibold gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Pengembalian &amp; Denda</span>
          </TabsTrigger>
          <TabsTrigger value="aktif" className="text-xs font-semibold gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            <span>Sirkulasi Aktif ({pinjamanAktif.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: PEMINJAMAN */}
        <TabsContent value="peminjaman" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Kolom Kiri: Cari Warga */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-heading">Identifikasi Warga</h2>

            <form onSubmit={handleSearchWarga} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={wargaQuery}
                  onChange={(e) => setWargaQuery(e.target.value)}
                  placeholder="Cari nama atau Nomor Induk..."
                  className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <Button type="submit" size="sm" className="text-xs">
                Cari
              </Button>
            </form>

            <div className="max-h-60 overflow-y-auto divide-y divide-border border border-border rounded-lg">
              {wargaList.map((w) => {
                const isSelected = selectedWarga?.id === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      setSelectedWarga(w);
                      setDurasiHari(w.reservasi_aktif?.durasi_hari ?? durasiStandarHari);
                      if (w.reservasi_aktif?.kode_barcode) {
                        setBarcodeInput(w.reservasi_aktif.kode_barcode);
                      }
                    }}
                    className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected ? "bg-primary-soft" : "hover:bg-muted/50"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-heading">{w.nama_lengkap}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {w.nomor_induk} · {w.keterangan_warga}
                      </div>
                    </div>
                    {w.status_blokir !== "normal" ? (
                      <Badge variant="destructive" className="text-[10px]">Diblokir</Badge>
                    ) : w.denda_aktif > 0 ? (
                      <Badge variant="destructive" className="text-[10px]">Denda</Badge>
                    ) : w.pinjaman_aktif_count > 0 ? (
                      <Badge variant="secondary" className="text-[10px]">Meminjam</Badge>
                    ) : w.reservasi_aktif?.status === "siap_diambil" ? (
                      <Badge className="bg-warning-bg text-warning-fg border-warning-fg/30 text-[10px]">
                        Siap Diambil
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-emerald-700 border-emerald-500/30 text-[10px]">
                        Layak
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>

            {selectedWarga && (
              <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-heading">{selectedWarga.nama_lengkap}</span>
                  {selectedWarga.status_blokir !== "normal" ||
                  selectedWarga.denda_aktif > 0 ||
                  selectedWarga.pinjaman_aktif_count > 0 ? (
                    <span className="text-destructive font-semibold flex items-center gap-1">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Tidak Memenuhi Syarat
                    </span>
                  ) : selectedWarga.reservasi_aktif ? (
                    <span className="text-warning-fg font-semibold flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {selectedWarga.reservasi_aktif.status === "siap_diambil"
                        ? "Pengajuan Siap Diambil"
                        : "Antrean Aktif"}
                    </span>
                  ) : (
                    <span className="text-success-fg font-semibold flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Memenuhi Syarat
                    </span>
                  )}
                </div>
                {selectedWarga.reservasi_aktif && (
                  <div className="rounded-md bg-warning-bg border border-warning-fg/20 p-2 text-[11px] text-warning-fg">
                    {selectedWarga.reservasi_aktif.status === "siap_diambil"
                      ? "Pengajuan aktif"
                      : "Antrean aktif"}
                    : <strong>{selectedWarga.reservasi_aktif.buku_judul}</strong> (
                    {selectedWarga.reservasi_aktif.kode_barcode || selectedWarga.reservasi_aktif.kode_reservasi})
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Kolom Kanan: Scan Eksemplar & Konfirmasi */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-heading">Scan Barcode Eksemplar</h2>

            <form onSubmit={handleScanBarcode} className="flex gap-2">
              <input
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="Masukkan barcode (mis. BK-1001)..."
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <Button type="submit" size="sm" className="text-xs">
                Verifikasi
              </Button>
            </form>

            {scannedCopy ? (
              <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-heading">{scannedCopy.judul}</div>
                    <div className="text-xs text-muted-foreground">
                      {scannedCopy.penulis} · {scannedCopy.kode_barcode} ({scannedCopy.lokasi_rak})
                    </div>
                  </div>
                  <Badge variant="outline" className="capitalize text-[11px]">
                    {scannedCopy.status}
                  </Badge>
                </div>

                {scannedCopy.reservasi_aktif && (
                  <div className="text-xs text-amber-700 bg-amber-500/10 p-2.5 rounded-md border border-amber-500/20">
                    Dialokasikan untuk: <strong>{scannedCopy.reservasi_aktif.nama_lengkap}</strong> (
                    {scannedCopy.reservasi_aktif.nomor_induk})
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <label htmlFor="durasi-hari" className="text-xs font-semibold text-foreground">
                    Durasi Pinjam (Hari)
                  </label>
                  <input
                    id="durasi-hari"
                    type="number"
                    min={1}
                    max={30}
                    value={durasiHari}
                    onChange={(e) => setDurasiHari(Math.max(1, Math.min(30, Number(e.target.value) || 7)))}
                    className="w-20 rounded-md border border-border bg-background px-2.5 py-1 text-xs text-center"
                  />
                </div>
                {scannedCopy.reservasi_aktif && (
                  <p className="text-[11px] text-muted-foreground">
                    Durasi yang diminta warga: {scannedCopy.reservasi_aktif.durasi_hari} hari.
                  </p>
                )}

                <Button
                  type="button"
                  disabled={!selectedWarga || isSubmittingLoan}
                  onClick={handleConfirmLoan}
                  className="w-full text-xs font-semibold gap-1.5"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isSubmittingLoan ? "Memproses..." : "Konfirmasi Peminjaman"}</span>
                </Button>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
                Belum ada eksemplar dimuat.
              </div>
            )}
          </div>
        </TabsContent>

        {/* TAB 2: PENGEMBALIAN */}
        <TabsContent value="pengembalian" className="rounded-xl border border-border bg-card p-5 space-y-4">
          <h2 className="text-sm font-bold text-heading">Pengembalian Buku</h2>

          <form onSubmit={handleScanReturn} className="flex gap-2 max-w-lg">
            <input
              type="text"
              value={returnBarcode}
              onChange={(e) => setReturnBarcode(e.target.value)}
              placeholder="Scan barcode eksemplar yang dikembalikan..."
              className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <Button type="submit" size="sm" className="text-xs">
              Cek Pinjaman
            </Button>
          </form>

          {returnCopy?.pinjaman_aktif && (
            <div className="rounded-lg border border-border p-4 space-y-4 max-w-lg bg-muted/20">
              <div>
                <div className="text-sm font-bold text-heading">{returnCopy.judul}</div>
                <div className="text-xs text-muted-foreground">
                  Barcode: {returnCopy.kode_barcode} · Peminjam:{" "}
                  <strong>{returnCopy.pinjaman_aktif.nama_lengkap}</strong> (
                  {returnCopy.pinjaman_aktif.nomor_induk})
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Jatuh tempo:{" "}
                  {new Date(returnCopy.pinjaman_aktif.tanggal_jatuh_tempo).toLocaleDateString("id-ID")}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="kondisi-kembali" className="text-xs font-semibold text-foreground">
                  Kondisi Fisik Buku
                </label>
                <select
                  id="kondisi-kembali"
                  value={kondisiKembali}
                  onChange={(e) => setKondisiKembali(e.target.value as "baik" | "rusak" | "hilang")}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                >
                  <option value="baik">Baik (Tersedia / Promosi Antrean)</option>
                  <option value="rusak">Rusak</option>
                  <option value="hilang">Hilang</option>
                </select>
              </div>

              <Button
                type="button"
                disabled={isSubmittingReturn}
                onClick={handleConfirmReturn}
                className="w-full text-xs font-semibold"
              >
                {isSubmittingReturn ? "Memproses..." : "Sahkan Pengembalian"}
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 3: SIRKULASI AKTIF */}
        <TabsContent value="aktif" className="rounded-xl border border-border bg-card p-4">
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
                <tr>
                  <th className="py-3 px-4">Barcode</th>
                  <th className="py-3 px-4">Peminjam</th>
                  <th className="py-3 px-4">Judul Buku</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pinjamanAktif.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">
                      Tidak ada pinjaman aktif.
                    </td>
                  </tr>
                ) : (
                  pinjamanAktif.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/40">
                      <td className="py-3 px-4 font-mono font-bold">{p.kode_barcode}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-heading">{p.nama_peminjam}</div>
                        <div className="text-[11px] text-muted-foreground">{p.nomor_induk}</div>
                      </td>
                      <td className="py-3 px-4">{p.judul_buku}</td>
                      <td className="py-3 px-4">
                        {new Date(p.tanggal_jatuh_tempo).toLocaleDateString("id-ID")}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={p.status === "terlambat" ? "destructive" : "outline"}>
                          {p.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function MejaSirkulasiPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-16 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
        </div>
      }
    >
      <MejaSirkulasiContent />
    </React.Suspense>
  );
}
