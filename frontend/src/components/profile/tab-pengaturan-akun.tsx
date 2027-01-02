"use client";

import * as React from "react";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { KontrolNotifikasiPerangkat } from "@/components/notifications/kontrol-notifikasi-perangkat";
import { useAuth } from "@/lib/auth-context";
import {
  PREFERENSI_NOTIFIKASI_DEFAULT,
  type PreferensiNotifikasi,
} from "@/types/profile";

const DAFTAR_NOTIFIKASI: {
  kunci: keyof PreferensiNotifikasi;
  judul: string;
  keterangan: string;
}[] = [
  {
    kunci: "email_pengajuan_antrean",
    judul: "Pengajuan dan antrean",
    keterangan: "Status pengajuan, giliran antrean, dan batas pengambilan.",
  },
  {
    kunci: "email_peminjaman_pengembalian",
    judul: "Peminjaman dan pengembalian",
    keterangan: "Konfirmasi peminjaman, pengingat jatuh tempo, dan pengembalian.",
  },
  {
    kunci: "email_denda_pelanggaran",
    judul: "Denda dan pelanggaran",
    keterangan: "Informasi denda, pengajuan tidak diambil, dan pemblokiran.",
  },
  {
    kunci: "email_pengumuman",
    judul: "Pengumuman perpustakaan",
    keterangan: "Jadwal operasional dan informasi layanan perpustakaan.",
  },
  {
    kunci: "email_koleksi_baru",
    judul: "Koleksi terbaru",
    keterangan: "Informasi buku baru yang masuk ke katalog.",
  },
  {
    kunci: "email_aktivitas_literasi",
    judul: "Aktivitas literasi",
    keterangan: "Pembaruan ulasan dan pencapaian literasi.",
  },
];

function isPreferensiNotifikasi(value: unknown): value is PreferensiNotifikasi {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return DAFTAR_NOTIFIKASI.every(({ kunci }) => typeof data[kunci] === "boolean");
}

export function TabPengaturanAkun({
  bagian,
}: {
  bagian: "notifikasi" | "keamanan";
}) {
  const { user, refreshSession } = useAuth();
  const { toast } = useToast();
  const [preferensi, setPreferensi] = React.useState<PreferensiNotifikasi>(
    PREFERENSI_NOTIFIKASI_DEFAULT
  );
  const [isLoadingNotifikasi, setIsLoadingNotifikasi] = React.useState(true);
  const [isSavingNotifikasi, setIsSavingNotifikasi] = React.useState(false);
  const [errorNotifikasi, setErrorNotifikasi] = React.useState<string | null>(null);

  const [passwordLama, setPasswordLama] = React.useState("");
  const [passwordBaru, setPasswordBaru] = React.useState("");
  const [konfirmasiPassword, setKonfirmasiPassword] = React.useState("");
  const konfirmasiPasswordRef = React.useRef<HTMLInputElement | null>(null);
  const [isSavingPassword, setIsSavingPassword] = React.useState(false);
  const [tampilkanPasswordLama, setTampilkanPasswordLama] = React.useState(false);
  const [tampilkanPasswordBaru, setTampilkanPasswordBaru] = React.useState(false);
  const [tampilkanKonfirmasi, setTampilkanKonfirmasi] = React.useState(false);

  const muatPreferensi = React.useCallback(() => {
    void fetch("/api/v1/profil/notifikasi", { cache: "no-store" })
      .then(async (response) => {
        const json = await response.json().catch(() => null);
        if (!response.ok || !isPreferensiNotifikasi(json?.data)) {
          throw new Error(
            typeof json?.detail === "string"
              ? json.detail
              : "Gagal memuat preferensi notifikasi."
          );
        }
        setPreferensi(json.data);
        setErrorNotifikasi(null);
      })
      .catch((error: unknown) => {
        console.error("Pemuatan preferensi notifikasi gagal:", error);
        setErrorNotifikasi(
          error instanceof Error ? error.message : "Gagal memuat preferensi notifikasi."
        );
      })
      .finally(() => setIsLoadingNotifikasi(false));
  }, []);

  React.useEffect(() => {
    if (bagian === "notifikasi") void muatPreferensi();
  }, [bagian, muatPreferensi]);

  const simpanPreferensi = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingNotifikasi) return;
    setIsSavingNotifikasi(true);
    try {
      const response = await fetch("/api/v1/profil/notifikasi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preferensi),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        toast({
          message:
            typeof json?.detail === "string"
              ? json.detail
              : "Gagal menyimpan preferensi notifikasi.",
          variant: "error",
        });
        return;
      }
      toast({ message: "Preferensi notifikasi berhasil disimpan.", variant: "success" });
    } catch (error) {
      console.error("Penyimpanan preferensi notifikasi gagal:", error);
      toast({
        message: "Gagal terhubung ke server saat menyimpan preferensi.",
        variant: "error",
      });
    } finally {
      setIsSavingNotifikasi(false);
    }
  };

  const ubahPassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingPassword) return;
    if (passwordBaru !== konfirmasiPassword) {
      toast({ message: "Kata sandi baru dan konfirmasi tidak cocok.", variant: "error" });
      konfirmasiPasswordRef.current?.focus();
      return;
    }

    setIsSavingPassword(true);
    try {
      const response = await fetch("/api/v1/auth/ganti-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password_lama: passwordLama,
          password_baru: passwordBaru,
        }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        toast({
          message:
            typeof json?.detail === "string"
              ? json.detail
              : "Gagal memperbarui kata sandi.",
          variant: "error",
        });
        return;
      }

      setPasswordLama("");
      setPasswordBaru("");
      setKonfirmasiPassword("");
      await refreshSession();
      toast({ message: "Kata sandi berhasil diperbarui.", variant: "success" });
    } catch (error) {
      console.error("Perubahan kata sandi gagal:", error);
      toast({
        message: "Gagal terhubung ke server saat memperbarui kata sandi.",
        variant: "error",
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const statusEmail = user?.email_terverifikasi_pada
    ? `Email terverifikasi pada ${new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeZone: "Asia/Jakarta",
      }).format(new Date(user.email_terverifikasi_pada))}.`
    : user?.email
      ? "Email belum diverifikasi. Verifikasi melalui kode OTP belum tersedia."
      : "Tambahkan alamat email di bagian Data Pribadi untuk menyiapkan verifikasi.";

  return (
    <div className="space-y-6">
      {bagian === "notifikasi" ? (
        <section aria-labelledby="notifikasi-heading" className="space-y-3">
        <h2 id="notifikasi-heading" className="hidden text-xl font-bold tracking-tight text-heading lg:block">
          Notifikasi
        </h2>
        <KontrolNotifikasiPerangkat />
        <form
          onSubmit={simpanPreferensi}
          aria-labelledby="notifikasi-email-heading"
          className="space-y-5 border-0 bg-transparent p-0 shadow-none lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-8 lg:shadow-xs"
        >
          <div>
            <h3 id="notifikasi-email-heading" className="text-base font-semibold text-heading">
              Notifikasi Email
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Pilih informasi perpustakaan yang ingin diterima melalui email.
            </p>
          </div>

          {isLoadingNotifikasi ? (
            <p role="status" className="text-sm text-muted-foreground">
              Memuat preferensi notifikasi...
            </p>
          ) : errorNotifikasi ? (
            <div className="space-y-3" role="alert">
              <p className="text-sm text-destructive">{errorNotifikasi}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsLoadingNotifikasi(true);
                  setErrorNotifikasi(null);
                  void muatPreferensi();
                }}
                className="min-h-11"
              >
                Coba Lagi
              </Button>
            </div>
          ) : (
            <>
              <fieldset className="space-y-1">
                <legend className="sr-only">Jenis notifikasi email</legend>
                {DAFTAR_NOTIFIKASI.map(({ kunci, judul, keterangan }) => (
                  <label
                    key={kunci}
                    htmlFor={kunci}
                    className="flex min-h-14 cursor-pointer items-start gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/50 active:bg-muted"
                  >
                    <input
                      id={kunci}
                      name={kunci}
                      type="checkbox"
                      checked={preferensi[kunci]}
                      onChange={() =>
                        setPreferensi((sebelumnya) => ({
                          ...sebelumnya,
                          [kunci]: !sebelumnya[kunci],
                        }))
                      }
                      className="mt-1 h-5 w-5 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-heading">{judul}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {keterangan}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <p className="text-xs text-muted-foreground">
                Layanan email belum aktif. Pilihan ini tersimpan untuk digunakan saat layanan
                tersedia. Notifikasi dalam aplikasi tetap berjalan.
              </p>
              <div className="flex justify-end border-0 pt-4 lg:border-t lg:border-border">
                <Button
                  type="submit"
                  disabled={isSavingNotifikasi}
                  loading={isSavingNotifikasi}
                  loadingText="Menyimpan..."
                  className="min-h-11 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  Simpan Preferensi
                </Button>
              </div>
            </>
          )}
        </form>
      </section>
      ) : (
        <section aria-labelledby="sandi-keamanan-heading" className="space-y-3">
        <h2
          id="sandi-keamanan-heading"
          className="hidden text-xl font-bold tracking-tight text-heading lg:block"
        >
          Sandi &amp; Keamanan
        </h2>
        <div className="space-y-6 border-0 bg-transparent p-0 shadow-none lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-8 lg:shadow-xs">
          <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-4">
            <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-heading">Verifikasi Email</h3>
              <p className="mt-1 break-words text-sm text-muted-foreground">{statusEmail}</p>
            </div>
          </div>

          <form
            onSubmit={ubahPassword}
            aria-labelledby="ubah-sandi-heading"
            className="max-w-xl space-y-5"
          >
            <div>
              <h3 id="ubah-sandi-heading" className="text-base font-semibold text-heading">
                Ubah Kata Sandi
              </h3>
              <p id="aturan-kata-sandi" className="mt-1 text-sm text-muted-foreground">
                Gunakan minimal 8 karakter, termasuk huruf besar, huruf kecil, angka, dan
                karakter khusus.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password-lama" className="text-sm font-medium text-heading">
                Kata Sandi Saat Ini <span className="text-muted-foreground">(wajib)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="password-lama"
                  name="password_lama"
                  type={tampilkanPasswordLama ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={passwordLama}
                  onChange={(event) => setPasswordLama(event.target.value)}
                  className="min-h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <button
                  type="button"
                  onClick={() => setTampilkanPasswordLama((shown) => !shown)}
                  aria-pressed={tampilkanPasswordLama}
                  aria-label={
                    tampilkanPasswordLama
                      ? "Sembunyikan kata sandi saat ini"
                      : "Tampilkan kata sandi saat ini"
                  }
                  className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {tampilkanPasswordLama ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password-baru" className="text-sm font-medium text-heading">
                Kata Sandi Baru <span className="text-muted-foreground">(wajib)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="password-baru"
                  name="password_baru"
                  type={tampilkanPasswordBaru ? "text" : "password"}
                  autoComplete="new-password"
                  aria-describedby="aturan-kata-sandi"
                  required
                  minLength={8}
                  value={passwordBaru}
                  onChange={(event) => setPasswordBaru(event.target.value)}
                  className="min-h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <button
                  type="button"
                  onClick={() => setTampilkanPasswordBaru((shown) => !shown)}
                  aria-pressed={tampilkanPasswordBaru}
                  aria-label={
                    tampilkanPasswordBaru
                      ? "Sembunyikan kata sandi baru"
                      : "Tampilkan kata sandi baru"
                  }
                  className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {tampilkanPasswordBaru ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="konfirmasi-password" className="text-sm font-medium text-heading">
                Konfirmasi Kata Sandi Baru{" "}
                <span className="text-muted-foreground">(wajib)</span>
              </label>
              <div className="flex gap-2">
                <input
                  ref={konfirmasiPasswordRef}
                  id="konfirmasi-password"
                  name="konfirmasi_password"
                  type={tampilkanKonfirmasi ? "text" : "password"}
                  autoComplete="new-password"
                  aria-describedby="aturan-kata-sandi"
                  required
                  minLength={8}
                  value={konfirmasiPassword}
                  onChange={(event) => setKonfirmasiPassword(event.target.value)}
                  className="min-h-11 w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <button
                  type="button"
                  onClick={() => setTampilkanKonfirmasi((shown) => !shown)}
                  aria-pressed={tampilkanKonfirmasi}
                  aria-label={
                    tampilkanKonfirmasi
                      ? "Sembunyikan konfirmasi kata sandi"
                      : "Tampilkan konfirmasi kata sandi"
                  }
                  className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {tampilkanKonfirmasi ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end border-t border-border pt-4">
              <Button
                type="submit"
                loading={isSavingPassword}
                loadingText="Memperbarui..."
                className="min-h-11 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                Perbarui Kata Sandi
              </Button>
            </div>
          </form>
        </div>
      </section>
      )}
    </div>
  );
}
