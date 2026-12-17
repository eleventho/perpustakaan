"use client";

import * as React from "react";
import {
  BookOpen,
  Clock,
  RefreshCw,
  AlertTriangle,
  ShieldBan,
  FileText,
  Search,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

type FaqCategory =
  | "semua"
  | "peminjaman"
  | "antrean"
  | "perpanjangan"
  | "denda"
  | "blokir"
  | "peraturan";

interface FaqItem {
  id: string;
  kategori: Exclude<FaqCategory, "semua">;
  kategoriLabel: string;
  pertanyaan: string;
  jawaban: string;
}

const CATEGORIES: Array<{
  id: Exclude<FaqCategory, "semua">;
  label: string;
  ringkas: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "peminjaman",
    label: "Cara Pinjam & Pengajuan",
    ringkas: "Ajukan buku tersedia, lalu ambil sebelum tenggat di Profil.",
    icon: BookOpen,
  },
  {
    id: "antrean",
    label: "Antrean Buku (FIFO)",
    ringkas: "Daftar tunggu berurutan saat seluruh eksemplar sedang dipinjam.",
    icon: Clock,
  },
  {
    id: "perpanjangan",
    label: "Perpanjangan Pinjaman",
    ringkas: "Ajukan tambahan durasi sebelum jatuh tempo lewat Profil.",
    icon: RefreshCw,
  },
  {
    id: "denda",
    label: "Denda & Keterlambatan",
    ringkas: "Akumulasi harian Rp500/hari hingga buku dikembalikan.",
    icon: AlertTriangle,
  },
  {
    id: "blokir",
    label: "Aturan Blokir Akun",
    ringkas: "Pembatasan akses akibat pelanggaran atau denda menunggak.",
    icon: ShieldBan,
  },
  {
    id: "peraturan",
    label: "Tata Tertib & Kondisi Buku",
    ringkas: "Standar menjaga kondisi fisik buku Normal, Rusak, atau Hilang.",
    icon: FileText,
  },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-1",
    kategori: "peminjaman",
    kategoriLabel: "Cara Pinjam",
    pertanyaan: "Bagaimana cara meminjam buku melalui BILIK?",
    jawaban:
      "Masuk dengan akun warga Anda, pilih buku yang berstatus Tersedia di katalog, lalu tekan tombol Ajukan Peminjaman. Setelah pengajuan dibuat, datang ke Meja Sirkulasi sebelum tenggat yang tercantum di Profil dengan membawa kartu identitas/NIS untuk pemindaian barcode eksemplar oleh Admin.",
  },
  {
    id: "faq-2",
    kategori: "peminjaman",
    kategoriLabel: "Cara Pinjam",
    pertanyaan: "Berapa banyak buku yang boleh dipinjam sekaligus?",
    jawaban:
      "Setiap warga memiliki kuota maksimal 1 pinjaman aktif atau 1 pengajuan peminjaman aktif pada waktu yang sama. Anda dapat meminjam buku berikutnya setelah buku sebelumnya dikembalikan di Meja Sirkulasi.",
  },
  {
    id: "faq-3",
    kategori: "peminjaman",
    kategoriLabel: "Cara Pinjam",
    pertanyaan: "Apa yang terjadi jika pengajuan melewati batas waktu pengambilan?",
    jawaban:
      "Pengajuan otomatis berstatus kedaluwarsa. Eksemplar yang sempat disisihkan untuk Anda akan langsung dilepas kembali ke katalog atau dipromosikan ke anggota pertama di Antrean Buku.",
  },
  {
    id: "faq-4",
    kategori: "antrean",
    kategoriLabel: "Antrean Buku",
    pertanyaan: "Bagaimana cara kerja Antrean Buku (FIFO)?",
    jawaban:
      "Jika semua eksemplar buku sedang dipinjam, Anda dapat menekan tombol Masuk Antrean. Saat ada eksemplar yang kembali dalam kondisi Normal/Baik, sistem otomatis mempromosikan pengantre teratas (First-In First-Out) dan mengirimkan notifikasi dengan tenggat pengambilan yang berlaku.",
  },
  {
    id: "faq-5",
    kategori: "perpanjangan",
    kategoriLabel: "Perpanjangan",
    pertanyaan: "Bagaimana cara mengajukan perpanjangan masa pinjam?",
    jawaban:
      "Buka halaman Profil lalu pilih tab Peminjaman Saya. Pada kartu pinjaman yang masih aktif (belum terlambat) dan bebas denda, klik Ajukan Perpanjangan dan isi alasan. Admin akan meninjau pengajuan Anda dan notifikasi hasilnya akan langsung dikirim.",
  },
  {
    id: "faq-6",
    kategori: "denda",
    kategoriLabel: "Denda",
    pertanyaan: "Bagaimana perhitungan denda keterlambatan di BILIK?",
    jawaban:
      "Denda keterlambatan adalah Rp500 per hari kalender (termasuk hari libur/akhir pekan) dan dihitung setiap pukul 00.00 WIB tanpa batas maksimal selama buku belum dikembalikan. Perhitungan berhenti otomatis saat buku dikembalikan di Meja Sirkulasi.",
  },
  {
    id: "faq-7",
    kategori: "denda",
    kategoriLabel: "Denda",
    pertanyaan: "Di mana saya bisa melunasi denda?",
    jawaban:
      "Pembayaran denda dilakukan langsung di Meja Sirkulasi perpustakaan kepada Admin. Selama masih ada denda berstatus belum lunas, Anda tidak dapat mengajukan peminjaman baru atau masuk antrean buku.",
  },
  {
    id: "faq-8",
    kategori: "blokir",
    kategoriLabel: "Blokir Akun",
    pertanyaan: "Mengapa akun saya diblokir dan apa dampaknya?",
    jawaban:
      "Admin dapat memblokir akun sementara jika terjadi pelanggaran tata tertib perpustakaan atau keterlambatan berat. Saat akun diblokir, seluruh antrean dan pengajuan aktif Anda otomatis dibatalkan agar eksemplar tidak tertahan. Hubungi Admin di perpustakaan untuk pelepasan blokir.",
  },
  {
    id: "faq-9",
    kategori: "peraturan",
    kategoriLabel: "Tata Tertib",
    pertanyaan: "Bagaimana aturan jika buku rusak atau hilang saat dipinjam?",
    jawaban:
      "Status kondisi fisik eksemplar dibagi menjadi Normal/Baik, Rusak, dan Hilang. Peminjam wajib menjaga keutuhan buku (tidak mencoret, merobek, atau menghilangkan). Jika buku rusak atau hilang, segera laporkan ke Admin di Meja Sirkulasi untuk penyelesaian penggantian sesuai tata tertib sekolah.",
  },
];

export function FaqCenter() {
  const [query, setQuery] = React.useState("");
  const [activeCategory, setActiveCategory] = React.useState<FaqCategory>("semua");

  const filteredFaqs = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (activeCategory !== "semua" && item.kategori !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.pertanyaan.toLowerCase().includes(q) ||
        item.jawaban.toLowerCase().includes(q) ||
        item.kategoriLabel.toLowerCase().includes(q)
      );
    });
  }, [query, activeCategory]);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Hero Banner Bantuan */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary via-primary to-navy text-white py-10 sm:py-12 px-4">
        <div className="mx-auto max-w-[820px] text-center space-y-5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Hai, ada yang bisa kami bantu?
          </h1>
          <div className="relative mx-auto max-w-[640px]">
            <label htmlFor="faq-search" className="sr-only">
              Cari pertanyaan seputar peminjaman, antrean, denda, dan blokir
            </label>
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              id="faq-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari cara pinjam, perpanjangan, denda, blokir, atau peraturan..."
              className="w-full rounded-xl bg-card/95 backdrop-blur-md text-foreground pl-11 pr-4 py-3 text-sm shadow-md focus:outline-none focus:ring-2 focus:ring-white/40"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto w-[min(calc(100%-24px),1040px)] space-y-8 sm:space-y-10 pb-12">
        {/* Daftar Isi / Anchor Cepat */}
        <nav
          aria-label="Daftar isi layanan dan ketentuan"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-card/80 backdrop-blur-md p-3 text-xs shadow-xs"
        >
          <span className="font-semibold text-muted-foreground px-1">Navigasi Cepat:</span>
          <a href="#kategori-bantuan-heading" className="rounded-lg px-2.5 py-1.5 font-medium text-primary hover:bg-primary-soft/60 transition-colors">
            Kategori Layanan
          </a>
          <a href="#faq" className="rounded-lg px-2.5 py-1.5 font-medium text-primary hover:bg-primary-soft/60 transition-colors">
            FAQ Lengkap
          </a>
          <a href="#peraturan" className="rounded-lg px-2.5 py-1.5 font-medium text-primary hover:bg-primary-soft/60 transition-colors">
            Peraturan &amp; Jam Layanan
          </a>
        </nav>

        {/* Kategori Topik */}
        <section aria-labelledby="kategori-bantuan-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="kategori-bantuan-heading" className="text-lg font-bold text-heading">
              Kategori Layanan &amp; Ketentuan
            </h2>
            {activeCategory !== "semua" && (
              <button
                type="button"
                onClick={() => setActiveCategory("semua")}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Tampilkan Semua Topik
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setActiveCategory((prev) => (prev === cat.id ? "semua" : cat.id))
                  }
                  className={cn(
                    "flex items-start gap-3.5 rounded-xl border p-4 text-left backdrop-blur-md transition-all duration-200 cursor-pointer",
                    isSelected
                      ? "border-primary bg-primary-soft/75 shadow-sm"
                      : "border-border/70 bg-card/80 hover:bg-card/95 hover:shadow-xs"
                  )}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-heading">{cat.label}</div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {cat.ringkas}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Daftar FAQ */}
        <section id="faq" aria-labelledby="faq-heading" className="space-y-4">
          <h2 id="faq-heading" className="text-lg font-bold text-heading">
            Pertanyaan yang Sering Diajukan (FAQ)
          </h2>

          {filteredFaqs.length === 0 ? (
            <div className="rounded-xl border border-border/70 bg-card/80 backdrop-blur-md p-8 text-center text-sm text-muted-foreground">
              Tidak ditemukan topik yang cocok dengan pencarian Anda.
            </div>
          ) : (
            <div className="divide-y divide-border/70 rounded-xl border border-border/70 bg-card/80 backdrop-blur-md overflow-hidden shadow-xs">
              {filteredFaqs.map((item) => (
                <details key={item.id} className="group p-4 sm:p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-heading">
                    <span>
                      <span className="text-primary mr-1.5">[{item.kategoriLabel}]</span>
                      {item.pertanyaan}
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {item.jawaban}
                  </p>
                </details>
              ))}
            </div>
          )}
        </section>

        {/* Ringkasan Peraturan Perpustakaan */}
        <section
          id="peraturan"
          aria-labelledby="peraturan-heading"
          className="rounded-xl border border-border/70 bg-card/80 backdrop-blur-md p-6 space-y-4 shadow-xs"
        >
          <h2 id="peraturan-heading" className="text-lg font-bold text-heading">
            Ringkasan Peraturan Perpustakaan BILIK
          </h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-muted-foreground list-disc pl-5">
            <li>Kuota maksimal 1 pinjaman aktif atau 1 pengajuan aktif per warga.</li>
            <li>Durasi pinjam standar 7 hari kalender; tenggat pengajuan tercantum pada Profil.</li>
            <li>Denda keterlambatan Rp500 per hari kalender hingga buku dikembalikan.</li>
            <li>Akun diblokir membatalkan seluruh antrean dan pengajuan aktif secara otomatis.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
