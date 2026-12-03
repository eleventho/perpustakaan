"use client";

import * as React from "react";
import { BarChart3, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface LaporanResponse {
  periode: { dari: string; sampai: string };
  sirkulasi: {
    total_pinjaman: number;
    aktif: number;
    terlambat: number;
    selesai: number;
    reservasi_kedaluwarsa: number;
    top_buku: Array<{ buku_id: string; judul: string; penulis: string; total_pinjam: number }>;
  };
  inventaris: {
    status_eksemplar: {
      total: number;
      tersedia: number;
      direservasi: number;
      dipinjam: number;
      rusak: number;
      hilang: number;
    };
    eksemplar_bermasalah: Array<{
      id: string;
      kode_barcode: string;
      judul: string;
      lokasi_rak: string;
      status: string;
    }>;
    dead_stock: Array<{
      buku_id: string;
      judul: string;
      penulis: string;
      total_eksemplar: number;
    }>;
    ringkasan_opname: Array<{
      id: string;
      kode_sesi: string;
      judul: string;
      status: string;
      petugas: string;
      dibuat_pada: string;
      total_item: number;
      sudah_dipindai: number;
      temuan_rusak: number;
      temuan_hilang: number;
    }>;
  };
  keanggotaan: {
    total_warga: number;
    total_diblokir: number;
    daftar_diblokir: Array<{
      id: string;
      nama_lengkap: string;
      nomor_induk: string;
      kelas_atau_jabatan: string;
      status_blokir: string;
    }>;
    top_peminjam: Array<{
      pengguna_id: string;
      nama_lengkap: string;
      nomor_induk: string;
      kelas_atau_jabatan: string;
      total_pinjam: number;
    }>;
  };
  denda: {
    belum_lunas_count: number;
    belum_lunas_nominal: number;
    lunas_count: number;
    lunas_nominal: number;
    penunggak_aktif: Array<{
      id: string;
      nama_lengkap: string;
      nomor_induk: string;
      judul_buku: string;
      hari_terlambat: number;
      nominal: number;
    }>;
  };
}

function toInputDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default function LaporanPage() {
  const [dari, setDari] = React.useState(() =>
    toInputDate(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))
  );
  const [sampai, setSampai] = React.useState(() => toInputDate(new Date()));
  const [laporan, setLaporan] = React.useState<LaporanResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  const loadLaporan = React.useCallback(async (fromDate: string, toDate: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/v1/admin/laporan?dari=${encodeURIComponent(fromDate)}&sampai=${encodeURIComponent(toDate)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setLaporan(data);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/v1/admin/laporan?dari=${encodeURIComponent(dari)}&sampai=${encodeURIComponent(sampai)}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setLaporan(data);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dari, sampai]);

  const handleExportCsv = () => {
    if (!laporan) return;
    const rows: string[][] = [
      ["Kategori", "Metrik", "Nilai"],
      ["Sirkulasi", "Total Pinjaman", String(laporan.sirkulasi.total_pinjaman)],
      ["Sirkulasi", "Pinjaman Aktif", String(laporan.sirkulasi.aktif)],
      ["Sirkulasi", "Pinjaman Terlambat", String(laporan.sirkulasi.terlambat)],
      ["Sirkulasi", "Pinjaman Selesai", String(laporan.sirkulasi.selesai)],
      ["Sirkulasi", "Pengajuan Kedaluwarsa", String(laporan.sirkulasi.reservasi_kedaluwarsa)],
      ["Inventaris", "Total Eksemplar", String(laporan.inventaris.status_eksemplar.total)],
      ["Inventaris", "Tersedia", String(laporan.inventaris.status_eksemplar.tersedia)],
      ["Inventaris", "Direservasi", String(laporan.inventaris.status_eksemplar.direservasi)],
      ["Inventaris", "Dipinjam", String(laporan.inventaris.status_eksemplar.dipinjam)],
      ["Inventaris", "Rusak", String(laporan.inventaris.status_eksemplar.rusak)],
      ["Inventaris", "Hilang", String(laporan.inventaris.status_eksemplar.hilang)],
      ["Keanggotaan", "Total Warga", String(laporan.keanggotaan.total_warga)],
      ["Keanggotaan", "Akun Diblokir", String(laporan.keanggotaan.total_diblokir)],
      ["Denda", "Kasus Belum Lunas", String(laporan.denda.belum_lunas_count)],
      ["Denda", "Nominal Belum Lunas", String(laporan.denda.belum_lunas_nominal)],
      ["Denda", "Kasus Lunas Periode", String(laporan.denda.lunas_count)],
      ["Denda", "Nominal Lunas Periode", String(laporan.denda.lunas_nominal)],
    ];

    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-bilik-${dari}-sd-${sampai}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <BarChart3 className="h-7 w-7 text-primary" />
            <span>Laporan &amp; Statistik</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Ringkasan sirkulasi, kondisi koleksi, keanggotaan, dan denda berdasarkan data aktual.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor="laporan-dari" className="block text-[11px] font-semibold text-muted-foreground">
              Dari Tanggal
            </label>
            <input
              id="laporan-dari"
              type="date"
              value={dari}
              onChange={(e) => setDari(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="laporan-sampai" className="block text-[11px] font-semibold text-muted-foreground">
              Sampai Tanggal
            </label>
            <input
              id="laporan-sampai"
              type="date"
              value={sampai}
              onChange={(e) => setSampai(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadLaporan(dari, sampai)}
            disabled={isLoading}
          >
            <RefreshCw className="h-4 w-4 mr-1.5" />
            Muat Ulang
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleExportCsv}
            disabled={!laporan || isLoading}
          >
            <Download className="h-4 w-4 mr-1.5" />
            Ekspor CSV
          </Button>
        </div>
      </div>

      {isLoading || !laporan ? (
        <div className="py-12 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
        </div>
      ) : (
        <Tabs defaultValue="sirkulasi" className="space-y-4">
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="sirkulasi">Sirkulasi</TabsTrigger>
            <TabsTrigger value="inventaris">Inventaris &amp; Koleksi</TabsTrigger>
            <TabsTrigger value="keanggotaan">Keanggotaan</TabsTrigger>
            <TabsTrigger value="denda">Denda &amp; Pembayaran</TabsTrigger>
          </TabsList>

          <TabsContent value="sirkulasi" className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Total Pinjaman</div>
                <div className="text-2xl font-bold text-heading mt-1">{laporan.sirkulasi.total_pinjaman}</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Sedang Aktif</div>
                <div className="text-2xl font-bold text-primary mt-1">{laporan.sirkulasi.aktif}</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Terlambat</div>
                <div className="text-2xl font-bold text-destructive mt-1">{laporan.sirkulasi.terlambat}</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Selesai</div>
                <div className="text-2xl font-bold text-emerald-600 mt-1">{laporan.sirkulasi.selesai}</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Pengajuan Kedaluwarsa</div>
                <div className="text-2xl font-bold text-heading mt-1">{laporan.sirkulasi.reservasi_kedaluwarsa}</div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <h2 className="text-sm font-bold text-heading">Top 10 Buku Paling Sering Dipinjam</h2>
              {laporan.sirkulasi.top_buku.length === 0 ? (
                <p className="text-xs text-muted-foreground">Belum ada transaksi peminjaman pada periode ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="border-b border-border text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-4">Peringkat</th>
                        <th className="py-2 pr-4">Judul Buku</th>
                        <th className="py-2 pr-4">Penulis</th>
                        <th className="py-2 text-right">Total Dipinjam</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {laporan.sirkulasi.top_buku.map((b, idx) => (
                        <tr key={b.buku_id}>
                          <td className="py-2 pr-4 font-semibold">{idx + 1}</td>
                          <td className="py-2 pr-4 font-semibold text-heading">{b.judul}</td>
                          <td className="py-2 pr-4 text-muted-foreground">{b.penulis}</td>
                          <td className="py-2 text-right font-bold text-primary">{b.total_pinjam}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="inventaris" className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: "Total", val: laporan.inventaris.status_eksemplar.total },
                { label: "Tersedia", val: laporan.inventaris.status_eksemplar.tersedia },
                { label: "Direservasi", val: laporan.inventaris.status_eksemplar.direservasi },
                { label: "Dipinjam", val: laporan.inventaris.status_eksemplar.dipinjam },
                { label: "Rusak", val: laporan.inventaris.status_eksemplar.rusak },
                { label: "Hilang", val: laporan.inventaris.status_eksemplar.hilang },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-border bg-card p-4">
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                  <div className="text-2xl font-bold text-heading mt-1">{s.val}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <h2 className="text-sm font-bold text-heading">Eksemplar Rusak &amp; Hilang</h2>
                {laporan.inventaris.eksemplar_bermasalah.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Tidak ada eksemplar berstatus rusak atau hilang.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="border-b border-border text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-3">Barcode</th>
                          <th className="py-2 pr-3">Judul</th>
                          <th className="py-2 pr-3">Rak</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {laporan.inventaris.eksemplar_bermasalah.map((e) => (
                          <tr key={e.id}>
                            <td className="py-2 pr-3 font-mono font-semibold">{e.kode_barcode}</td>
                            <td className="py-2 pr-3 text-heading">{e.judul}</td>
                            <td className="py-2 pr-3 text-muted-foreground">{e.lokasi_rak}</td>
                            <td className="py-2">
                              <Badge variant="destructive" className="capitalize text-[10px]">
                                {e.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <h2 className="text-sm font-bold text-heading">Dead Stock (&gt; 90 Hari Tidak Dipinjam)</h2>
                {laporan.inventaris.dead_stock.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Seluruh koleksi aktif dipinjam dalam 90 hari terakhir.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="border-b border-border text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-3">Judul Buku</th>
                          <th className="py-2 pr-3">Penulis</th>
                          <th className="py-2 text-right">Eksemplar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {laporan.inventaris.dead_stock.map((d) => (
                          <tr key={d.buku_id}>
                            <td className="py-2 pr-3 font-medium text-heading">{d.judul}</td>
                            <td className="py-2 pr-3 text-muted-foreground">{d.penulis}</td>
                            <td className="py-2 text-right">{d.total_eksemplar}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <h2 className="text-sm font-bold text-heading">Ringkasan Sesi Stock Opname Terakhir</h2>
              {laporan.inventaris.ringkasan_opname.length === 0 ? (
                <p className="text-xs text-muted-foreground">Belum ada sesi stock opname yang tercatat.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="border-b border-border text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3">Kode</th>
                        <th className="py-2 pr-3">Judul Sesi</th>
                        <th className="py-2 pr-3">Petugas</th>
                        <th className="py-2 pr-3">Dipindai</th>
                        <th className="py-2 pr-3">Temuan Rusak/Hilang</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {laporan.inventaris.ringkasan_opname.map((op) => (
                        <tr key={op.id}>
                          <td className="py-2 pr-3 font-mono font-semibold">{op.kode_sesi}</td>
                          <td className="py-2 pr-3 font-medium text-heading">{op.judul}</td>
                          <td className="py-2 pr-3 text-muted-foreground">{op.petugas}</td>
                          <td className="py-2 pr-3">
                            {op.sudah_dipindai} / {op.total_item}
                          </td>
                          <td className="py-2 pr-3">
                            {op.temuan_rusak} rusak, {op.temuan_hilang} hilang
                          </td>
                          <td className="py-2">
                            <Badge variant="outline" className="capitalize text-[10px]">
                              {op.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="keanggotaan" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Total Warga Terdaftar</div>
                <div className="text-2xl font-bold text-heading mt-1">{laporan.keanggotaan.total_warga}</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Akun Sedang Diblokir</div>
                <div className="text-2xl font-bold text-destructive mt-1">{laporan.keanggotaan.total_diblokir}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <h2 className="text-sm font-bold text-heading">Top 10 Peminjam Paling Aktif</h2>
                {laporan.keanggotaan.top_peminjam.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Belum ada data peminjam pada periode ini.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="border-b border-border text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-3">Nomor Induk</th>
                          <th className="py-2 pr-3">Nama</th>
                          <th className="py-2 pr-3">Kelas/Jabatan</th>
                          <th className="py-2 text-right">Pinjaman</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {laporan.keanggotaan.top_peminjam.map((u) => (
                          <tr key={u.pengguna_id}>
                            <td className="py-2 pr-3 font-mono">{u.nomor_induk}</td>
                            <td className="py-2 pr-3 font-semibold text-heading">{u.nama_lengkap}</td>
                            <td className="py-2 pr-3 text-muted-foreground">{u.kelas_atau_jabatan}</td>
                            <td className="py-2 text-right font-bold text-primary">{u.total_pinjam}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <h2 className="text-sm font-bold text-heading">Daftar Akun Diblokir</h2>
                {laporan.keanggotaan.daftar_diblokir.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Tidak ada akun warga yang sedang diblokir.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="border-b border-border text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-3">Nomor Induk</th>
                          <th className="py-2 pr-3">Nama</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {laporan.keanggotaan.daftar_diblokir.map((u) => (
                          <tr key={u.id}>
                            <td className="py-2 pr-3 font-mono">{u.nomor_induk}</td>
                            <td className="py-2 pr-3 font-semibold text-heading">{u.nama_lengkap}</td>
                            <td className="py-2">
                              <Badge variant="destructive" className="text-[10px]">
                                {u.status_blokir}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="denda" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Kasus Belum Lunas</div>
                <div className="text-2xl font-bold text-destructive mt-1">{laporan.denda.belum_lunas_count}</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Total Denda Belum Lunas</div>
                <div className="text-2xl font-bold text-destructive mt-1">
                  Rp {laporan.denda.belum_lunas_nominal.toLocaleString("id-ID")}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Kasus Lunas (Periode)</div>
                <div className="text-2xl font-bold text-emerald-600 mt-1">{laporan.denda.lunas_count}</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs text-muted-foreground">Total Denda Masuk (Periode)</div>
                <div className="text-2xl font-bold text-emerald-600 mt-1">
                  Rp {laporan.denda.lunas_nominal.toLocaleString("id-ID")}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <h2 className="text-sm font-bold text-heading">Daftar Penunggak Denda Aktif</h2>
              {laporan.denda.penunggak_aktif.length === 0 ? (
                <p className="text-xs text-muted-foreground">Tidak ada denda belum lunas saat ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="border-b border-border text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3">Nomor Induk</th>
                        <th className="py-2 pr-3">Nama</th>
                        <th className="py-2 pr-3">Buku</th>
                        <th className="py-2 pr-3 text-right">Terlambat</th>
                        <th className="py-2 text-right">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {laporan.denda.penunggak_aktif.map((d) => (
                        <tr key={d.id}>
                          <td className="py-2 pr-3 font-mono">{d.nomor_induk}</td>
                          <td className="py-2 pr-3 font-semibold text-heading">{d.nama_lengkap}</td>
                          <td className="py-2 pr-3 text-muted-foreground">{d.judul_buku}</td>
                          <td className="py-2 pr-3 text-right">{d.hari_terlambat} hari</td>
                          <td className="py-2 text-right font-bold text-destructive">
                            Rp {d.nominal.toLocaleString("id-ID")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
