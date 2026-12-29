"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookCover } from "@/components/media/book-cover";
import { UserAvatar } from "@/components/media/user-avatar";
import { useToast } from "@/components/ui/toast";
import { useNotifications } from "@/lib/notification-context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Star,
  Flag,
  ShieldCheck,
  EyeOff,
  Trash2,
  XCircle,
  BookOpen,
  AlertTriangle,
} from "lucide-react";

interface ReportDetailResponse {
  id: string;
  kode_laporan: string;
  status: "menunggu" | "selesai" | "ditolak";
  catatan_admin: string | null;
  created_at: string;
  pelapor: {
    id: string;
    nama_lengkap: string;
    nomor_induk: string;
    blokir_laporan_ulasan_hingga: string | null;
    jumlah_tindakan_sebelumnya: number;
  };
  buku: {
    id: string;
    slug: string;
    judul: string;
    penulis: string;
    isbn: string;
    nomor_panggil: string | null;
    kode_eksemplar_contoh: string | null;
    cover_url: string;
  };
  ulasan: {
    id: string;
    rating: number;
    komentar: string;
    disembunyikan: boolean;
    dihapus: boolean;
    created_at: string;
    pembuat: {
      id: string;
      nama_lengkap: string;
      nomor_induk: string;
      keterangan_warga: string;
      foto_url: string | null;
      blokir_ulasan_hingga: string | null;
      riwayat_disembunyikan_count: number;
    };
  };
  daftar_laporan: Array<{
    id: string;
    kode_laporan: string;
    alasan: string;
    alasan_label: string;
    deskripsi: string | null;
    status: "menunggu" | "selesai" | "ditolak";
    created_at: string;
    pelapor: {
      id: string;
      nama_lengkap: string;
      nomor_induk: string;
      keterangan_warga: string;
    };
  }>;
}

export default function AdminDetailLaporanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = React.use(params);
  const router = useRouter();
  const { toast } = useToast();
  const { refreshNotifications } = useNotifications();

  const [detail, setDetail] = React.useState<ReportDetailResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [notFoundError, setNotFoundError] = React.useState(false);

  const [catatanAdmin, setCatatanAdmin] = React.useState("");
  const [kirimPeringatan, setKirimPeringatan] = React.useState(false);
  const [nonaktifkanUlasan7Hari, setNonaktifkanUlasan7Hari] = React.useState(false);
  const [tindakanPelapor, setTindakanPelapor] = React.useState<
    "tidak_ada" | "peringatan" | "pembatasan_7_hari"
  >("tidak_ada");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);
  const [submittingAction, setSubmittingAction] = React.useState<
    "tolak" | "sembunyikan" | "hapus" | null
  >(null);

  const fetchDetail = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/admin/laporan/${id}`, {
        cache: "no-store",
      });
      if (res.status === 404) {
        setNotFoundError(true);
        return;
      }
      if (!res.ok) return;
      const json = await res.json();
      setDetail(json.data as ReportDetailResponse);
      if (json.data?.catatan_admin) {
        setCatatanAdmin(json.data.catatan_admin);
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const kirimKeputusan = async (aksi: "tolak" | "sembunyikan" | "hapus") => {
    if (submittingAction) return;
    setSubmittingAction(aksi);
    try {
      const res = await fetch(`/api/v1/admin/laporan/${id}/keputusan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aksi,
          catatan_admin: catatanAdmin.trim() || undefined,
          kirim_peringatan: aksi === "tolak" ? false : kirimPeringatan,
          nonaktifkan_ulasan_7_hari: aksi === "tolak" ? false : nonaktifkanUlasan7Hari,
          tindakan_pelapor: aksi === "tolak" ? tindakanPelapor : "tidak_ada",
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          message: json?.detail || "Gagal memproses keputusan moderasi.",
          variant: "error",
        });
        return;
      }

      await refreshNotifications();

      if (aksi === "hapus") {
        toast({
          message: "Ulasan berhasil dihapus permanen.",
          variant: "success",
        });
        router.push("/admin/notifikasi");
        return;
      }

      toast({
        message:
          aksi === "tolak"
            ? "Laporan ditolak. Ulasan tetap ditampilkan."
            : "Ulasan disembunyikan dari halaman buku publik.",
        variant: "success",
      });
      await fetchDetail();
    } catch {
      toast({
        message: "Gagal terhubung ke server.",
        variant: "error",
      });
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleDecision = (aksi: "tolak" | "sembunyikan" | "hapus") => {
    if (aksi === "hapus") {
      setConfirmDeleteOpen(true);
      return;
    }
    void kirimKeputusan(aksi);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 rounded-md bg-muted animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-96 rounded-xl bg-muted animate-pulse" />
          <div className="lg:col-span-5 h-72 rounded-xl bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (notFoundError || !detail) {
    return (
      <div className="rounded-xl border border-border bg-card p-10 text-center space-y-4">
        <AlertTriangle className="h-10 w-10 mx-auto text-muted-foreground" />
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-heading">Laporan Tidak Ditemukan</h2>
          <p className="text-sm text-muted-foreground">
            Laporan ulasan ini tidak ditemukan atau ulasan terkait sudah dihapus.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/admin/notifikasi">Kembali ke Notifikasi</Link>
        </Button>
      </div>
    );
  }

  const formattedDate = new Date(detail.created_at).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const isProcessed = detail.status !== "menunggu";

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/admin/notifikasi"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Notifikasi</span>
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap pt-1">
            <h1 className="text-xl font-bold text-heading tracking-tight">
              Detail Laporan Ulasan
            </h1>
            <span className="rounded-md bg-muted px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground border border-border">
              {detail.kode_laporan}
            </span>
            {detail.status === "menunggu" ? (
              <Badge variant="destructive">Menunggu Tinjauan</Badge>
            ) : detail.status === "selesai" ? (
              <Badge variant="secondary">Selesai</Badge>
            ) : (
              <Badge variant="outline">Ditolak</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Masuk pada {formattedDate} WIB
          </p>
        </div>
      </div>

      {/* Tata Letak 2 Kolom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Konteks Buku, Ulasan & Daftar Pelapor */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Kartu Buku Terkait */}
          <section className="rounded-xl border border-border bg-card p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-primary" />
                <span>Buku Terkait</span>
              </h2>
              {detail.buku.slug && (
                <Link
                  href={`/buku/${detail.buku.slug}`}
                  target="_blank"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Lihat Halaman Buku
                </Link>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="w-14 shrink-0 overflow-hidden rounded-md border border-border">
                <BookCover
                  src={detail.buku.cover_url}
                  judul={detail.buku.judul}
                  fit="cover"
                  borderless
                  sizes="56px"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-bold text-heading leading-snug">
                  {detail.buku.judul}
                </p>
                <p className="text-xs text-muted-foreground">{detail.buku.penulis}</p>
                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
                  {detail.buku.kode_eksemplar_contoh && (
                    <span className="font-mono rounded bg-muted px-1.5 py-0.5 text-foreground">
                      {detail.buku.kode_eksemplar_contoh}
                    </span>
                  )}
                  <span>ISBN: {detail.buku.isbn}</span>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Kartu Ulasan yang Dilaporkan */}
          <section className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Ulasan yang Dilaporkan
              </h2>
              {detail.ulasan.disembunyikan && (
                <Badge variant="outline" className="text-[11px]">
                  Disembunyikan dari Publik
                </Badge>
              )}
              {detail.ulasan.dihapus && (
                <Badge variant="outline" className="text-[11px]">
                  Ulasan Sudah Dihapus
                </Badge>
              )}
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 text-amber-500">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-4 w-4 ${
                        s <= detail.ulasan.rating
                          ? "fill-amber-400 text-amber-500"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  ))}
                  <span className="ml-1.5 text-xs font-bold text-heading">
                    {detail.ulasan.rating}/5
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {new Date(detail.ulasan.created_at).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>

              <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                {detail.ulasan.komentar}
              </p>
            </div>

            {/* Profil Pembuat Ulasan */}
            <div className="flex items-center justify-between gap-3 border-t border-border pt-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  src={detail.ulasan.pembuat.foto_url}
                  nama={detail.ulasan.pembuat.nama_lengkap}
                  size={40}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-heading">
                    {detail.ulasan.pembuat.nama_lengkap}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    NIS: {detail.ulasan.pembuat.nomor_induk} &middot;{" "}
                    {detail.ulasan.pembuat.keterangan_warga}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="block text-[11px] text-muted-foreground">
                  Riwayat Disembunyikan
                </span>
                <span className="text-xs font-bold text-heading">
                  {detail.ulasan.pembuat.riwayat_disembunyikan_count} kali
                </span>
              </div>
            </div>
          </section>

          {/* 3. Daftar Laporan Masuk */}
          <section className="rounded-xl border border-border bg-card p-5 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Flag className="h-3.5 w-3.5 text-destructive" />
                <span>Daftar Laporan Masuk ({detail.daftar_laporan.length})</span>
              </h2>
            </div>

            <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
              {detail.daftar_laporan.map((item) => (
                <div key={item.id} className="p-3.5 space-y-1.5 bg-card">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs font-semibold text-heading">
                      {item.pelapor.nama_lengkap}{" "}
                      <span className="font-normal text-muted-foreground">
                        ({item.pelapor.nomor_induk} - {item.pelapor.keterangan_warga})
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(item.created_at).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-destructive">
                    Alasan: {item.alasan_label}
                  </p>
                  {item.deskripsi && (
                    <p className="text-xs text-muted-foreground leading-relaxed bg-muted/40 rounded-md px-2.5 py-2">
                      &ldquo;{item.deskripsi}&rdquo;
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Panel Eksekusi Admin */}
        <aside className="lg:col-span-5 rounded-xl border border-border bg-card p-5 space-y-5 shadow-xs lg:sticky lg:top-20">
          <div className="space-y-1 border-b border-border pb-3">
            <h2 className="text-base font-bold text-heading flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <span>Penanganan Laporan</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Keputusan dicatat di Audit Log. Menolak laporan tidak otomatis menghukum pelapor.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="catatan-admin" className="text-xs font-semibold text-heading block">
              Catatan Keputusan Admin (Opsional)
            </label>
            <textarea
              id="catatan-admin"
              rows={3}
              value={catatanAdmin}
              onChange={(e) => setCatatanAdmin(e.target.value)}
              disabled={isProcessed || submittingAction !== null}
              placeholder="Tuliskan alasan keputusan moderasi untuk arsip audit..."
              className="w-full rounded-lg border border-border bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none leading-relaxed"
            />
          </div>

          <div className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-3.5">
            <p className="text-xs font-semibold text-heading">
              Tindakan Tambahan (jika ulasan disembunyikan/dihapus)
            </p>
            <label className="flex items-start gap-2.5 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={kirimPeringatan}
                onChange={(e) => setKirimPeringatan(e.target.checked)}
                disabled={isProcessed || submittingAction !== null}
                className="mt-0.5 h-4 w-4 accent-primary rounded"
              />
              <span>Kirim notifikasi peringatan ke pembuat ulasan</span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={nonaktifkanUlasan7Hari}
                onChange={(e) => setNonaktifkanUlasan7Hari(e.target.checked)}
                disabled={isProcessed || submittingAction !== null}
                className="mt-0.5 h-4 w-4 accent-primary rounded"
              />
              <span>Nonaktifkan akses menulis ulasan selama 7 hari</span>
            </label>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tindakan-pelapor" className="text-xs font-semibold text-heading block">
              Tindakan untuk pelapor
            </label>
            <select
              id="tindakan-pelapor"
              value={tindakanPelapor}
              onChange={(event) =>
                setTindakanPelapor(
                  event.target.value as "tidak_ada" | "peringatan" | "pembatasan_7_hari"
                )
              }
              disabled={isProcessed || submittingAction !== null}
              className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="tidak_ada">Tidak ada tindakan</option>
              <option value="peringatan">Catat peringatan penyalahgunaan</option>
              <option
                value="pembatasan_7_hari"
                disabled={detail.pelapor.jumlah_tindakan_sebelumnya < 1}
              >
                Batasi pelaporan selama 7 hari
              </option>
            </select>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Pilih peringatan hanya jika penyalahgunaan terkonfirmasi. Pembatasan 7 hari baru tersedia setelah ada tindakan sebelumnya.
              Riwayat pelapor ini: {detail.pelapor.jumlah_tindakan_sebelumnya} tindakan.
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={isProcessed || submittingAction !== null}
              loading={submittingAction === "tolak"}
              loadingText="Memproses..."
              onClick={() => handleDecision("tolak")}
              className="w-full min-h-[44px] justify-start gap-2 font-semibold"
            >
              <XCircle className="h-4 w-4 text-muted-foreground" />
              <span>Tolak Laporan (Ulasan Tetap Tampil)</span>
            </Button>

            <Button
              type="button"
              disabled={isProcessed || submittingAction !== null}
              loading={submittingAction === "sembunyikan"}
              loadingText="Menyembunyikan..."
              onClick={() => handleDecision("sembunyikan")}
              className="w-full min-h-[44px] justify-start gap-2 font-semibold"
            >
              <EyeOff className="h-4 w-4" />
              <span>Sembunyikan Ulasan (Arsip)</span>
            </Button>

            <Button
              type="button"
              variant="destructive"
              disabled={submittingAction !== null || detail.ulasan.dihapus}
              loading={submittingAction === "hapus"}
              loadingText="Menghapus..."
              onClick={() => handleDecision("hapus")}
              className="w-full min-h-[44px] justify-start gap-2 font-semibold"
            >
              <Trash2 className="h-4 w-4" />
              <span>Hapus Ulasan Permanen</span>
            </Button>
          </div>
        </aside>
      </div>

      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus ulasan secara permanen?</DialogTitle>
            <DialogDescription>
              Isi ulasan akan dihapus. Riwayat laporan terkait tetap disimpan untuk audit.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeleteOpen(false)}
              disabled={submittingAction !== null}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={submittingAction === "hapus"}
              loadingText="Menghapus..."
              disabled={submittingAction !== null}
              onClick={() => void kirimKeputusan("hapus")}
            >
              Hapus permanen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
