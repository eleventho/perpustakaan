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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BulkActionToolbar } from "@/components/admin/bulk-action-toolbar";
import { PaginationControls } from "@/components/admin/pagination-controls";
import { BookOpen, MoreHorizontal, Search, Plus } from "lucide-react";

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
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalBooks, setTotalBooks] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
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
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = React.useState(false);

  const loadBooks = React.useCallback(async (requestedPage: number, requestedSearch: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        limit: "25",
      });
      if (requestedSearch.trim()) params.set("q", requestedSearch.trim());
      const res = await fetch(`/api/v1/admin/buku?${params}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Respons daftar buku gagal dimuat.");
      const data = await res.json();
      setBooks(Array.isArray(data.data) ? data.data : []);
      setCategories(Array.isArray(data.kategori) ? data.kategori : []);
      setTotalPages(Math.max(Number(data.pagination?.total_pages) || 1, 1));
      setTotalBooks(Number(data.pagination?.total) || 0);
      if (data.kategori?.[0]?.id) {
        setKategoriId((current) => current || data.kategori[0].id);
      }
    } catch (error) {
      console.error("Gagal memuat daftar buku:", error);
      setLoadError("Daftar buku tidak dapat dimuat. Coba muat ulang.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBooks(page, search);
    }, search.trim() ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [loadBooks, page, search]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSelectedIds(new Set()), 0);
    return () => window.clearTimeout(timer);
  }, [page, search]);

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
      setPage(1);
      await loadBooks(1, search);
      toast({ message: "Buku berhasil ditambahkan.", variant: "success" });
    } catch (error) {
      console.error("Penambahan buku gagal:", error);
      toast({ message: "Gagal terhubung ke server saat menyimpan buku.", variant: "error" });
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  const filtered = books;
  const allSelected = filtered.length > 0 && filtered.every((b) => selectedIds.has(b.id));
  const toggleSelected = (id: string) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelectedIds((current) => {
    const next = new Set(current);
    if (allSelected) filtered.forEach((b) => next.delete(b.id));
    else filtered.forEach((b) => next.add(b.id));
    return next;
  });
  const exportSelected = () => {
    const rows = books.filter((b) => selectedIds.has(b.id));
    const csv = [["judul", "penulis", "isbn", "kategori", "eksemplar"].join(","), ...rows.map((b) =>
      [b.judul, b.penulis, b.isbn, b.kategori_nama, `${b.eksemplar_tersedia}/${b.total_eksemplar}`]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")
    )].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "buku-terpilih.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const deleteSelected = async () => {
    if (isBulkDeleting || selectedIds.size === 0) return;
    setIsBulkDeleting(true);
    let failed = 0;
    for (const id of selectedIds) {
      const res = await fetch(`/api/v1/admin/buku/${id}`, { method: "DELETE" });
      if (!res.ok) failed += 1;
    }
    await loadBooks(page, search);
    setSelectedIds(new Set());
    toast({
      message: failed ? `${failed} buku gagal diarsipkan.` : "Buku terpilih berhasil diarsipkan.",
      variant: failed ? "error" : "success",
    });
    setIsBulkDeleting(false);
  };
  const deleteOne = async (id: string) => {
    if (isBulkDeleting) return;
    const res = await fetch(`/api/v1/admin/buku/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({ message: data?.detail || "Gagal mengarsipkan buku.", variant: "error" });
      return;
    }
    await loadBooks(page, search);
    toast({ message: "Buku berhasil diarsipkan.", variant: "success" });
  };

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
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul, penulis, atau ISBN..."
            aria-label="Cari judul, penulis, atau ISBN"
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs"
          />
        </div>

        <BulkActionToolbar count={selectedIds.size} noun="buku" onExport={exportSelected} onClear={() => setSelectedIds(new Set())}>
          <Button type="button" size="sm" variant="outline" disabled={isBulkDeleting} onClick={deleteSelected} className="h-8 text-destructive">
            Arsipkan Terpilih
          </Button>
        </BulkActionToolbar>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="w-10 py-3 px-4"><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Pilih semua buku yang ditampilkan" className="h-4 w-4" /></th>
                <th className="py-3 px-4">Buku</th>
                <th className="py-3 px-4">ISBN</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Eksemplar</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-destructive">
                    {loadError}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Tidak ada buku yang cocok.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-muted/40">
                    <td className="py-3 px-4"><input type="checkbox" checked={selectedIds.has(b.id)} onChange={() => toggleSelected(b.id)} aria-label={`Pilih buku ${b.judul}`} className="h-4 w-4" /></td>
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
                    <td className="py-3 px-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Aksi buku ${b.judul}`} className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => toggleSelected(b.id)}>Pilih buku</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => deleteOne(b.id)} className="text-destructive">Arsipkan buku</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationControls
          page={page}
          totalPages={totalPages}
          total={totalBooks}
          limit={25}
          itemCount={books.length}
          label="Halaman daftar buku"
          onPageChange={setPage}
        />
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
