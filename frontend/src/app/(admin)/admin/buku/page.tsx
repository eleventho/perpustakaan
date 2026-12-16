"use client";

import * as React from "react";
import { BookCover } from "@/components/media/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BookOpen, Search, Plus } from "lucide-react";

interface AdminBookRow {
  id: string;
  judul: string;
  penulis: string;
  penerbit: string;
  tahun: number;
  isbn: string;
  nomor_panggil: string;
  cover_url: string;
  kategori_id: string;
  kategori_nama: string;
  total_eksemplar: number;
  eksemplar_tersedia: number;
}

interface KategoriOption {
  id: string;
  nama: string;
  slug: string;
}

export default function AdminBukuPage() {
  const { toast } = useToast();
  const [books, setBooks] = React.useState<AdminBookRow[]>([]);
  const [categories, setCategories] = React.useState<KategoriOption[]>([]);
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [isSubmittingAdd, setIsSubmittingAdd] = React.useState(false);

  const [judul, setJudul] = React.useState("");
  const [penulis, setPenulis] = React.useState("");
  const [penerbit, setPenerbit] = React.useState("");
  const [tahun, setTahun] = React.useState(2026);
  const [isbn, setIsbn] = React.useState("");
  const [sinopsis, setSinopsis] = React.useState("");
  const [coverUrl, setCoverUrl] = React.useState("/images/defaults/cover-umum.webp");
  const [kategoriId, setKategoriId] = React.useState("");
  const [jumlahEksemplar, setJumlahEksemplar] = React.useState(1);

  const loadBooks = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/admin/buku", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setBooks(data.data || []);
        setCategories(data.kategori || []);
        if (data.kategori?.[0]?.id && !kategoriId) {
          setKategoriId(data.kategori[0].id);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [kategoriId]);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/admin/buku", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setBooks(data.data || []);
        setCategories(data.kategori || []);
        if (data.kategori?.[0]?.id) {
          setKategoriId((prev) => prev || data.kategori[0].id);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAdd) return;
    setIsSubmittingAdd(true);
    try {
      const res = await fetch("/api/v1/admin/buku", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          judul,
          penulis,
          penerbit,
          tahun_terbit: tahun,
          isbn,
          sinopsis,
          cover_url: coverUrl,
          kategori_id: kategoriId,
          jumlah_eksemplar_awal: jumlahEksemplar,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal menyimpan buku.", variant: "error" });
        return;
      }

      setIsAddOpen(false);
      setJudul("");
      setPenulis("");
      setPenerbit("");
      setIsbn("");
      setSinopsis("");
      await loadBooks();
      toast({ message: "Buku berhasil ditambahkan.", variant: "success" });
    } catch (error) {
      console.error("Penambahan buku gagal:", error);
      toast({ message: "Gagal terhubung ke server saat menyimpan buku.", variant: "error" });
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  const filtered = books.filter((b) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      b.judul.toLowerCase().includes(q) ||
      b.penulis.toLowerCase().includes(q) ||
      b.isbn.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <BookOpen className="h-7 w-7 text-primary" />
          <span>Katalog Buku</span>
        </h1>

        <Button onClick={() => setIsAddOpen(true)} className="text-xs font-semibold gap-1.5">
          <Plus className="h-4 w-4" />
          <span>Tambah Buku</span>
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, penulis, atau ISBN..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Buku</th>
                <th className="py-3 px-4">ISBN</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Eksemplar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 shrink-0">
                          <BookCover src={b.cover_url} judul={b.judul} className="rounded-xs" />
                        </div>
                        <div>
                          <div className="font-bold text-heading">{b.judul}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {b.penulis} · {b.penerbit} ({b.tahun})
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">{b.isbn}</td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="text-[11px]">
                        {b.kategori_nama}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      {b.eksemplar_tersedia} / {b.total_eksemplar} tersedia
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog
        open={isAddOpen}
        onOpenChange={(open) => {
          if (open || !isSubmittingAdd) setIsAddOpen(open);
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tambah Judul Buku</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddSubmit} className="space-y-3 py-2">
            <input
              type="text"
              required
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Judul Buku"
              className="w-full rounded-md border border-border px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={penulis}
                onChange={(e) => setPenulis(e.target.value)}
                placeholder="Penulis"
                className="w-full rounded-md border border-border px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={penerbit}
                onChange={(e) => setPenerbit(e.target.value)}
                placeholder="Penerbit"
                className="w-full rounded-md border border-border px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="number"
                required
                value={tahun}
                onChange={(e) => setTahun(Number(e.target.value))}
                placeholder="Tahun"
                className="w-full rounded-md border border-border px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
                placeholder="ISBN"
                className="w-full rounded-md border border-border px-3 py-2 text-xs font-mono"
              />
              <input
                type="number"
                min={0}
                max={50}
                value={jumlahEksemplar}
                onChange={(e) => setJumlahEksemplar(Number(e.target.value))}
                placeholder="Eksemplar"
                className="w-full rounded-md border border-border px-3 py-2 text-xs"
              />
            </div>
            <select
              value={kategoriId}
              onChange={(e) => setKategoriId(e.target.value)}
              className="w-full rounded-md border border-border px-3 py-2 text-xs"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="URL / Path Cover"
              className="w-full rounded-md border border-border px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={sinopsis}
              onChange={(e) => setSinopsis(e.target.value)}
              placeholder="Sinopsis buku..."
              className="w-full rounded-md border border-border px-3 py-2 text-xs"
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAddOpen(false)}
                disabled={isSubmittingAdd}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                loading={isSubmittingAdd}
                loadingText="Menyimpan buku..."
              >
                Simpan Buku
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
