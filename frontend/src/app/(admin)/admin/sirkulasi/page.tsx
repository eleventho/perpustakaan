"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { DialogDetailBaris } from "@/components/admin/dialog-detail-baris";
import { DialogPenolakanReservasi } from "@/components/admin/dialog-penolakan-reservasi";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import { useHidReader } from "@/lib/use-hid-reader";
import { useReaderFeedback } from "@/lib/use-reader-feedback";
import { normalisasi_uid_rfid } from "@/lib/uid-rfid";
import { isBilikInventoryBarcode } from "@/lib/opname-validation";
import {
  ScanLine,
  Search,
  CheckCircle2,
  RotateCcw,
  BookOpen,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Eye,
  XCircle,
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
  pengguna_id: string;
  kode_pinjaman: string;
  status: string;
  nama_peminjam: string;
  nomor_induk: string;
  keterangan_warga: string;
  judul_buku: string;
  kode_barcode: string;
  tanggal_pinjam: string;
  tanggal_jatuh_tempo: string;
}

type HasilLookupEksemplar =
  | { ok: true; eksemplar: EksemplarScan }
  | { ok: false; code: string; detail: string };

function MejaSirkulasiContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "peminjaman";
  const wargaParam = searchParams.get("warga");
  const reservasiParam = searchParams.get("reservasi");
  const [activeTab, setActiveTab] = React.useState(initialTab);
  const deepLinkAppliedRef = React.useRef(false);

  const [wargaList, setWargaList] = React.useState<WargaSirkulasi[]>([]);
  const [pinjamanAktif, setPinjamanAktif] = React.useState<PinjamanAktifRow[]>([]);
  const [detailPinjaman, setDetailPinjaman] = React.useState<PinjamanAktifRow | null>(null);
  const [dialogTolakTerbuka, setDialogTolakTerbuka] = React.useState(false);
  const [notification, setNotification] = React.useState<{
    type: "success" | "error" | "warning";
    message: string;
  } | null>(null);
  const { report: reportReader, dialog: readerDialog } = useReaderFeedback();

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
  const [rfidReturnMember, setRfidReturnMember] = React.useState<{
    id: string;
    nama_lengkap: string;
    nomor_induk: string;
  } | null>(null);
  const [rfidReturnLoans, setRfidReturnLoans] = React.useState<PinjamanAktifRow[]>([]);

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
          message: "Pengajuan tidak memiliki QR Code eksemplar. Verifikasi eksemplar secara manual.",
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
          message: "Eksemplar tidak lagi cocok dengan pengajuan warga ini. Periksa QR Code sebelum melanjutkan.",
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

  const cariEksemplar = async (
    kodeBarcode: string
  ): Promise<HasilLookupEksemplar> => {
    try {
      const response = await fetch(
        `/api/v1/admin/sirkulasi?barcode=${encodeURIComponent(kodeBarcode)}`,
        { cache: "no-store" }
      );
      const body = (await response.json().catch(() => null)) as {
        code?: string;
        detail?: string;
        eksemplar?: EksemplarScan;
      } | null;
      if (!response.ok || !body?.eksemplar) {
        return {
          ok: false,
          code: body?.code || "COPY_NOT_FOUND",
          detail: body?.detail || "QR Code eksemplar tidak ditemukan.",
        };
      }
      return { ok: true, eksemplar: body.eksemplar };
    } catch (error) {
      console.error("Pemeriksaan QR Code eksemplar gagal:", error);
      return {
        ok: false,
        code: "NETWORK_ERROR",
        detail: "Gagal terhubung ke server untuk memeriksa QR Code.",
      };
    }
  };

  const handleSearchWarga = async (e: React.FormEvent) => {
    e.preventDefault();
    await loadSirkulasiData(wargaQuery);
  };

  const handleScanBarcode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    setNotification(null);
    setScannedCopy(null);

    const result = await cariEksemplar(barcodeInput.trim());
    if (!result.ok) {
      setScannedCopy(null);
      setNotification({ type: "error", message: result.detail });
      return;
    }
    setScannedCopy(result.eksemplar);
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

  const handleRejectApplication = async (alasan: string) => {
    const reservasi = selectedWarga?.reservasi_aktif;
    if (
      !selectedWarga ||
      !reservasi ||
      reservasi.status !== "siap_diambil" ||
      !scannedCopy ||
      scannedCopy.status !== "direservasi" ||
      scannedCopy.reservasi_aktif?.id !== reservasi.id ||
      scannedCopy.reservasi_aktif.pengguna_id !== selectedWarga.id
    ) {
      setNotification({
        type: "warning",
        message: "Pengajuan dan eksemplar tidak lagi cocok. Pilih warga dan scan ulang QR Code.",
      });
      return false;
    }

    try {
      const res = await fetch(`/api/v1/admin/reservasi/${reservasi.id}/batal-atau-tolak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ditolak", alasan }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setNotification({
          type: "error",
          message: data?.detail || "Pengajuan tidak dapat ditolak. Periksa status terbaru lalu coba lagi.",
        });
        return false;
      }

      setNotification({
        type: "success",
        message: `Pengajuan ${reservasi.kode_reservasi} untuk ${selectedWarga.nama_lengkap} berhasil ditolak.`,
      });
      setBarcodeInput("");
      setScannedCopy(null);
      setSelectedWarga(null);
      await loadSirkulasiData(wargaQuery);
      return true;
    } catch (error) {
      console.error("Penolakan pengajuan dari meja sirkulasi gagal:", error);
      setNotification({
        type: "error",
        message: "Gagal terhubung ke server saat menolak pengajuan.",
      });
      return false;
    }
  };

  const periksaBarcodePengembalian = async (
    kodeBarcode: string,
    penggunaIdYangDiharapkan?: string,
    tanpaNotifikasiInline = false
  ): Promise<HasilLookupEksemplar> => {
    if (!tanpaNotifikasiInline) setNotification(null);
    setReturnBarcode(kodeBarcode);
    setReturnCopy(null);
    const result = await cariEksemplar(kodeBarcode);
    if (!result.ok) {
      setReturnCopy(null);
      if (!tanpaNotifikasiInline) {
        setNotification({ type: "error", message: result.detail });
      }
      return result;
    }
    if (!result.eksemplar.pinjaman_aktif) {
      setReturnCopy(null);
      if (!tanpaNotifikasiInline) {
        setNotification({
          type: "warning",
          message: "Eksemplar ini tidak sedang dipinjam.",
        });
      }
      return {
        ok: false,
        code: "NO_ACTIVE_LOAN",
        detail: "Eksemplar ini tidak sedang dipinjam.",
      };
    }
    if (
      penggunaIdYangDiharapkan &&
      result.eksemplar.pinjaman_aktif.pengguna_id !== penggunaIdYangDiharapkan
    ) {
      const detailText =
        "Peminjam eksemplar sudah berubah. Pindai kartu warga dan QR Code kembali.";
      setReturnCopy(null);
      if (!tanpaNotifikasiInline) {
        setNotification({ type: "warning", message: detailText });
      }
      return {
        ok: false,
        code: "BORROWER_MISMATCH",
        detail: detailText,
      };
    }
    setReturnCopy(result.eksemplar);
    setRfidReturnMember(null);
    setRfidReturnLoans([]);
    return result;
  };

  const handleScanReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnBarcode.trim()) return;
    await periksaBarcodePengembalian(returnBarcode.trim());
  };

  const prosesPembacaan = async (nilai: string) => {
    if (activeTab !== "peminjaman" && activeTab !== "pengembalian") return;
    if (
      (activeTab === "peminjaman" && isSubmittingLoan) ||
      (activeTab === "pengembalian" && isSubmittingReturn)
    ) {
      reportReader("Tunggu transaksi yang sedang diproses selesai.", "warning", {
        title: "Reader belum diproses",
        reader: normalisasi_uid_rfid(nilai) ? "RFID" : "QR Code",
        value: nilai,
        status: "Transaksi sedang berlangsung",
        detail: "Pindai kembali setelah konfirmasi selesai.",
      });
      return;
    }
    setNotification(null);
    const uidRfid = normalisasi_uid_rfid(nilai);
    if (uidRfid) {
      if (activeTab === "pengembalian") {
        setRfidReturnMember(null);
        setRfidReturnLoans([]);
        setReturnCopy(null);
      } else {
        setSelectedWarga(null);
        setScannedCopy(null);
        setBarcodeInput("");
      }
      try {
        const response = await fetch(
          `/api/v1/admin/sirkulasi?uid_rfid=${encodeURIComponent(uidRfid)}`,
          { cache: "no-store" }
        );
        const body = (await response.json().catch(() => null)) as {
          code?: string;
          detail?: string;
          warga?: WargaSirkulasi[];
          pinjaman_aktif?: PinjamanAktifRow[];
        } | null;
        if (!response.ok || !body) {
          const detailText =
            body?.detail || "Kartu RFID tidak terdaftar pada data warga.";
          reportReader(detailText, "error", {
            title: "Kartu tidak terdaftar",
            reader: "RFID",
            value: nilai,
            status: body?.code || "Tidak ditemukan",
            detail: detailText,
          });
          return;
        }

        const warga = body.warga?.[0];
        if (!warga) {
          const detailText = "Data warga untuk kartu RFID tidak ditemukan.";
          reportReader(detailText, "error", {
            title: "Warga tidak ditemukan",
            reader: "RFID",
            value: nilai,
            status: "Tidak ditemukan",
            detail: detailText,
          });
          return;
        }

        if (activeTab === "pengembalian") {
          const pinjamanWarga = (body.pinjaman_aktif ?? []).filter(
            (pinjaman) => pinjaman.pengguna_id === warga.id
          );
          setRfidReturnMember({
            id: warga.id,
            nama_lengkap: warga.nama_lengkap,
            nomor_induk: warga.nomor_induk,
          });
          setRfidReturnLoans(pinjamanWarga);
          setReturnCopy(null);

          if (pinjamanWarga.length === 0) {
            const detailText = `${warga.nama_lengkap} tidak memiliki pinjaman aktif.`;
            reportReader(detailText, "warning", {
              title: "Tidak ada pinjaman aktif",
              reader: "RFID",
              value: nilai,
              status: "Tidak memiliki pinjaman",
              detail: `${warga.nama_lengkap} (${warga.nomor_induk})`,
            });
            return;
          }

          if (pinjamanWarga.length === 1) {
            const pinjaman = pinjamanWarga[0];
            const result = await periksaBarcodePengembalian(
              pinjaman.kode_barcode,
              warga.id,
              true
            );
            if (!result.ok) {
              reportReader(result.detail, "error", {
                title: "Pinjaman tidak dapat dimuat",
                reader: "RFID",
                value: nilai,
                status: result.code,
                detail: result.detail,
              });
              return;
            }
            reportReader(
              `Pinjaman ${pinjaman.kode_barcode} milik ${warga.nama_lengkap} dimuat. Periksa kondisi lalu konfirmasi.`,
              "success",
              {
                title: "Pinjaman ditemukan",
                reader: "RFID",
                value: nilai,
                status: "Satu pinjaman aktif",
                detail: `${pinjaman.judul_buku} (${pinjaman.kode_barcode})`,
              }
            );
            return;
          }

          const detailText = `${warga.nama_lengkap} memiliki ${pinjamanWarga.length} pinjaman aktif. Pilih eksemplar yang akan dikembalikan.`;
          reportReader(detailText, "success", {
            title: "Pinjaman aktif ditemukan",
            reader: "RFID",
            value: nilai,
            status: `${pinjamanWarga.length} pinjaman aktif`,
            detail: `${warga.nama_lengkap} (${warga.nomor_induk})`,
          });
          return;
        }

        setSelectedWarga(warga);
        setScannedCopy(null);
        setBarcodeInput("");
        setDurasiHari(
          warga.reservasi_aktif?.durasi_hari ?? durasiStandarHari
        );

        const alasanTidakLayak =
          warga.status_blokir !== "normal"
            ? "Akun warga sedang diblokir."
            : warga.denda_aktif > 0
              ? "Warga memiliki denda yang belum lunas."
              : warga.pinjaman_aktif_count > 0
                ? "Warga masih memiliki pinjaman aktif."
                : null;
        if (alasanTidakLayak) {
          reportReader(
            `${warga.nama_lengkap} ditemukan, tetapi belum layak meminjam.`,
            "warning",
            {
              title: "Warga belum layak meminjam",
              reader: "RFID",
              value: nilai,
              status: "Tidak layak",
              detail: alasanTidakLayak,
            }
          );
          return;
        }

        const reservasi = warga.reservasi_aktif;
        if (reservasi?.status === "siap_diambil" && reservasi.kode_barcode) {
          setBarcodeInput(reservasi.kode_barcode);
          const result = await cariEksemplar(reservasi.kode_barcode);
          if (!result.ok) {
            reportReader(result.detail, "error", {
              title: "Eksemplar pengajuan gagal dimuat",
              reader: "RFID",
              value: nilai,
              status: result.code,
              detail: result.detail,
            });
            return;
          }
          if (
            result.eksemplar.status !== "direservasi" ||
            result.eksemplar.reservasi_aktif?.id !== reservasi.id ||
            result.eksemplar.reservasi_aktif.pengguna_id !== warga.id
          ) {
            const detailText =
              "Eksemplar tidak lagi cocok dengan pengajuan warga. Periksa QR Code sebelum melanjutkan.";
            reportReader(detailText, "warning", {
              title: "Eksemplar tidak cocok",
              reader: "RFID",
              value: nilai,
              status: "Pengajuan tidak cocok",
              detail: detailText,
            });
            return;
          }
          setScannedCopy(result.eksemplar);
          setDurasiHari(reservasi.durasi_hari);
          const message = `${warga.nama_lengkap} layak meminjam. Eksemplar dan durasi pengajuan dimuat.`;
          reportReader(message, "success", {
            title: "Warga dan pengajuan cocok",
            reader: "RFID",
            value: nilai,
            status: "Layak; pengajuan siap diambil",
            detail: `${reservasi.buku_judul} (${reservasi.kode_barcode}), ${reservasi.durasi_hari} hari`,
          });
          return;
        }

        const message =
          reservasi?.status === "menunggu"
            ? `${warga.nama_lengkap} ditemukan, tetapi pengajuannya belum siap diambil.`
            : `${warga.nama_lengkap} ditemukan dan layak meminjam. Pindai atau masukkan QR Code eksemplar.`;
        reportReader(
          message,
          reservasi?.status === "menunggu" ? "warning" : "success",
          {
            title:
              reservasi?.status === "menunggu"
                ? "Pengajuan belum siap"
                : "Warga layak meminjam",
            reader: "RFID",
            value: nilai,
            status:
              reservasi?.status === "menunggu"
                ? "Menunggu alokasi eksemplar"
                : "Layak",
            detail: `${warga.nama_lengkap} (${warga.nomor_induk})`,
          }
        );
      } catch (error) {
        console.error("Pencarian warga melalui RFID gagal:", error);
        reportReader("Gagal menghubungi server untuk memeriksa kartu.", "error", {
          title: "Kartu gagal diproses",
          reader: "RFID",
          value: nilai,
          status: "Kesalahan koneksi",
          detail: "Periksa koneksi lalu pindai kartu kembali.",
        });
      }
      return;
    }

    if (!isBilikInventoryBarcode(nilai)) {
      reportReader("Format reader tidak dikenali.", "error", {
        title: "Format reader tidak dikenali",
        reader: "QR Code",
        value: nilai,
        status: "Format tidak didukung",
        detail: "Gunakan UID RFID warga atau QR Code eksemplar BILIK.",
      });
      return;
    }

    if (activeTab === "pengembalian") {
      const result = await periksaBarcodePengembalian(nilai, undefined, true);
      if (!result.ok) {
        reportReader(result.detail, "error", {
          title: "QR Code pengembalian gagal",
          reader: "QR Code",
          value: nilai,
          status: result.code,
          detail: result.detail,
        });
        return;
      }
      reportReader(
        `Pinjaman ${result.eksemplar.kode_barcode} dimuat. Periksa kondisi lalu konfirmasi pengembalian.`,
        "success",
        {
          title: "Pinjaman ditemukan",
          reader: "QR Code",
          value: nilai,
          status: "Dipinjam",
          detail: `${result.eksemplar.judul}, peminjam ${result.eksemplar.pinjaman_aktif?.nama_lengkap}`,
        }
      );
      return;
    }

    setBarcodeInput(nilai);
    setScannedCopy(null);
    const result = await cariEksemplar(nilai);
    if (!result.ok) {
      setScannedCopy(null);
      reportReader(result.detail, "error", {
        title: "QR Code eksemplar gagal",
        reader: "QR Code",
        value: nilai,
        status: result.code,
        detail: result.detail,
      });
      return;
    }

    setScannedCopy(result.eksemplar);
    const wargaTerpilih = selectedWarga;
    if (
      wargaTerpilih &&
      result.eksemplar.reservasi_aktif &&
      result.eksemplar.reservasi_aktif.pengguna_id !== wargaTerpilih.id
    ) {
      const detailText = "Eksemplar ini sedang dialokasikan kepada warga lain.";
      reportReader(detailText, "warning", {
        title: "Eksemplar dialokasikan untuk warga lain",
        reader: "QR Code",
        value: nilai,
        status: "Tidak cocok",
        detail: `${result.eksemplar.reservasi_aktif.nama_lengkap} (${result.eksemplar.reservasi_aktif.nomor_induk})`,
      });
      return;
    }

    const message = wargaTerpilih
      ? `Eksemplar ${result.eksemplar.kode_barcode} ditemukan untuk diperiksa.`
      : `Eksemplar ${result.eksemplar.kode_barcode} ditemukan. Pilih warga untuk melanjutkan.`;
    reportReader(message, wargaTerpilih ? "success" : "warning", {
      title: "Eksemplar ditemukan",
      reader: "QR Code",
      value: nilai,
      status: wargaTerpilih ? "Menunggu konfirmasi Admin" : "Warga belum dipilih",
      detail: `${result.eksemplar.judul} (${result.eksemplar.kode_barcode})`,
    });
  };

  useHidReader({
    enabled: activeTab === "peminjaman" || activeTab === "pengembalian",
    onRead: prosesPembacaan,
  });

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
      setRfidReturnMember(null);
      setRfidReturnLoans([]);
      await loadSirkulasiData(wargaQuery);
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  const pengajuanDapatDitolak = Boolean(
    selectedWarga?.reservasi_aktif?.status === "siap_diambil" &&
    scannedCopy?.status === "direservasi" &&
    scannedCopy.reservasi_aktif?.id === selectedWarga.reservasi_aktif.id &&
    scannedCopy.reservasi_aktif.pengguna_id === selectedWarga.id
  );
  const alasanWargaTidakLayak =
    selectedWarga?.status_blokir !== undefined &&
    selectedWarga.status_blokir !== "normal"
      ? "Akun warga sedang diblokir."
      : selectedWarga && selectedWarga.denda_aktif > 0
        ? "Warga memiliki denda yang belum lunas."
        : selectedWarga && selectedWarga.pinjaman_aktif_count > 0
          ? "Warga masih memiliki pinjaman aktif."
          : null;

  const detailPinjamanFields = detailPinjaman
    ? [
        { label: "Kode peminjaman", value: detailPinjaman.kode_pinjaman },
        { label: "Status", value: detailPinjaman.status },
        { label: "Warga", value: detailPinjaman.nama_peminjam },
        { label: "Nomor induk", value: detailPinjaman.nomor_induk },
        { label: "Keterangan warga", value: detailPinjaman.keterangan_warga },
        { label: "Judul buku", value: detailPinjaman.judul_buku },
        { label: "QR Code eksemplar", value: detailPinjaman.kode_barcode },
        { label: "Tanggal pinjam", value: new Date(detailPinjaman.tanggal_pinjam).toLocaleString("id-ID") },
        { label: "Jatuh tempo", value: new Date(detailPinjaman.tanggal_jatuh_tempo).toLocaleString("id-ID") },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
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
        <TabsList
          aria-label="Menu Meja Sirkulasi"
          className="h-auto w-full flex-none justify-start gap-1 overflow-x-auto rounded-none border-b border-border bg-transparent p-0"
        >
          <TabsTrigger
            value="peminjaman"
            className="relative min-h-11 flex-none gap-1.5 rounded-none bg-transparent px-3 py-2 text-xs font-semibold after:absolute after:inset-x-2 after:bottom-0 after:border-b-2 after:border-transparent after:content-[''] data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:after:border-primary"
          >
            <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="sm:hidden">Pinjam</span>
            <span className="hidden sm:inline">Peminjaman</span>
          </TabsTrigger>
          <TabsTrigger
            value="pengembalian"
            className="relative min-h-11 flex-none gap-1.5 rounded-none bg-transparent px-3 py-2 text-xs font-semibold after:absolute after:inset-x-2 after:bottom-0 after:border-b-2 after:border-transparent after:content-[''] data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:after:border-primary"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="sm:hidden">Kembali</span>
            <span className="hidden sm:inline">Pengembalian &amp; Denda</span>
          </TabsTrigger>
          <TabsTrigger
            value="aktif"
            className="relative min-h-11 flex-none gap-1.5 rounded-none bg-transparent px-3 py-2 text-xs font-semibold after:absolute after:inset-x-2 after:bottom-0 after:border-b-2 after:border-transparent after:content-[''] data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:after:border-primary"
          >
            <Clock aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="sm:hidden">Aktif</span>
            <span className="hidden sm:inline">Sirkulasi Aktif</span>
            <Badge variant="secondary" className="ml-1 min-w-5 px-1 text-[10px]">
              {pinjamanAktif.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: PEMINJAMAN */}
        <TabsContent value="peminjaman" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Kolom Kiri: Cari Warga */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 id="identifikasi-warga-sirkulasi" className="text-sm font-bold text-heading">
              Identifikasi Warga
            </h2>

            <search aria-label="Pencarian warga">
              <form
                onSubmit={handleSearchWarga}
                aria-labelledby="identifikasi-warga-sirkulasi"
                className="space-y-1.5"
              >
                <label
                  htmlFor="cari-warga-sirkulasi"
                  className="text-sm font-medium text-heading"
                >
                  Cari nama atau nomor induk
                </label>
                <div className="flex gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    <input
                      id="cari-warga-sirkulasi"
                      name="q"
                      type="search"
                      value={wargaQuery}
                      onChange={(e) => setWargaQuery(e.target.value)}
                      placeholder="Nama atau nomor induk"
                      autoComplete="off"
                      spellCheck={false}
                      className="min-h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-sm"
                    />
                  </div>
                  <Button type="submit" size="sm" className="text-xs">
                    Cari
                  </Button>
                </div>
              </form>
            </search>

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
                      setScannedCopy(null);
                      if (w.reservasi_aktif?.kode_barcode) {
                        setBarcodeInput(w.reservasi_aktif.kode_barcode);
                      } else {
                        setBarcodeInput("");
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
                      <Badge variant="outline" className="border-success-fg/30 text-success-fg text-[10px]">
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
            <h2
              id="eksemplar-peminjaman-sirkulasi"
              className="text-sm font-bold text-heading"
            >
              Eksemplar Peminjaman
            </h2>

            <form
              onSubmit={handleScanBarcode}
              aria-labelledby="eksemplar-peminjaman-sirkulasi"
              className="space-y-1.5"
            >
              <label
                htmlFor="barcode-peminjaman-sirkulasi"
                className="text-sm font-medium text-heading"
              >
                QR Code eksemplar
              </label>
              <div className="flex gap-2">
                <input
                  id="barcode-peminjaman-sirkulasi"
                  name="kode_barcode"
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Contoh: BK-1001"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-sm"
                />
                <Button type="submit" size="sm" className="text-xs">
                  Verifikasi
                </Button>
              </div>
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
                  <div className="rounded-md border border-warning-fg/20 bg-warning-bg p-2.5 text-xs text-warning-fg">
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
                  disabled={!selectedWarga || Boolean(alasanWargaTidakLayak) || isSubmittingLoan}
                  onClick={handleConfirmLoan}
                  className="w-full text-xs font-semibold gap-1.5"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isSubmittingLoan ? "Memproses..." : "Konfirmasi Peminjaman"}</span>
                </Button>
                {pengajuanDapatDitolak && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDialogTolakTerbuka(true)}
                    className="min-h-11 w-full gap-1.5 border-destructive bg-background text-xs font-semibold text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <XCircle aria-hidden="true" className="h-4 w-4" />
                    Tolak pengajuan
                  </Button>
                )}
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
          <h2 id="pengembalian-buku-sirkulasi" className="text-sm font-bold text-heading">
            Pengembalian Buku
          </h2>

          <search aria-label="Pencarian pinjaman berdasarkan QR Code">
            <form
              onSubmit={handleScanReturn}
              aria-labelledby="pengembalian-buku-sirkulasi"
              className="max-w-lg space-y-1.5"
            >
              <label
                htmlFor="barcode-pengembalian-sirkulasi"
                className="text-sm font-medium text-heading"
              >
                QR Code eksemplar
              </label>
              <div className="flex gap-2">
                <input
                  id="barcode-pengembalian-sirkulasi"
                  name="kode_barcode"
                  type="text"
                  value={returnBarcode}
                  onChange={(e) => setReturnBarcode(e.target.value)}
                  placeholder="Masukkan QR Code"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-sm"
                />
                <Button type="submit" size="sm" className="text-xs">
                  Cek Pinjaman
                </Button>
              </div>
            </form>
          </search>

          {rfidReturnMember && (
            <section
              aria-labelledby="daftar-pinjaman-rfid"
              className="max-w-2xl space-y-3 rounded-lg border border-border bg-muted/20 p-4"
            >
              <div>
                <h3 id="daftar-pinjaman-rfid" className="text-sm font-bold text-heading">
                  {rfidReturnMember.nama_lengkap}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {rfidReturnMember.nomor_induk} · {rfidReturnLoans.length} pinjaman aktif
                </p>
              </div>
              {rfidReturnLoans.length > 0 ? (
                <ul className="divide-y divide-border rounded-md border border-border">
                  {rfidReturnLoans.map((pinjaman) => (
                    <li key={pinjaman.id}>
                      <button
                        type="button"
                        onClick={() =>
                          void periksaBarcodePengembalian(
                            pinjaman.kode_barcode,
                            rfidReturnMember.id
                          )
                        }
                        className="min-h-11 w-full cursor-pointer px-3 py-2 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-muted/80"
                      >
                        <span className="block text-xs font-semibold text-heading">
                          {pinjaman.judul_buku}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">
                          {pinjaman.kode_barcode} · Jatuh tempo{" "}
                          {new Date(pinjaman.tanggal_jatuh_tempo).toLocaleDateString("id-ID")}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : rfidReturnLoans.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Warga ini tidak memiliki pinjaman aktif.
                </p>
              ) : null}
            </section>
          )}

          {returnCopy?.pinjaman_aktif && (
            <div className="rounded-lg border border-border p-4 space-y-4 max-w-lg bg-muted/20">
              <div>
                <div className="text-sm font-bold text-heading">{returnCopy.judul}</div>
                <div className="text-xs text-muted-foreground">
                  QR Code: {returnCopy.kode_barcode} · Peminjam:{" "}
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
          <div
            role="region"
            aria-label="Tabel sirkulasi aktif"
            tabIndex={0}
            className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">Pinjaman yang masih aktif atau terlambat</caption>
              <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
                <tr>
                  <th className="py-3 px-4">QR Code</th>
                  <th className="py-3 px-4">Peminjam</th>
                  <th className="py-3 px-4">Judul Buku</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pinjamanAktif.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-muted-foreground">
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
                      <td className="py-2 px-4 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setDetailPinjaman(p)}
                          className="min-h-11"
                        >
                          <Eye aria-hidden="true" className="mr-1.5 h-4 w-4" />
                          Lihat detail
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
      <DialogDetailBaris
        open={Boolean(detailPinjaman)}
        onOpenChange={(open) => {
          if (!open) setDetailPinjaman(null);
        }}
        title="Detail pinjaman aktif"
        description={detailPinjaman?.judul_buku}
        fields={detailPinjamanFields}
      />
      <DialogPenolakanReservasi
        open={dialogTolakTerbuka}
        onOpenChange={setDialogTolakTerbuka}
        jenis="pengajuan"
        jumlah={1}
        namaWarga={selectedWarga?.nama_lengkap}
        judulBuku={selectedWarga?.reservasi_aktif?.buku_judul}
        kode={selectedWarga?.reservasi_aktif?.kode_reservasi}
        onConfirm={handleRejectApplication}
      />
      {readerDialog}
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
