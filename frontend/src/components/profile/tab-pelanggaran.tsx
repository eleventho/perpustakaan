"use client";

import * as React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  DendaBerjalanPelanggaranItem,
  DendaPelanggaranItem,
  PelanggaranPengajuanItem,
} from "@/types/profile";

interface DataPelanggaran {
  status_blokir: "normal" | "blokir_sementara" | "blokir_permanen";
  blokir_hingga: string | null;
  jumlah_pengajuan_tidak_diambil_30_hari: number;
  batas_pengajuan_tidak_diambil: number;
  pengajuan_tidak_diambil: PelanggaranPengajuanItem[];
  total_denda_belum_lunas: number;
  denda_berjalan: DendaBerjalanPelanggaranItem[];
  denda: DendaPelanggaranItem[];
}

function isDataPelanggaran(value: unknown): value is DataPelanggaran {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return (
    (data.status_blokir === "normal" ||
      data.status_blokir === "blokir_sementara" ||
      data.status_blokir === "blokir_permanen") &&
    (typeof data.blokir_hingga === "string" || data.blokir_hingga === null) &&
    typeof data.jumlah_pengajuan_tidak_diambil_30_hari === "number" &&
    typeof data.batas_pengajuan_tidak_diambil === "number" &&
    Array.isArray(data.pengajuan_tidak_diambil) &&
    typeof data.total_denda_belum_lunas === "number" &&
    Array.isArray(data.denda_berjalan) &&
    Array.isArray(data.denda)
  );
}

const formatRupiah = (nominal: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nominal);

const formatTanggal = (tanggal: string) =>
  new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(tanggal));

const statusDenda: Record<DendaPelanggaranItem["status"], string> = {
  belum_lunas: "Belum lunas",
  lunas: "Lunas",
  dibebaskan: "Dibebaskan",
};

export function TabPelanggaran({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = React.useState<DataPelanggaran | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const muatPelanggaran = React.useCallback(() => {
    void fetch("/api/v1/profil/pelanggaran", { cache: "no-store" })
      .then(async (response) => {
        const json = await response.json().catch(() => null);
        if (!response.ok || !isDataPelanggaran(json?.data)) {
          throw new Error(
            typeof json?.detail === "string"
              ? json.detail
              : "Gagal memuat riwayat pelanggaran."
          );
        }
        setData(json.data);
        setError(null);
      })
      .catch((requestError: unknown) => {
        console.error("Pemuatan pelanggaran profil gagal:", requestError);
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Gagal memuat riwayat pelanggaran."
        );
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    void muatPelanggaran();
  }, [muatPelanggaran, refreshKey]);

  return (
    <section aria-labelledby="pelanggaran-heading" className="space-y-3">
      <h2 id="pelanggaran-heading" className="hidden text-xl font-bold tracking-tight text-heading lg:block">
        Pelanggaran
      </h2>

      {isLoading ? (
        <div
          role="status"
          className="border-0 bg-transparent p-0 text-sm text-muted-foreground lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-6"
        >
          Memuat riwayat pelanggaran...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 border-0 bg-transparent p-0 sm:flex-row sm:items-center sm:justify-between lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-5"
        >
          <p className="text-sm text-destructive">{error}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setIsLoading(true);
              setError(null);
              void muatPelanggaran();
            }}
            className="min-h-11 gap-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Coba Lagi
          </Button>
        </div>
      ) : data ? (
        <div className="space-y-5">
          {data.status_blokir !== "normal" && (
            <article
              role="alert"
              className="rounded-xl border border-destructive/30 bg-danger-bg p-5"
            >
              <h3 className="text-base font-semibold text-destructive">
                {data.status_blokir === "blokir_permanen"
                  ? "Akun Diblokir Permanen"
                  : "Akun Diblokir Sementara"}
              </h3>
              <p className="mt-1 text-sm text-foreground/80">
                {data.status_blokir === "blokir_permanen"
                  ? "Akun Anda diblokir permanen. Hubungi Admin perpustakaan untuk peninjauan."
                  : data.blokir_hingga
                    ? `Blokir berlangsung hingga ${formatTanggal(data.blokir_hingga)}.`
                    : "Akun Anda sedang diblokir. Hubungi Admin perpustakaan untuk informasi lebih lanjut."}
              </p>
            </article>
          )}
          <article className="border-0 bg-transparent p-0 shadow-none lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-7 lg:shadow-xs">
            <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-destructive"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-base font-semibold text-heading">
                    Pengajuan Tidak Diambil
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Catatan dalam 30 hari terakhir.
                  </p>
                </div>
              </div>
              <p
                className="text-2xl font-bold tabular-nums text-heading"
                aria-label={`${data.jumlah_pengajuan_tidak_diambil_30_hari} dari ${data.batas_pengajuan_tidak_diambil} pengajuan tidak diambil`}
              >
                {data.jumlah_pengajuan_tidak_diambil_30_hari}/
                {data.batas_pengajuan_tidak_diambil}
              </p>
            </div>
            <p className="py-4 text-sm text-muted-foreground">
              Tiga pengajuan tidak diambil dalam 30 hari dapat menyebabkan blokir sementara
              selama 7 hari.
            </p>
            {data.pengajuan_tidak_diambil.length === 0 ? (
              <p className="border-t border-border pt-4 text-sm text-muted-foreground">
                Belum ada catatan pengajuan tidak diambil dalam 30 hari terakhir.
              </p>
            ) : (
              <ul className="divide-y divide-border border-t border-border">
                {data.pengajuan_tidak_diambil.map((item) => (
                  <li
                    key={item.id}
                    className="flex min-w-0 flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <span className="min-w-0 break-words text-sm font-medium text-heading">
                      {item.judul_buku}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatTanggal(item.tercatat_pada)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="border-0 bg-transparent p-0 shadow-none lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-7 lg:shadow-xs">
            <div className="flex flex-col gap-1 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-heading">Denda Keterlambatan</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Total denda belum lunas, termasuk pinjaman yang masih berjalan.
                </p>
              </div>
              <p className="text-lg font-bold tabular-nums text-destructive">
                {formatRupiah(data.total_denda_belum_lunas)}
              </p>
            </div>
            {data.denda_berjalan.length > 0 && (
              <div className="space-y-3 border-b border-border py-4">
                <div>
                  <h4 className="text-sm font-semibold text-heading">Denda berjalan</h4>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Bertambah setiap 24 jam dan berhenti setelah buku dikembalikan.
                  </p>
                </div>
                <ul className="divide-y divide-border">
                  {data.denda_berjalan.map((item) => (
                    <li
                      key={item.pinjaman_id}
                      className="flex min-w-0 flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-heading">
                          {item.judul_buku}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.jumlah_hari_terlambat} periode denda · Jatuh tempo{" "}
                          {formatTanggal(item.tanggal_jatuh_tempo)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                        <span className="text-xs font-medium text-muted-foreground">
                          Berjalan
                        </span>
                        <span className="text-sm font-semibold tabular-nums text-destructive">
                          {formatRupiah(item.nominal)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {data.denda.length === 0 ? (
              data.denda_berjalan.length === 0 ? (
                <p className="pt-4 text-sm text-muted-foreground">
                  Belum ada catatan denda keterlambatan.
                </p>
              ) : null
            ) : (
              <ul className="divide-y divide-border">
                {data.denda.map((item) => (
                  <li
                    key={item.id}
                    className="flex min-w-0 flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium text-heading">
                        {item.judul_buku}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.jumlah_hari_terlambat} periode denda ·{" "}
                        {formatTanggal(item.created_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                      <span className="text-xs text-muted-foreground">
                        {statusDenda[item.status]}
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-heading">
                        {formatRupiah(item.nominal)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>
      ) : null}
    </section>
  );
}
