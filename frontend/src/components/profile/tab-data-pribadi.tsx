"use client";

import * as React from "react";
import { UserAvatar } from "@/components/media/user-avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast";
import {
  Upload,
  Trash2,
  Crop,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

interface TabDataPribadiProps {
  initialNama: string;
  initialIdentitas: string;
  initialJabatan: "siswa" | "guru" | "staf";
  initialKelas: string;
  initialJurusan: string;
  initialFotoUrl?: string | null;
  onUpdateAvatar?: (url: string | null) => void;
}

export function TabDataPribadi({
  initialNama,
  initialIdentitas,
  initialJabatan,
  initialKelas,
  initialJurusan,
  initialFotoUrl,
  onUpdateAvatar,
}: TabDataPribadiProps) {
  const { user, refreshSession } = useAuth();
  const { toast } = useToast();

  // State Avatar Foto Profil
  const [currentFoto, setCurrentFoto] = React.useState<string | null>(
    initialFotoUrl || "/images/defaults/avatar.webp"
  );
  const [prevInitialFoto, setPrevInitialFoto] = React.useState(initialFotoUrl);
  if (initialFotoUrl !== prevInitialFoto) {
    setPrevInitialFoto(initialFotoUrl);
    setCurrentFoto(initialFotoUrl || "/images/defaults/avatar.webp");
  }
  const [tempImageSrc, setTempImageSrc] = React.useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = React.useState(100);
  const [isSavingFoto, setIsSavingFoto] = React.useState(false);
  const [fotoAction, setFotoAction] = React.useState<"upload" | "delete" | null>(null);
  const [isSavingContact, setIsSavingContact] = React.useState(false);

  // Native Dialog Ref & File Input Ref
  const cropDialogRef = React.useRef<HTMLDialogElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const uploadButtonRef = React.useRef<HTMLButtonElement | null>(null);

  // State Kontak yang dapat diedit (email opsional dari database)
  const [email, setEmail] = React.useState(user?.email || "");
  const [prevUserEmail, setPrevUserEmail] = React.useState(user?.email);
  if (user?.email !== prevUserEmail) {
    setPrevUserEmail(user?.email);
    setEmail(user?.email || "");
  }
  const [nomorTelepon, setNomorTelepon] = React.useState(user?.nomor_telepon || "");
  const [prevNomorTelepon, setPrevNomorTelepon] = React.useState(user?.nomor_telepon);
  if (user?.nomor_telepon !== prevNomorTelepon) {
    setPrevNomorTelepon(user?.nomor_telepon);
    setNomorTelepon(user?.nomor_telepon || "");
  }

  const showToast = React.useCallback(
    (msg: string, variant: "success" | "error" | "info" = "success") => {
      toast({ message: msg, variant });
    },
    [toast]
  );

  // Handler Pilih File Foto
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validasi format
    const validFormats = ["image/jpeg", "image/png", "image/webp"];
    if (!validFormats.includes(file.type)) {
      showToast("Format berkas harus JPG, PNG, atau WEBP.", "error");
      return;
    }

    // Validasi ukuran (maks 2MB)
    if (file.size > 2 * 1024 * 1024) {
      showToast("Ukuran gambar maksimal adalah 2 MB.", "error");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setTempImageSrc(reader.result);
        setZoomLevel(100);
        cropDialogRef.current?.showModal();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Simpan hasil crop modal ke Supabase Storage & database
  const handleApplyCrop = async () => {
    if (!tempImageSrc || isSavingFoto) return;
    setIsSavingFoto(true);
    setFotoAction("upload");
    try {
      const img = new window.Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Gagal memuat gambar."));
        img.src = tempImageSrc;
      });

      const canvas = document.createElement("canvas");
      const size = 400;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak tersedia.");

      const scale = zoomLevel / 100;
      const baseScale = Math.max(size / img.width, size / img.height);
      const drawW = img.width * baseScale * scale;
      const drawH = img.height * baseScale * scale;
      ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.9)
      );
      if (!blob) throw new Error("Gagal memproses gambar.");

      const formData = new FormData();
      formData.append("file", new File([blob], "avatar.webp", { type: "image/webp" }));

      const res = await fetch("/api/v1/profil/foto", {
        method: "POST",
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.foto_url) {
        showToast(json?.detail || "Gagal menyimpan foto profil.", "error");
        return;
      }

      setCurrentFoto(json.foto_url);
      onUpdateAvatar?.(json.foto_url);
      await refreshSession();
      cropDialogRef.current?.close();
      setTempImageSrc(null);
      showToast("Foto profil berhasil disimpan.");
      uploadButtonRef.current?.focus();
    } catch {
      showToast("Gagal menyimpan foto profil.", "error");
    } finally {
      setIsSavingFoto(false);
      setFotoAction(null);
    }
  };

  // Tutup crop modal
  const handleCloseCrop = () => {
    cropDialogRef.current?.close();
    setTempImageSrc(null);
    uploadButtonRef.current?.focus();
  };

  // Dismiss saat klik backdrop native dialog
  const handleDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dialog = cropDialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    const isInDialog = (
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom
    );
    if (!isSavingFoto && !isInDialog) {
      handleCloseCrop();
    }
  };

  // Hapus foto profil dari Supabase Storage & database
  const handleRemoveFoto = async () => {
    if (isSavingFoto) return;
    setIsSavingFoto(true);
    setFotoAction("delete");
    try {
      const res = await fetch("/api/v1/profil/foto", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast(data?.detail || "Gagal menghapus foto profil.", "error");
        return;
      }
      const defaultAvatar = "/images/defaults/avatar.webp";
      setCurrentFoto(defaultAvatar);
      onUpdateAvatar?.(defaultAvatar);
      await refreshSession();
      showToast("Foto profil dikembalikan ke avatar bawaan.");
    } catch (error) {
      console.error("Penghapusan foto profil gagal:", error);
      showToast("Gagal terhubung ke server saat menghapus foto profil.", "error");
    } finally {
      setIsSavingFoto(false);
      setFotoAction(null);
    }
  };

  // Simpan perubahan kontak ke database
  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingContact) return;
    setIsSavingContact(true);
    try {
      const res = await fetch("/api/v1/profil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim() || null,
          nomor_telepon: nomorTelepon.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.detail || "Gagal menyimpan email.", "error");
        return;
      }
      await refreshSession();
      showToast("Informasi kontak berhasil disimpan.");
    } catch (error) {
      console.error("Penyimpanan kontak gagal:", error);
      showToast("Gagal terhubung ke server saat menyimpan kontak.", "error");
    } finally {
      setIsSavingContact(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveContact}
        aria-label="Data Pribadi"
        className="space-y-6 border-0 bg-transparent p-0 shadow-none lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-8 lg:shadow-xs"
      >
        <h2 className="hidden text-xl font-bold tracking-tight text-heading sm:text-2xl lg:block">
          Data Pribadi
        </h2>

        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          <UserAvatar
            src={currentFoto || "/images/defaults/avatar.webp"}
            nama={initialNama}
            size={160}
            className="h-40 w-40 border-border bg-background shadow-sm"
          />

          <div className="space-y-3 text-center sm:text-left">
            <div>
              <h3 className="text-sm font-bold text-heading">Foto Profil</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Format JPG, PNG, atau WEBP. Maksimal 2 MB.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileChange}
                aria-label="Unggah foto profil baru"
              />
              <Button
                ref={uploadButtonRef}
                type="button"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSavingFoto}
                loading={fotoAction === "upload"}
                loadingText="Mengunggah..."
                className="min-h-11 gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Ganti Foto</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSavingFoto}
                loading={fotoAction === "delete"}
                loadingText="Menghapus..."
                onClick={handleRemoveFoto}
                className="min-h-11 gap-1.5 rounded-lg border-border px-3.5 text-xs font-semibold text-muted-foreground hover:bg-danger-bg hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus Foto</span>
              </Button>
            </div>
          </div>
        </div>

        <h2 className="text-xl font-bold tracking-tight text-heading sm:text-2xl lg:hidden">
          Data Pribadi
        </h2>

        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="field-nama" className="text-xs font-semibold text-heading">
                Nama Lengkap
              </label>
              <input
                id="field-nama"
                type="text"
                readOnly
                value={initialNama}
                className="min-h-11 w-full rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 text-sm text-muted-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="field-nis" className="text-xs font-semibold text-heading">
                Nomor Induk
              </label>
              <input
                id="field-nis"
                type="text"
                readOnly
                value={initialIdentitas}
                className="min-h-11 w-full rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 font-mono text-sm text-muted-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="field-jabatan" className="text-xs font-semibold text-heading">
                Jabatan
              </label>
              <input
                id="field-jabatan"
                type="text"
                readOnly
                value={initialJabatan === "siswa" ? "Siswa" : initialJabatan === "guru" ? "Guru" : "Staf"}
                className="min-h-11 w-full rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 text-sm text-muted-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="field-kelas" className="text-xs font-semibold text-heading">
                Kelas
              </label>
              <input
                id="field-kelas"
                type="text"
                readOnly
                value={initialKelas}
                className="min-h-11 w-full rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 text-sm text-muted-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="field-jurusan" className="text-xs font-semibold text-heading">
                Jurusan
              </label>
              <input
                id="field-jurusan"
                type="text"
                readOnly
                value={initialJurusan}
                className="min-h-11 w-full rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 text-sm text-muted-foreground"
              />
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <h3 className="text-base font-bold text-heading">Informasi Kontak</h3>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="field-email" className="text-xs font-semibold text-heading">
                Alamat Email
              </label>
              <input
                id="field-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-describedby="field-email-hint"
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors hover:border-primary/50 hover:bg-muted/30 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p id="field-email-hint" className="text-xs text-muted-foreground">
                Email harus diverifikasi sebelum menerima notifikasi email.
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="field-telepon" className="text-xs font-semibold text-heading">
                Nomor Telepon
              </label>
              <input
                id="field-telepon"
                name="nomor_telepon"
                type="tel"
                autoComplete="tel"
                value={nomorTelepon}
                onChange={(event) => setNomorTelepon(event.target.value)}
                aria-describedby="field-telepon-hint"
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors hover:border-primary/50 hover:bg-muted/30 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p id="field-telepon-hint" className="text-xs text-muted-foreground">
                Masukkan 9 sampai 15 digit. Tanda + dan spasi diperbolehkan.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              loading={isSavingContact}
              loadingText="Menyimpan..."
              className="min-h-11 rounded-lg bg-primary px-6 text-xs font-semibold text-primary-foreground hover:bg-primary-hover sm:text-sm"
            >
              Simpan Informasi Kontak
            </Button>
          </div>
        </div>
      </form>

      {/* Native HTML Dialog: Penyesuaian & Crop Foto Sebelum Menyimpan */}
      <dialog
        ref={cropDialogRef}
        onClick={handleDialogClick}
        onCancel={(event) => {
          if (isSavingFoto) event.preventDefault();
        }}
        onClose={handleCloseCrop}
        aria-labelledby="crop-modal-title"
        className="m-auto rounded-2xl bg-card text-card-foreground p-6 shadow-2xl border border-border backdrop:bg-black/50 backdrop:backdrop-blur-xs max-w-md w-[calc(100%-2rem)]"
      >
        <div className="space-y-5">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Crop className="h-5 w-5 text-primary" />
            <h3 id="crop-modal-title" className="text-base font-bold text-heading">
              Sesuaikan Foto Profil
            </h3>
          </div>

          {/* Area Preview Lingkaran */}
          <div className="flex flex-col items-center justify-center p-4 bg-background rounded-xl border border-dashed border-border">
            <div
              className="relative h-44 w-44 rounded-full overflow-hidden border-4 border-card shadow-md bg-card flex items-center justify-center"
              style={{
                transform: `scale(${zoomLevel / 100})`,
                transition: "transform 0.15s ease",
              }}
            >
              {tempImageSrc && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={tempImageSrc}
                  alt="Pratinjau Crop Foto Profil"
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Geser slider untuk mengatur pembesaran foto profil.
            </p>
          </div>

          {/* Slider Zoom */}
          <div className="flex items-center gap-3 px-2">
            <ZoomOut className="h-4 w-4 text-muted-foreground shrink-0" />
            <input
              type="range"
              min="80"
              max="160"
              value={zoomLevel}
              onChange={(e) => setZoomLevel(Number(e.target.value))}
              className="w-full h-1.5 bg-border rounded-lg appearance-none cursor-pointer accent-primary"
              aria-label="Pengatur skala foto"
            />
            <ZoomIn className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>

          {/* Tombol Aksi */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCloseCrop}
              disabled={isSavingFoto}
              className="text-xs text-muted-foreground border-border min-h-[38px]"
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleApplyCrop}
              loading={isSavingFoto && fotoAction === "upload"}
              loadingText="Menyimpan..."
              className="bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold min-h-[38px]"
            >
              Terapkan Foto
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
