"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, MoreHorizontal, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRealtimeSync } from "@/lib/use-realtime-sync";
import { useHidReader } from "@/lib/use-hid-reader";
import { useReaderFeedback } from "@/lib/use-reader-feedback";
import { normalisasi_uid_rfid } from "@/lib/uid-rfid";

type StatusSesi = "aktif" | "selesai";
type StatusHadir = "hadir" | "tidak_hadir";
type Jabatan = "siswa" | "guru" | "staf";

interface Peserta {
  id: string;
  status: StatusHadir;
  buku_id: string | null;
  judul_buku: string | null;
  penulis_buku: string | null;
  halaman_dari: number | null;
  halaman_sampai: number | null;
  metode: "kiosk" | "mandiri" | null;
  waktu_input: string | null;
  pengguna: {
    id: string;
    nama_lengkap: string;
    nomor_induk: string;
    jabatan: Jabatan;
    kelas: string;
    jurusan: string;
  };
  penginput: { nama_lengkap: string } | null;
}

interface SesiDetail {
  id: string;
  slug: string;
  judul: string;
  status: StatusSesi;
  created_at: string;
  selesai_pada: string | null;
  pembuat: { nama_lengkap: string };
  peserta: Peserta[];
  ringkasan: { total: number; hadir: number; tidak_hadir: number };
}

interface BukuSaran {
  id: string;
  judul: string;
  penulis: string;
  cocok_barcode: string | null;
}

interface Props {
  slug: string;
  bukaAwal: boolean;
}

function ringkasanBacaan(data: unknown) {
  if (typeof data !== "object" || data === null) return "Tidak ada data bacaan.";
  const record = data as Record<string, unknown>;
  const judul = typeof record.judul_buku === "string" ? record.judul_buku : null;
  if (!judul) return "Catatan bacaan dikosongkan.";
  const awal = typeof record.halaman_dari === "number" ? record.halaman_dari : null;
  const akhir = typeof record.halaman_sampai === "number" ? record.halaman_sampai : null;
  const rentang = awal !== null && akhir !== null ? `, halaman ${awal} sampai ${akhir}` : "";
  return `${judul}${rentang}`;
}

function pesanDariRespons(body: unknown, fallback: string) {
  if (typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string") {
    return body.detail;
  }
  return fallback;
}

function adalahLabelBarcode(nilai: string) {
  return /^BK-[A-Z0-9]+(?:-[A-Z0-9]+)*$/i.test(nilai.trim());
}

function formatTanggal(value: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatWaktu(value: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

export default function LiterasiSesiClient({ slug, bukaAwal }: Props) {
  const router = useRouter();
  const [detail, setDetail] = React.useState<SesiDetail | null>(null);
  const [sudahBuka, setSudahBuka] = React.useState(bukaAwal);
  const [sedangMemuat, setSedangMemuat] = React.useState(false);
  const [galat, setGalat] = React.useState("");
  const [pinAwal, setPinAwal] = React.useState("");
  const [galatPin, setGalatPin] = React.useState("");
  const [pinNavigasi, setPinNavigasi] = React.useState("");
  const [tujuanNavigasi, setTujuanNavigasi] = React.useState("");
  const [galatNavigasi, setGalatNavigasi] = React.useState("");
  const [pinSelesai, setPinSelesai] = React.useState("");
  const [galatSelesai, setGalatSelesai] = React.useState("");
  const [dialogSelesai, setDialogSelesai] = React.useState(false);
  const [sedangSelesai, setSedangSelesai] = React.useState(false);
  const [pesertaAktif, setPesertaAktif] = React.useState<Peserta | null>(null);
  const [aksiForm, setAksiForm] = React.useState<"input" | "ubah">("input");
  const [judulBuku, setJudulBuku] = React.useState("");
  const [penulisBuku, setPenulisBuku] = React.useState("");
  const [bukuId, setBukuId] = React.useState<string | null>(null);
  const [dialogBacaanContainer, setDialogBacaanContainer] = React.useState<HTMLDivElement | null>(null);
  const [halamanDari, setHalamanDari] = React.useState("");
  const [halamanSampai, setHalamanSampai] = React.useState("");
  const [saranBuku, setSaranBuku] = React.useState<BukuSaran[]>([]);
  const [fokus_judul_buku, set_fokus_judul_buku] = React.useState(false);
  const [saran_buku_terbuka, set_saran_buku_terbuka] = React.useState(false);
  const [indeks_saran_buku_aktif, set_indeks_saran_buku_aktif] = React.useState(-1);
  const [buku_sedang_dicari, set_buku_sedang_dicari] = React.useState(false);
  const [galat_cari_buku, set_galat_cari_buku] = React.useState("");
  const id_daftar_saran_buku = React.useId();
  const [galatBacaan, setGalatBacaan] = React.useState("");
  const [sedangMenyimpanBacaan, setSedangMenyimpanBacaan] = React.useState(false);
  const [pesertaAudit, setPesertaAudit] = React.useState<Peserta | null>(null);
  const [pesertaHapus, setPesertaHapus] = React.useState<Peserta | null>(null);
  const [sedangMenghapusBacaan, setSedangMenghapusBacaan] = React.useState(false);
  const [sedangMemuatAudit, setSedangMemuatAudit] = React.useState(false);
  const [riwayatAudit, setRiwayatAudit] = React.useState<Array<{
    id: string;
    aksi: string;
    metode: "kiosk" | "mandiri" | null;
    data_sebelum: unknown;
    data_sesudah: unknown;
    created_at: string;
    pengubah: { nama_lengkap: string };
  }>>([]);
  const [galatAudit, setGalatAudit] = React.useState("");
  const [cari, setCari] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState<"semua" | StatusHadir>("semua");
  const [filterJabatan, setFilterJabatan] = React.useState<"semua" | Jabatan>("semua");
  const [nomorKartu, setNomorKartu] = React.useState("");
  const [galatKartu, setGalatKartu] = React.useState("");
  const [sedangCariKartu, setSedangCariKartu] = React.useState(false);
  const { report: reportReader, dialog: readerDialog } = useReaderFeedback();
  const pilihan_saran_buku = saranBuku.slice(0, 5);
  const daftar_saran_buku_terbuka =
    saran_buku_terbuka && fokus_judul_buku && judulBuku.trim().length >= 2 && !bukuId;

  const muatDetail = React.useCallback(async () => {
    setSedangMemuat(true);
    setGalat("");
    try {
      const response = await fetch(`/api/v1/admin/literasi/${encodeURIComponent(slug)}`, { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (response.status === 403 && body?.code === "KODE_AKSES_DIPERLUKAN") {
        setDetail(null);
        setSudahBuka(false);
        return;
      }
      if (!response.ok) throw new Error(pesanDariRespons(body, "Gagal memuat detail sesi."));
      setDetail(body.data as SesiDetail);
      setSudahBuka(true);
    } catch (error) {
      setGalat(error instanceof Error ? error.message : "Gagal memuat detail sesi.");
    } finally {
      setSedangMemuat(false);
    }
  }, [slug]);

  React.useEffect(() => {
    let timer: number | undefined;
    if (bukaAwal) {
      timer = window.setTimeout(() => void muatDetail(), 0);
      router.replace(`/admin/literasi/${encodeURIComponent(slug)}`);
      return () => {
        if (timer !== undefined) window.clearTimeout(timer);
      };
    }
    let batal = false;
    const cekStatusArsip = async () => {
      try {
        const response = await fetch(`/api/v1/admin/literasi/${encodeURIComponent(slug)}`, { cache: "no-store" });
        const body = await response.json().catch(() => null);
        if (batal) return;
        if (response.ok && body.data?.status === "selesai") {
          setDetail(body.data as SesiDetail);
          setSudahBuka(true);
        }
      } catch {
        if (!batal) setGalat("Gagal memeriksa status sesi.");
      }
    };
    void cekStatusArsip();
    return () => { batal = true; };
  }, [bukaAwal, muatDetail, router, slug]);

  useRealtimeSync({
    enabled: sudahBuka,
    konteks: "admin",
    topics: ["literasi"],
    onSync: muatDetail,
  });

  React.useEffect(() => {
    if (!sudahBuka || detail?.status !== "aktif") return;
    const handleNavigation = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      const href = anchor.href;
      if (new URL(href).pathname === window.location.pathname) return;
      event.preventDefault();
      setTujuanNavigasi(href);
      setPinNavigasi("");
      setGalatNavigasi("");
    };
    document.addEventListener("click", handleNavigation, true);
    return () => document.removeEventListener("click", handleNavigation, true);
  }, [detail?.status, sudahBuka]);

  React.useEffect(() => {
    const term = judulBuku.trim();
    if (!pesertaAktif || term.length < 2 || bukuId || !fokus_judul_buku) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      set_buku_sedang_dicari(true);
      set_galat_cari_buku("");
      set_saran_buku_terbuka(true);
      try {
        const response = await fetch(`/api/v1/admin/literasi/buku?q=${encodeURIComponent(term)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const body = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) throw new Error(pesanDariRespons(body, "Gagal mencari buku."));
        const data = Array.isArray(body.data) ? body.data as BukuSaran[] : [];
        const barcodeMatch = data.find(
          (buku) => buku.cocok_barcode?.toLocaleUpperCase("id-ID") === term.toLocaleUpperCase("id-ID")
        );
        if (barcodeMatch) {
          setBukuId(barcodeMatch.id);
          setJudulBuku(barcodeMatch.judul);
          setPenulisBuku(barcodeMatch.penulis);
          setSaranBuku([]);
          set_saran_buku_terbuka(false);
        } else if (adalahLabelBarcode(term)) {
          setSaranBuku([]);
          set_galat_cari_buku(`Label buku ${term} tidak ditemukan. Periksa kode atau ketik judul buku.`);
          set_saran_buku_terbuka(true);
        } else {
          setSaranBuku(data);
          set_indeks_saran_buku_aktif(-1);
          set_saran_buku_terbuka(true);
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          set_galat_cari_buku(error instanceof Error ? error.message : "Gagal mencari buku.");
          setSaranBuku([]);
          set_saran_buku_terbuka(true);
        }
      } finally {
        if (!controller.signal.aborted) set_buku_sedang_dicari(false);
      }
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [judulBuku, pesertaAktif, bukuId, fokus_judul_buku]);

  const verifikasiPin = async (nilai: string, aksi: "buka" | "keluar" = "buka") => {
    const response = await fetch(`/api/v1/admin/literasi/${encodeURIComponent(slug)}/pin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: nilai, aksi }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(pesanDariRespons(body, "PIN tidak cocok."));
  };

  const bukaSesi = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalatPin("");
    try {
      await verifikasiPin(pinAwal);
      setPinAwal("");
      await muatDetail();
    } catch (error) {
      setGalatPin(error instanceof Error ? error.message : "PIN tidak cocok.");
    }
  };

  const bukaNavigasi = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalatNavigasi("");
    try {
      await verifikasiPin(pinNavigasi, "keluar");
      window.location.assign(tujuanNavigasi);
    } catch (error) {
      setGalatNavigasi(error instanceof Error ? error.message : "PIN tidak cocok.");
    }
  };

  const pilihBuku = React.useCallback((buku: BukuSaran) => {
    setBukuId(buku.id);
    setJudulBuku(buku.judul);
    setPenulisBuku(buku.penulis);
    setSaranBuku([]);
    set_saran_buku_terbuka(false);
    set_indeks_saran_buku_aktif(-1);
  }, []);

  const selesaikanSesi = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalatSelesai("");
    setSedangSelesai(true);
    try {
      const response = await fetch(`/api/v1/admin/literasi/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "selesaikan", pin: pinSelesai }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(pesanDariRespons(body, "Sesi gagal diselesaikan."));
      setDialogSelesai(false);
      setPinSelesai("");
      await muatDetail();
    } catch (error) {
      setGalatSelesai(error instanceof Error ? error.message : "Sesi gagal diselesaikan.");
    } finally {
      setSedangSelesai(false);
    }
  };

  const bukaFormBacaan = React.useCallback((peserta: Peserta, aksi: "input" | "ubah") => {
    setPesertaAktif(peserta);
    setAksiForm(aksi);
    setBukuId(peserta.buku_id);
    setJudulBuku(peserta.judul_buku ?? "");
    setPenulisBuku(peserta.penulis_buku ?? "");
    setHalamanDari(peserta.halaman_dari?.toString() ?? "");
    setHalamanSampai(peserta.halaman_sampai?.toString() ?? "");
    setGalatBacaan("");
    setSaranBuku([]);
    set_fokus_judul_buku(false);
    set_saran_buku_terbuka(false);
    set_indeks_saran_buku_aktif(-1);
    set_buku_sedang_dicari(false);
    set_galat_cari_buku("");
  }, []);

  const simpanBacaan = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pesertaAktif || !detail) return;
    setGalatBacaan("");
    setSedangMenyimpanBacaan(true);
    try {
      const dari = Number(halamanDari);
      const sampai = Number(halamanSampai);
      if (!Number.isInteger(dari) || !Number.isInteger(sampai) || dari < 1 || sampai < dari) {
        throw new Error("Rentang halaman harus berupa angka positif dan halaman akhir tidak boleh lebih kecil.");
      }
      const response = await fetch(`/api/v1/admin/literasi/${encodeURIComponent(slug)}/peserta`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aksi: aksiForm,
          peserta_id: pesertaAktif.id,
          buku_id: bukuId,
          judul_buku: judulBuku.trim(),
          penulis_buku: penulisBuku.trim() || null,
          halaman_dari: dari,
          halaman_sampai: sampai,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(pesanDariRespons(body, "Bacaan gagal disimpan."));
      setPesertaAktif(null);
      await muatDetail();
    } catch (error) {
      setGalatBacaan(error instanceof Error ? error.message : "Bacaan gagal disimpan.");
    } finally {
      setSedangMenyimpanBacaan(false);
    }
  };

  const hapusBacaan = async (peserta: Peserta) => {
    setSedangMenghapusBacaan(true);
    const response = await fetch(`/api/v1/admin/literasi/${encodeURIComponent(slug)}/peserta`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aksi: "hapus", peserta_id: peserta.id }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(pesanDariRespons(body, "Bacaan gagal dihapus."));
    try {
      await muatDetail();
    } finally {
      setSedangMenghapusBacaan(false);
    }
  };

  const bukaAudit = async (peserta: Peserta) => {
    setPesertaAudit(peserta);
    setGalatAudit("");
    setRiwayatAudit([]);
    setSedangMemuatAudit(true);
    try {
      const response = await fetch(
        `/api/v1/admin/literasi/${encodeURIComponent(slug)}/peserta/${encodeURIComponent(peserta.id)}`,
        { cache: "no-store" }
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(pesanDariRespons(body, "Gagal memuat jejak perubahan."));
      setRiwayatAudit(body.data.riwayat);
    } catch (error) {
      setGalatAudit(error instanceof Error ? error.message : "Gagal memuat jejak perubahan.");
    } finally {
      setSedangMemuatAudit(false);
    }
  };

  const cariKartu = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nomor = nomorKartu.trim().toLowerCase();
    if (!nomor) {
      setGalatKartu("Masukkan nomor induk warga.");
      return;
    }
    setGalatKartu("");
    setSedangCariKartu(true);
    try {
      const response = await fetch(
        `/api/v1/admin/literasi/${encodeURIComponent(slug)}/peserta?nomor_induk=${encodeURIComponent(nomor)}`,
        { cache: "no-store" }
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(pesanDariRespons(body, "Gagal memeriksa kartu warga."));
      const peserta = body.data as Peserta;
      setNomorKartu("");
      bukaFormBacaan(peserta, peserta.status === "hadir" ? "ubah" : "input");
    } catch (error) {
      setGalatKartu(error instanceof Error ? error.message : "Gagal memeriksa kartu warga.");
    } finally {
      setSedangCariKartu(false);
    }
  };

  const prosesPembacaan = React.useCallback(async (nilai: string) => {
    const uid = normalisasi_uid_rfid(nilai);
    if (uid) {
      if (detail?.status !== "aktif" || !sudahBuka) {
        reportReader("Sesi literasi tidak sedang aktif.", "warning", {
          title: "Pembacaan kartu tidak diproses",
          reader: "RFID",
          value: nilai,
          status: "Sesi tidak aktif",
          detail: "Buka sesi literasi yang aktif sebelum memindai kartu peserta.",
        });
        return;
      }
      if (pesertaAktif) {
        reportReader(
          "Selesaikan atau tutup catatan bacaan sebelum memindai peserta lain.",
          "warning",
          {
            title: "Catatan bacaan masih terbuka",
            reader: "RFID",
            value: nilai,
            status: "Belum dapat diproses",
            detail:
              "Simpan atau tutup formulir bacaan yang sedang dibuka, lalu pindai kartu peserta berikutnya.",
          }
        );
        return;
      }

      try {
        const response = await fetch(
          `/api/v1/admin/literasi/${encodeURIComponent(slug)}/peserta?uid_rfid=${encodeURIComponent(uid)}`,
          { cache: "no-store" }
        );
        const body = (await response.json().catch(() => null)) as {
          data?: Peserta;
          code?: string;
          detail?: string;
        } | null;
        if (!response.ok || !body?.data) {
          const detailText =
            body?.detail || "Kartu RFID tidak cocok dengan peserta sesi ini.";
          reportReader(detailText, "error", {
            title: "Peserta tidak ditemukan",
            reader: "RFID",
            value: nilai,
            status: body?.code || "Tidak terdaftar pada sesi",
            detail: detailText,
          });
          return;
        }

        const peserta = body.data;
        bukaFormBacaan(
          peserta,
          peserta.status === "hadir" ? "ubah" : "input"
        );
        reportReader(
          `Peserta ${peserta.pengguna.nama_lengkap} ditemukan. Lengkapi catatan bacaannya.`,
          "success",
          {
            title: "Peserta ditemukan",
            reader: "RFID",
            value: nilai,
            status: "Terdaftar pada sesi",
            detail: `${peserta.pengguna.nama_lengkap} (${peserta.pengguna.nomor_induk})`,
          }
        );
      } catch (error) {
        console.error("Pencarian peserta melalui RFID gagal:", error);
        reportReader("Gagal menghubungi server untuk memeriksa kartu.", "error", {
          title: "Kartu gagal diproses",
          reader: "RFID",
          value: nilai,
          status: "Kesalahan koneksi",
          detail: "Periksa koneksi lalu pindai kartu peserta kembali.",
        });
      }
      return;
    }

    const barcode = nilai.trim().toUpperCase();
    if (adalahLabelBarcode(barcode)) {
      if (!pesertaAktif) {
        reportReader("Pindai kartu peserta sebelum QR Code buku.", "warning", {
          title: "Belum ada peserta aktif",
          reader: "QR Code",
          value: nilai,
          status: "Belum diproses",
          detail: "QR Code buku memerlukan peserta yang sedang dicatat bacaannya.",
        });
        return;
      }
      try {
        const response = await fetch(
          `/api/v1/admin/literasi/buku?q=${encodeURIComponent(barcode)}`,
          { cache: "no-store" }
        );
        const body = (await response.json().catch(() => null)) as {
          data?: BukuSaran[];
          detail?: string;
        } | null;
        const buku = body?.data?.find(
          (item) => item.cocok_barcode?.toUpperCase() === barcode
        );
        if (!response.ok || !buku) {
          const detailText =
            body?.detail || `QR Code buku ${nilai} tidak ditemukan di katalog.`;
          reportReader(detailText, "error", {
            title: "Buku tidak ditemukan",
            reader: "QR Code",
            value: nilai,
            status: "QR Code tidak cocok",
            detail: detailText,
          });
          return;
        }

        pilihBuku(buku);
        reportReader(`Buku ${buku.judul} ditemukan.`, "success", {
          title: "Buku ditemukan",
          reader: "QR Code",
          value: nilai,
          status: "Cocok dengan katalog",
          detail: `${buku.judul}, ${buku.penulis}`,
        });
      } catch (error) {
        console.error("Pencarian buku melalui QR Code gagal:", error);
        reportReader("Gagal menghubungi katalog buku.", "error", {
          title: "QR Code buku gagal diproses",
          reader: "QR Code",
          value: nilai,
          status: "Kesalahan koneksi",
          detail: "Periksa koneksi lalu pindai QR Code buku kembali.",
        });
      }
      return;
    }

    reportReader("Format kartu atau QR Code tidak dikenali.", "error", {
      title: "Format reader tidak dikenali",
      reader: "RFID",
      value: nilai,
      status: "Format tidak didukung",
      detail: "Pembaca menerima UID RFID atau label QR Code BILIK (BK-...).",
    });
  }, [
    detail?.status,
    pesertaAktif,
    pilihBuku,
    reportReader,
    sudahBuka,
    bukaFormBacaan,
    slug,
  ]);

  useHidReader({
    enabled: sudahBuka && detail?.status === "aktif",
    onRead: prosesPembacaan,
  });

  const hasilCari = React.useMemo(() => {
    const term = cari.trim().toLocaleLowerCase("id-ID");
    return (detail?.peserta ?? []).filter((peserta) => {
      if (filterStatus !== "semua" && peserta.status !== filterStatus) return false;
      if (filterJabatan !== "semua" && peserta.pengguna.jabatan !== filterJabatan) return false;
      if (!term) return true;
      return [
        peserta.pengguna.nama_lengkap,
        peserta.pengguna.nomor_induk,
        peserta.judul_buku ?? "",
      ].some((nilai) => nilai.toLocaleLowerCase("id-ID").includes(term));
    });
  }, [cari, detail?.peserta, filterJabatan, filterStatus]);

  if (!sudahBuka) {
    return (
      <main className="mx-auto max-w-md space-y-5 rounded-xl border border-border bg-card p-5 shadow-xs sm:p-7">
        <div>
          <h1 className="text-xl font-bold text-heading">Masukkan PIN sesi</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            PIN diperlukan untuk membuka sesi Pekan Literasi yang masih aktif.
          </p>
        </div>
        <form aria-label="Buka sesi Pekan Literasi" onSubmit={bukaSesi} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="pin-buka-sesi" className="text-sm font-medium text-heading">Kode keamanan (PIN)</label>
            <input
              id="pin-buka-sesi"
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              pattern="[0-9]{4,12}"
              minLength={4}
              maxLength={12}
              required
              value={pinAwal}
              onChange={(event) => setPinAwal(event.target.value.replace(/\D/g, "").slice(0, 12))}
              aria-describedby={galatPin ? "pin-buka-error" : undefined}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>
          {galatPin && <p id="pin-buka-error" role="alert" className="text-sm text-destructive">{galatPin}</p>}
          {galat && <p role="alert" className="text-sm text-destructive">{galat}</p>}
          <Button type="submit" loading={sedangMemuat} loadingText="Memeriksa PIN..." className="w-full">
            Buka sesi
          </Button>
          <Button asChild type="button" variant="outline" className="w-full">
            <Link href="/admin/literasi">Kembali ke daftar sesi</Link>
          </Button>
        </form>
      </main>
    );
  }

  if (sedangMemuat && !detail) {
    return <p role="status" className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">Memuat detail sesi...</p>;
  }
  if (galat && !detail) {
    return (
      <div role="alert" className="space-y-4 rounded-lg border border-destructive/40 bg-card p-6 text-sm text-destructive">
        <p>{galat}</p>
        <Button type="button" variant="outline" onClick={muatDetail}>Coba lagi</Button>
      </div>
    );
  }
  if (!detail) return null;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {detail.status === "selesai" && (
            <Link
              href="/admin/literasi"
              className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-muted-foreground hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Kembali ke daftar sesi
            </Link>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="min-w-0 wrap-break-word text-2xl font-bold tracking-tight text-heading sm:text-3xl">{detail.judul}</h1>
            <span className={`inline-flex min-h-7 items-center rounded-md border px-2.5 text-xs font-semibold ${
              detail.status === "aktif"
                ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                : "border-border bg-muted text-muted-foreground"
            }`}>
              {detail.status === "aktif" ? "Aktif" : "Selesai"}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Dibuat {formatTanggal(detail.created_at)} oleh {detail.pembuat.nama_lengkap}
          </p>
        </div>
        {detail.status === "aktif" && (
          <Button type="button" variant="default" onClick={() => setDialogSelesai(true)}>
            Selesaikan sesi
          </Button>
        )}
      </header>

      {galat && <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">{galat}</div>}

      <section aria-label="Ringkasan kehadiran" className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Hadir</p>
          <p className="mt-1 text-2xl font-bold text-heading">{detail.ringkasan.hadir}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Tidak hadir</p>
          <p className="mt-1 text-2xl font-bold text-heading">{detail.ringkasan.tidak_hadir}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Total warga</p>
          <p className="mt-1 text-2xl font-bold text-heading">{detail.ringkasan.total}</p>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(12rem,1.3fr)_minmax(12rem,1fr)_12rem_12rem]">
          <div className="space-y-1.5">
            <label htmlFor="cari-peserta-literasi" className="text-sm font-medium text-heading">Cari warga atau judul buku</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="cari-peserta-literasi"
                type="search"
                value={cari}
                onChange={(event) => setCari(event.target.value)}
                className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </div>
          {detail.status === "aktif" && (
            <form onSubmit={cariKartu} className="min-w-0 space-y-1.5">
              <label htmlFor="nomor-kartu-literasi" className="text-sm font-medium text-heading">Input manual nomor induk</label>
              <div className="flex gap-2">
                <input
                  id="nomor-kartu-literasi"
                  name="nomor_induk"
                  value={nomorKartu}
                  onChange={(event) => {
                    setNomorKartu(event.target.value);
                    setGalatKartu("");
                  }}
                  aria-describedby={galatKartu ? "nomor-kartu-error" : undefined}
                  aria-invalid={Boolean(galatKartu)}
                  placeholder="Masukkan nomor induk warga"
                  autoComplete="off"
                  className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
                <Button type="submit" variant="outline" className="min-h-11 shrink-0" disabled={sedangCariKartu}>
                  {sedangCariKartu ? "Memeriksa..." : "Cocokkan"}
                </Button>
              </div>
              {galatKartu && <p id="nomor-kartu-error" role="alert" className="text-sm text-destructive">{galatKartu}</p>}
            </form>
          )}
          <div className="space-y-1.5">
            <label htmlFor="filter-status-literasi" className="text-sm font-medium text-heading">Status</label>
            <select
              id="filter-status-literasi"
              value={filterStatus}
              onChange={(event) => setFilterStatus(event.target.value as typeof filterStatus)}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="semua">Semua status</option>
              <option value="hadir">Hadir</option>
              <option value="tidak_hadir">Tidak hadir</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="filter-jabatan-literasi" className="text-sm font-medium text-heading">Jabatan</label>
            <select
              id="filter-jabatan-literasi"
              value={filterJabatan}
              onChange={(event) => setFilterJabatan(event.target.value as typeof filterJabatan)}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="semua">Semua jabatan</option>
              <option value="siswa">Siswa</option>
              <option value="guru">Guru</option>
              <option value="staf">Staf</option>
            </select>
          </div>
        </div>

        <div role="region" aria-label="Daftar warga sesi Pekan Literasi" tabIndex={0} className="max-w-full overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <table className="w-full min-w-275 border-collapse text-left text-xs">
            <caption className="sr-only">Kehadiran dan bacaan warga pada sesi {detail.judul}</caption>
            <thead className="bg-muted/70 font-semibold text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-3">Pembaca</th>
                <th scope="col" className="px-3 py-3">Jabatan</th>
                <th scope="col" className="px-3 py-3">Judul buku</th>
                <th scope="col" className="px-3 py-3">Halaman</th>
                <th scope="col" className="px-3 py-3">Metode input</th>
                <th scope="col" className="px-3 py-3">Waktu input</th>
                <th scope="col" className="px-3 py-3">Status</th>
                <th scope="col" className="px-3 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sedangMemuat ? (
                <tr><td colSpan={8} role="status" className="px-3 py-10 text-center text-muted-foreground">Memuat daftar warga...</td></tr>
              ) : hasilCari.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-12 text-center">
                    <Users className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
                    <p className="font-semibold text-heading">{detail.peserta.length === 0 ? "Belum ada peserta pada sesi ini" : "Tidak ada warga yang cocok"}</p>
                    <p className="mt-1 text-muted-foreground">{detail.peserta.length === 0 ? "Warga aktif akan tercatat saat sesi dibuat." : "Ubah kata pencarian atau filter."}</p>
                  </td>
                </tr>
              ) : hasilCari.map((peserta) => (
                <tr key={peserta.id} className="align-top transition-colors hover:bg-muted/30">
                  <th scope="row" className="px-3 py-3 font-medium text-heading">
                    <span className="block max-w-52 truncate font-semibold">{peserta.pengguna.nama_lengkap}</span>
                    <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">{peserta.pengguna.nomor_induk}</span>
                    {peserta.pengguna.jabatan === "siswa" && (
                      <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">{peserta.pengguna.kelas} / {peserta.pengguna.jurusan}</span>
                    )}
                  </th>
                  <td className="px-3 py-3 capitalize text-muted-foreground">{peserta.pengguna.jabatan}</td>
                  <td className="max-w-60 px-3 py-3">
                    {peserta.judul_buku ? (
                      <>
                        <span className="block truncate font-medium text-heading">{peserta.judul_buku}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{peserta.penulis_buku || "Penulis tidak dicatat"}</span>
                      </>
                    ) : <span className="text-muted-foreground">-</span>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">
                    {peserta.halaman_dari && peserta.halaman_sampai ? `${peserta.halaman_dari} - ${peserta.halaman_sampai}` : "-"}
                  </td>
                  <td className="px-3 py-3 capitalize text-muted-foreground">{peserta.metode ?? "-"}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{formatWaktu(peserta.waktu_input)}</td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex min-h-7 items-center rounded-md border px-2 text-xs font-semibold ${
                      peserta.status === "hadir"
                        ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                        : "border-border bg-muted text-muted-foreground"
                    }`}>
                      {peserta.status === "hadir" ? "Hadir" : "Tidak hadir"}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Aksi bacaan ${peserta.pengguna.nama_lengkap}`}
                        >
                          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        {detail.status === "aktif" && (
                          <DropdownMenuItem
                            className="min-h-11"
                            onSelect={() => bukaFormBacaan(peserta, peserta.status === "hadir" ? "ubah" : "input")}
                          >
                            {peserta.status === "hadir" ? "Ubah bacaan" : "Input bacaan"}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem className="min-h-11" onSelect={() => void bukaAudit(peserta)}>
                          Detail
                        </DropdownMenuItem>
                        {detail.status === "aktif" && peserta.status === "hadir" && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="min-h-11 text-destructive focus:bg-destructive/10 focus:text-destructive"
                              onSelect={() => setPesertaHapus(peserta)}
                            >
                              Hapus perubahan
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={Boolean(tujuanNavigasi)} onOpenChange={(open) => { if (!open) setTujuanNavigasi(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi pindah menu</DialogTitle>
            <DialogDescription>Masukkan PIN sesi untuk membuka navigasi. Sesi tetap aktif.</DialogDescription>
          </DialogHeader>
          <form aria-label="Konfirmasi navigasi sesi aktif" onSubmit={bukaNavigasi} className="space-y-4">
            <label htmlFor="pin-navigasi-literasi" className="block space-y-1.5 text-sm font-medium text-heading">
              <span>Kode keamanan (PIN)</span>
              <input
                id="pin-navigasi-literasi"
                name="pin"
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                pattern="[0-9]{4,12}"
                minLength={4}
                maxLength={12}
                required
                value={pinNavigasi}
                onChange={(event) => setPinNavigasi(event.target.value.replace(/\D/g, "").slice(0, 12))}
                className="h-11 w-full rounded-lg border border-border bg-background px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>
            {galatNavigasi && <p role="alert" className="text-sm text-destructive">{galatNavigasi}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTujuanNavigasi("")}>Tetap di sesi</Button>
              <Button type="submit">Lanjutkan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogSelesai} onOpenChange={setDialogSelesai}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Selesaikan sesi Pekan Literasi?</DialogTitle>
            <DialogDescription>Form mandiri warga akan ditutup dan sesi menjadi arsip.</DialogDescription>
          </DialogHeader>
          <form aria-label="Konfirmasi penyelesaian sesi" onSubmit={selesaikanSesi} className="space-y-4">
            <label htmlFor="pin-selesai-literasi" className="block space-y-1.5 text-sm font-medium text-heading">
              <span>Konfirmasi dengan PIN</span>
              <input
                id="pin-selesai-literasi"
                name="pin"
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                pattern="[0-9]{4,12}"
                minLength={4}
                maxLength={12}
                required
                value={pinSelesai}
                onChange={(event) => setPinSelesai(event.target.value.replace(/\D/g, "").slice(0, 12))}
                className="h-11 w-full rounded-lg border border-border bg-background px-3 font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>
            {galatSelesai && <p role="alert" className="text-sm text-destructive">{galatSelesai}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogSelesai(false)}>Batal</Button>
              <Button type="submit" variant="default" loading={sedangSelesai} loadingText="Menyelesaikan...">
                Selesaikan sesi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(pesertaAktif)} onOpenChange={(open) => { if (!open) setPesertaAktif(null); }}>
        <DialogContent
          ref={setDialogBacaanContainer}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle id="form-bacaan-title">{aksiForm === "ubah" ? "Ubah catatan bacaan" : "Input bacaan warga"}</DialogTitle>
            <DialogDescription>
              {pesertaAktif?.pengguna.nama_lengkap} ({pesertaAktif?.pengguna.nomor_induk})
            </DialogDescription>
          </DialogHeader>
          <form aria-labelledby="form-bacaan-title" onSubmit={simpanBacaan} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="judul-buku-literasi" className="text-sm font-medium text-heading">Judul buku</label>
              <Popover
                open={daftar_saran_buku_terbuka}
                onOpenChange={(open) => {
                  set_saran_buku_terbuka(open);
                  if (!open) set_indeks_saran_buku_aktif(-1);
                }}
              >
                <PopoverAnchor asChild>
                  <input
                    id="judul-buku-literasi"
                    name="judul_buku"
                    required
                    maxLength={200}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={daftar_saran_buku_terbuka}
                    aria-controls={daftar_saran_buku_terbuka && pilihan_saran_buku.length > 0 ? id_daftar_saran_buku : undefined}
                    aria-activedescendant={
                      daftar_saran_buku_terbuka && indeks_saran_buku_aktif >= 0
                        ? `${id_daftar_saran_buku}-opsi-${indeks_saran_buku_aktif}`
                        : undefined
                    }
                    aria-busy={buku_sedang_dicari}
                    value={judulBuku}
                    onFocus={() => {
                      set_fokus_judul_buku(true);
                      if (judulBuku.trim().length >= 2 && !bukuId) set_saran_buku_terbuka(true);
                    }}
                    onBlur={() => {
                      set_fokus_judul_buku(false);
                      set_saran_buku_terbuka(false);
                      set_indeks_saran_buku_aktif(-1);
                    }}
                    onChange={(event) => {
                      setJudulBuku(event.target.value);
                      setBukuId(null);
                      setPenulisBuku("");
                      setSaranBuku([]);
                      set_saran_buku_terbuka(false);
                      set_indeks_saran_buku_aktif(-1);
                      set_buku_sedang_dicari(false);
                      set_galat_cari_buku("");
                    }}
                    onKeyDown={(event) => {
                      if (event.nativeEvent.isComposing) return;
                      if (event.key === "Enter" && adalahLabelBarcode(event.currentTarget.value)) {
                        event.preventDefault();
                      } else if (event.key === "ArrowDown" && pilihan_saran_buku.length > 0) {
                        event.preventDefault();
                        set_saran_buku_terbuka(true);
                        set_indeks_saran_buku_aktif((indeks) =>
                          indeks < 0 ? 0 : Math.min(indeks + 1, pilihan_saran_buku.length - 1)
                        );
                      } else if (event.key === "ArrowUp" && pilihan_saran_buku.length > 0) {
                        event.preventDefault();
                        set_saran_buku_terbuka(true);
                        set_indeks_saran_buku_aktif((indeks) =>
                          indeks <= 0 ? pilihan_saran_buku.length - 1 : indeks - 1
                        );
                      } else if (
                        event.key === "Enter" &&
                        daftar_saran_buku_terbuka &&
                        indeks_saran_buku_aktif >= 0 &&
                        pilihan_saran_buku[indeks_saran_buku_aktif]
                      ) {
                        event.preventDefault();
                        pilihBuku(pilihan_saran_buku[indeks_saran_buku_aktif]);
                      } else if (event.key === "Escape" && saran_buku_terbuka) {
                        event.preventDefault();
                        event.stopPropagation();
                        set_saran_buku_terbuka(false);
                        set_indeks_saran_buku_aktif(-1);
                      }
                    }}
                    aria-describedby="judul-buku-hint"
                    className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </PopoverAnchor>
                <PopoverContent
                  portalContainer={dialogBacaanContainer}
                  id={pilihan_saran_buku.length > 0 ? id_daftar_saran_buku : undefined}
                  role={pilihan_saran_buku.length > 0 ? "listbox" : "presentation"}
                  aria-label={pilihan_saran_buku.length > 0 ? "Saran buku katalog" : undefined}
                  align="start"
                  side="bottom"
                  sideOffset={4}
                  collisionPadding={8}
                  onOpenAutoFocus={(event) => event.preventDefault()}
                  className="z-90 max-h-60 w-(--radix-popover-trigger-width) overflow-y-auto p-1"
                >
                  {buku_sedang_dicari ? (
                    <p role="status" className="px-3 py-2 text-sm text-muted-foreground">Mencari buku...</p>
                  ) : galat_cari_buku ? (
                    <p role="alert" className="px-3 py-2 text-sm text-destructive">{galat_cari_buku}</p>
                  ) : pilihan_saran_buku.length > 0 ? (
                    pilihan_saran_buku.map((buku, indeks) => (
                      <div
                        key={buku.id}
                        id={`${id_daftar_saran_buku}-opsi-${indeks}`}
                        role="option"
                        aria-selected={indeks === indeks_saran_buku_aktif}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => pilihBuku(buku)}
                        className={`min-h-11 cursor-pointer rounded-md px-3 py-2 text-sm ${
                          indeks === indeks_saran_buku_aktif
                            ? "bg-primary-soft text-heading"
                            : "text-foreground hover:bg-muted"
                        }`}
                      >
                        <span className="block font-medium">{buku.judul}</span>
                        <span className="block text-xs text-muted-foreground">{buku.penulis}</span>
                      </div>
                    ))
                  ) : (
                    <p role="status" className="px-3 py-2 text-sm text-muted-foreground">
                      Tidak ada judul katalog yang cocok. Judul bebas tetap bisa dicatat.
                    </p>
                  )}
                </PopoverContent>
              </Popover>
              <p id="judul-buku-hint" className="text-xs text-muted-foreground">
                Ketik judul atau pindai label BK-xxxx. Judul di luar katalog tetap dapat dicatat.
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="penulis-buku-literasi" className="text-sm font-medium text-heading">Penulis</label>
              <input
                id="penulis-buku-literasi"
                name="penulis_buku"
                maxLength={160}
                value={penulisBuku}
                onChange={(event) => setPenulisBuku(event.target.value)}
                className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="halaman-dari-literasi" className="text-sm font-medium text-heading">Halaman dari</label>
                <input
                  id="halaman-dari-literasi"
                  name="halaman_dari"
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={halamanDari}
                  onChange={(event) => setHalamanDari(event.target.value)}
                  className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="halaman-sampai-literasi" className="text-sm font-medium text-heading">Halaman sampai</label>
                <input
                  id="halaman-sampai-literasi"
                  name="halaman_sampai"
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={halamanSampai}
                  onChange={(event) => setHalamanSampai(event.target.value)}
                  className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            </div>
            {galatBacaan && <p role="alert" className="text-sm text-destructive">{galatBacaan}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPesertaAktif(null)}>Batal</Button>
              <Button type="submit" loading={sedangMenyimpanBacaan} loadingText="Menyimpan...">
                Simpan bacaan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(pesertaAudit)} onOpenChange={(open) => { if (!open) setPesertaAudit(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Jejak bacaan</DialogTitle>
            <DialogDescription>
              {pesertaAudit?.pengguna.nama_lengkap} ({pesertaAudit?.pengguna.nomor_induk})
            </DialogDescription>
          </DialogHeader>
          {sedangMemuatAudit ? (
            <p role="status" className="py-5 text-sm text-muted-foreground">Memuat jejak bacaan...</p>
          ) : galatAudit ? (
            <p role="alert" className="text-sm text-destructive">{galatAudit}</p>
          ) : riwayatAudit.length === 0 ? (
            <p className="py-5 text-sm text-muted-foreground">Belum ada perubahan bacaan yang tercatat.</p>
          ) : (
            <ol className="max-h-[55dvh] space-y-3 overflow-y-auto pr-1">
              {riwayatAudit.map((baris) => (
                <li key={baris.id} className="rounded-lg border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold capitalize text-heading">{baris.aksi} bacaan</span>
                    <time className="text-xs text-muted-foreground">{formatTanggal(baris.created_at)}, {formatWaktu(baris.created_at)}</time>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Metode: {baris.metode ?? "-"}; Diinput oleh: {baris.pengubah.nama_lengkap}
                  </p>
                  <dl className="mt-3 space-y-2 text-xs">
                    <div>
                      <dt className="font-semibold text-heading">Sebelum</dt>
                      <dd className="mt-0.5 wrap-break-word text-muted-foreground">{ringkasanBacaan(baris.data_sebelum)}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-heading">Sesudah</dt>
                      <dd className="mt-0.5 wrap-break-word text-muted-foreground">{ringkasanBacaan(baris.data_sesudah)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ol>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPesertaAudit(null)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(pesertaHapus)} onOpenChange={(open) => { if (!open) setPesertaHapus(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus catatan bacaan?</DialogTitle>
            <DialogDescription>
              Catatan {pesertaHapus?.pengguna.nama_lengkap} akan dikosongkan dan status kehadirannya kembali menjadi Tidak Hadir.
            </DialogDescription>
          </DialogHeader>
          {galat && <p role="alert" className="text-sm text-destructive">{galat}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPesertaHapus(null)}>Batal</Button>
            <Button
              type="button"
              variant="destructive"
              loading={sedangMenghapusBacaan}
              loadingText="Menghapus..."
              onClick={() => {
                if (!pesertaHapus) return;
                void hapusBacaan(pesertaHapus)
                  .then(() => setPesertaHapus(null))
                  .catch((error) => setGalat(error instanceof Error ? error.message : "Bacaan gagal dihapus."))
                  .finally(() => setSedangMenghapusBacaan(false));
              }}
            >
              Hapus catatan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {readerDialog}
    </div>
  );
}
