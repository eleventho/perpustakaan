"use client";

import * as React from "react";
import { BookCover } from "@/components/media/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Archive, BookOpen, MoreHorizontal, Search, Plus, RotateCcw, Trash2 } from "lucide-react";

interface AdminBookRow {
  id: string;
  judul: string;
  penulis: string;
  penerbit: string;
  tahun: number;
  isbn: string | null;
  nomor_panggil: string;
  kode_ddc: string | null;
  status_ddc: "belum_ditinjau" | "terverifikasi";
  sumber_kode_ddc: string | null;
  ddc_diverifikasi_pada: string | null;
  archived_at: string | null;
  sinopsis: string;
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

type DdcStatusFilter = "semua" | "belum_ditinjau" | "terverifikasi";
type ArchiveFilter = "semua" | "aktif" | "arsip";
type LifecycleAction = {
  type: "archive" | "restore" | "permanent-delete";
  book: AdminBookRow;
};

const formatDdcVerificationDate = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

export default function AdminBukuPage() {
  const { toast } = useToast();
  const [books, setBooks] = React.useState<AdminBookRow[]>([]);
  const [categories, setCategories] = React.useState<KategoriOption[]>([]);
  const [search, setSearch] = React.useState("");
  const [statusDdcFilter, setStatusDdcFilter] = React.useState<DdcStatusFilter>("semua");
  const [archiveFilter, setArchiveFilter] = React.useState<ArchiveFilter>("semua");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalBooks, setTotalBooks] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [isSubmittingAdd, setIsSubmittingAdd] = React.useState(false);
  const [editingBookId, setEditingBookId] = React.useState<string | null>(null);

  const [judul, setJudul] = React.useState("");
  const [penulis, setPenulis] = React.useState("");
  const [penerbit, setPenerbit] = React.useState("");
  const [tahun, setTahun] = React.useState(2026);
  const [isbn, setIsbn] = React.useState("");
  const [nomorPanggil, setNomorPanggil] = React.useState("");
  const [kodeDdc, setKodeDdc] = React.useState("");
  const [statusDdc, setStatusDdc] = React.useState<"belum_ditinjau" | "terverifikasi">("belum_ditinjau");
  const [sumberKodeDdc, setSumberKodeDdc] = React.useState("");
  const [ddcVerifiedAt, setDdcVerifiedAt] = React.useState<string | null>(null);
  const [sinopsis, setSinopsis] = React.useState("");
  const [coverUrl, setCoverUrl] = React.useState("/images/defaults/cover-umum.webp");
  const [kategoriId, setKategoriId] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = React.useState(false);
  const [lifecycleAction, setLifecycleAction] = React.useState<LifecycleAction | null>(null);
  const [archiveReason, setArchiveReason] = React.useState("");
  const [permanentConfirmText, setPermanentConfirmText] = React.useState("");
  const [isLifecycleBusy, setIsLifecycleBusy] = React.useState(false);

  const loadBooks = React.useCallback(async (
    requestedPage: number,
    requestedSearch: string,
    requestedDdcStatus: DdcStatusFilter,
    requestedArchiveStatus: ArchiveFilter
  ) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        limit: "25",
      });
      if (requestedSearch.trim()) params.set("q", requestedSearch.trim());
      if (requestedDdcStatus !== "semua") {
        params.set("status_ddc", requestedDdcStatus);
      }
      params.set("status_arsip", requestedArchiveStatus);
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
      void loadBooks(page, search, statusDdcFilter, archiveFilter);
    }, search.trim() ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [loadBooks, page, search, statusDdcFilter, archiveFilter]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSelectedIds(new Set()), 0);
    return () => window.clearTimeout(timer);
  }, [page, search, statusDdcFilter, archiveFilter]);

  const resetBookForm = () => {
    setEditingBookId(null);
    setJudul("");
    setPenulis("");
    setPenerbit("");
    setTahun(2026);
    setIsbn("");
    setNomorPanggil("");
    setKodeDdc("");
    setStatusDdc("belum_ditinjau");
    setSumberKodeDdc("");
    setDdcVerifiedAt(null);
    setSinopsis("");
    setCoverUrl("/images/defaults/cover-umum.webp");
  };

  const openAddForm = () => {
    resetBookForm();
    setIsAddOpen(true);
  };

  const openEditForm = (book: AdminBookRow) => {
    setEditingBookId(book.id);
    setJudul(book.judul);
    setPenulis(book.penulis);
    setPenerbit(book.penerbit);
    setTahun(book.tahun);
    setIsbn(book.isbn ?? "");
    setNomorPanggil(book.nomor_panggil === "-" ? "" : book.nomor_panggil);
    setKodeDdc(book.kode_ddc ?? "");
    setStatusDdc(book.status_ddc);
    setSumberKodeDdc(book.sumber_kode_ddc ?? "");
    setDdcVerifiedAt(book.ddc_diverifikasi_pada);
    setSinopsis(book.sinopsis);
    setCoverUrl(book.cover_url);
    setKategoriId(book.kategori_id);
    setIsAddOpen(true);
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAdd) return;
    setIsSubmittingAdd(true);
    try {
      const res = await fetch(
        editingBookId ? `/api/v1/admin/buku/${editingBookId}` : "/api/v1/admin/buku",
        {
          method: editingBookId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            judul,
            penulis,
            penerbit,
            tahun_terbit: tahun,
            isbn,
            nomor_panggil: nomorPanggil,
            kode_ddc: kodeDdc,
            status_ddc: statusDdc,
            sumber_kode_ddc: sumberKodeDdc,
            sinopsis,
            cover_url: coverUrl,
            kategori_id: kategoriId,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal menyimpan metadata buku.", variant: "error" });
        return;
      }

      setIsAddOpen(false);
      resetBookForm();
      setPage(1);
      await loadBooks(1, search, statusDdcFilter, archiveFilter);
      toast({
        message: editingBookId ? "Metadata buku berhasil diperbarui." : "Buku berhasil ditambahkan.",
        variant: "success",
      });
    } catch (error) {
      console.error("Penyimpanan metadata buku gagal:", error);
      toast({ message: "Gagal terhubung ke server saat menyimpan buku.", variant: "error" });
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  const filtered = books;
  const selectableBooks = filtered.filter((book) => !book.archived_at);
  const allSelected = selectableBooks.length > 0 && selectableBooks.every((book) => selectedIds.has(book.id));
  const toggleSelected = (id: string) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelectedIds((current) => {
    const next = new Set(current);
    if (allSelected) selectableBooks.forEach((b) => next.delete(b.id));
    else selectableBooks.forEach((b) => next.add(b.id));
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
    const selectedCount = selectedIds.size;
    setIsBulkDeleting(true);
    let failed = 0;
    try {
      for (const id of selectedIds) {
        try {
          const res = await fetch(`/api/v1/admin/buku/${id}/arsip`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
          if (!res.ok) failed += 1;
        } catch (error) {
          console.error(`Gagal mengarsipkan buku ${id}:`, error);
          failed += 1;
        }
      }
      await loadBooks(page, search, statusDdcFilter, archiveFilter);
      setSelectedIds(new Set());
      toast({
        message: failed ? `${failed} dari ${selectedCount} buku gagal diarsipkan.` : "Buku terpilih berhasil diarsipkan.",
        variant: failed ? "error" : "success",
      });
    } finally {
      setIsBulkDeleting(false);
    }
  };
  const openLifecycleDialog = (action: LifecycleAction) => {
    setArchiveReason("");
    setPermanentConfirmText("");
    setLifecycleAction(action);
  };
  const runLifecycleAction = async () => {
    if (!lifecycleAction || isLifecycleBusy) return;
    setIsLifecycleBusy(true);
    try {
      const { book, type } = lifecycleAction;
      const path = type === "archive"
        ? `/api/v1/admin/buku/${book.id}/arsip`
        : type === "restore"
          ? `/api/v1/admin/buku/${book.id}/pulihkan`
          : `/api/v1/admin/buku/${book.id}/hapus-permanen`;
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        ...(type === "archive"
          ? { body: JSON.stringify({ alasan: archiveReason }) }
          : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Aksi katalog gagal.", variant: "error" });
        return;
      }
      await loadBooks(page, search, statusDdcFilter, archiveFilter);
      setLifecycleAction(null);
      setSelectedIds((current) => {
        const next = new Set(current);
        next.delete(book.id);
        return next;
      });
      setArchiveReason("");
      setPermanentConfirmText("");
      toast({
        message: type === "archive"
          ? "Buku berhasil diarsipkan; reservasi aktif dibatalkan."
          : type === "restore"
            ? "Buku berhasil dipulihkan ke katalog aktif."
            : "Buku berhasil dihapus permanen.",
        variant: "success",
      });
    } catch (error) {
      console.error("Aksi lifecycle katalog gagal:", error);
      toast({ message: "Gagal terhubung ke server saat memproses aksi katalog.", variant: "error" });
    } finally {
      setIsLifecycleBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <BookOpen className="h-7 w-7 text-primary" />
          <span>Katalog Buku</span>
        </h1>

        <Button onClick={openAddForm} className="min-h-11 gap-1.5 text-xs font-semibold">
          <Plus className="h-4 w-4" />
          <span>Tambah Buku</span>
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <Tabs
          value={archiveFilter}
          onValueChange={(value) => {
            setArchiveFilter(value as ArchiveFilter);
            setPage(1);
          }}
        >
          <TabsList aria-label="Filter status arsip buku">
            <TabsTrigger value="semua">Semua</TabsTrigger>
            <TabsTrigger value="aktif">Aktif</TabsTrigger>
            <TabsTrigger value="arsip">Arsip</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem]">
          <label htmlFor="admin-book-search" className="space-y-1.5 text-xs font-medium text-foreground">
            <span>Cari koleksi</span>
            <span className="relative block">
              <Search aria-hidden="true" className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                id="admin-book-search"
                name="q"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Judul, penulis, atau ISBN"
                className="min-h-11 w-full rounded-lg border border-border bg-background py-2 pl-9 pr-4 text-xs"
              />
            </span>
          </label>
          <label htmlFor="admin-book-ddc-filter" className="space-y-1.5 text-xs font-medium text-foreground">
            <span>Status DDC</span>
            <select
              id="admin-book-ddc-filter"
              name="status_ddc"
              value={statusDdcFilter}
              onChange={(event) => {
                setStatusDdcFilter(event.target.value as DdcStatusFilter);
                setPage(1);
              }}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-xs"
            >
              <option value="semua">Semua status</option>
              <option value="belum_ditinjau">Belum ditinjau</option>
              <option value="terverifikasi">Terverifikasi</option>
            </select>
          </label>
        </div>

        <BulkActionToolbar count={selectedIds.size} noun="buku" onExport={exportSelected} onClear={() => setSelectedIds(new Set())}>
          <Button type="button" size="sm" variant="outline" disabled={isBulkDeleting} onClick={deleteSelected} className="min-h-11 text-destructive">
            Arsipkan Terpilih
          </Button>
        </BulkActionToolbar>
        <div
          role="region"
          aria-label="Daftar katalog buku"
          tabIndex={0}
          className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <table className="w-full text-left text-xs border-collapse">
            <caption className="sr-only">Daftar buku katalog</caption>
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th scope="col" className="w-12 py-3 px-2">
                  <label className="flex min-h-11 min-w-11 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      disabled={selectableBooks.length === 0}
                      onChange={toggleAll}
                      aria-label="Pilih semua buku aktif yang ditampilkan"
                      className="h-4 w-4"
                    />
                  </label>
                </th>
                <th scope="col" className="py-3 px-4">Buku</th>
                <th scope="col" className="py-3 px-4">Status</th>
                <th scope="col" className="py-3 px-4">ISBN</th>
                <th scope="col" className="py-3 px-4">Klasifikasi DDC</th>
                <th scope="col" className="py-3 px-4">Kategori Tematik</th>
                <th scope="col" className="py-3 px-4">Eksemplar</th>
                <th scope="col" className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted-foreground">
                    Memuat data...
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-destructive">
                    {loadError}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted-foreground">
                    Tidak ada buku yang cocok.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-muted/40">
                    <td className="py-3 px-2">
                      <label className="flex min-h-11 min-w-11 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(b.id)}
                          onChange={() => toggleSelected(b.id)}
                          disabled={Boolean(b.archived_at)}
                          aria-label={`Pilih buku ${b.judul}`}
                          className="h-4 w-4"
                        />
                      </label>
                    </td>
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
                          <div className="text-[11px] text-muted-foreground">
                            Nomor panggil {b.nomor_panggil || "belum diisi"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={b.archived_at ? "perhatian" : "tersedia"}>
                        {b.archived_at ? "Arsip" : "Aktif"}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 font-mono">{b.isbn || "—"}</td>
                    <td className="max-w-64 py-3 px-4">
                      <div className="space-y-1.5">
                        <div className="font-mono font-semibold text-foreground">{b.kode_ddc || "Belum diisi"}</div>
                        <Badge
                          variant={b.status_ddc === "terverifikasi" ? "tersedia" : "perhatian"}
                          className="text-[11px]"
                        >
                          {b.status_ddc === "terverifikasi" ? "Terverifikasi" : "Belum ditinjau"}
                        </Badge>
                        {b.sumber_kode_ddc && (
                          <p className="break-words text-[11px] text-muted-foreground">
                            Sumber: {b.sumber_kode_ddc}
                          </p>
                        )}
                        {b.ddc_diverifikasi_pada && (
                          <time
                            dateTime={b.ddc_diverifikasi_pada}
                            className="block text-[11px] text-muted-foreground"
                          >
                            {formatDdcVerificationDate.format(new Date(b.ddc_diverifikasi_pada))}
                          </time>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="text-[11px]">
                        Tema: {b.kategori_nama}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      {b.eksemplar_tersedia} / {b.total_eksemplar} tersedia
                    </td>
                    <td className="py-3 px-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Aksi buku ${b.judul}`} className="h-11 w-11">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {!b.archived_at && (
                            <DropdownMenuItem onSelect={() => toggleSelected(b.id)}>Pilih buku</DropdownMenuItem>
                          )}
                          <DropdownMenuItem onSelect={() => openEditForm(b)}>Edit metadata katalog</DropdownMenuItem>
                          {b.archived_at ? (
                            <>
                              <DropdownMenuItem onSelect={() => openLifecycleDialog({ type: "restore", book: b })}>
                                <RotateCcw aria-hidden="true" className="mr-2 h-4 w-4" />
                                Pulihkan buku
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => openLifecycleDialog({ type: "permanent-delete", book: b })}
                                className="text-destructive"
                              >
                                <Trash2 aria-hidden="true" className="mr-2 h-4 w-4" />
                                Hapus permanen
                              </DropdownMenuItem>
                            </>
                          ) : (
                            <DropdownMenuItem
                              onSelect={() => openLifecycleDialog({ type: "archive", book: b })}
                              className="text-destructive"
                            >
                              <Archive aria-hidden="true" className="mr-2 h-4 w-4" />
                              Arsipkan buku
                            </DropdownMenuItem>
                          )}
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
            <DialogTitle>{editingBookId ? "Edit Metadata Buku" : "Tambah Judul Buku"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleBookSubmit} className="space-y-3 py-2">
            <h2 className="border-b border-border pb-2 text-sm font-semibold">Bibliografi</h2>
            <label htmlFor="admin-book-title" className="block space-y-1 text-xs font-medium text-foreground">
              <span>Judul buku</span>
              <input
                id="admin-book-title"
                name="judul"
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label htmlFor="admin-book-author" className="block space-y-1 text-xs font-medium text-foreground">
                <span>Penulis</span>
                <input
                  id="admin-book-author"
                  name="penulis"
                  type="text"
                  required
                  value={penulis}
                  onChange={(e) => setPenulis(e.target.value)}
                  className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <label htmlFor="admin-book-publisher" className="block space-y-1 text-xs font-medium text-foreground">
                <span>Penerbit</span>
                <input
                  id="admin-book-publisher"
                  name="penerbit"
                  type="text"
                  required
                  value={penerbit}
                  onChange={(e) => setPenerbit(e.target.value)}
                  className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label htmlFor="admin-book-year" className="block space-y-1 text-xs font-medium text-foreground">
                <span>Tahun terbit</span>
                <input
                  id="admin-book-year"
                  name="tahun_terbit"
                  type="number"
                  min={1900}
                  max={2100}
                  step={1}
                  required
                  value={tahun}
                  onChange={(e) => setTahun(Number(e.target.value))}
                  className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <label htmlFor="admin-book-isbn" className="block space-y-1 text-xs font-medium text-foreground">
                <span>ISBN (opsional)</span>
                <input
                  id="admin-book-isbn"
                  name="isbn"
                  type="text"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  placeholder="Kosongkan jika tidak tersedia"
                  className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm"
                />
              </label>
            </div>
            <h2 className="mt-4 border-b border-border pb-2 text-sm font-semibold">Klasifikasi</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label htmlFor="admin-book-ddc" className="block space-y-1 text-xs font-medium text-foreground">
                <span>Kode DDC</span>
                <input
                  id="admin-book-ddc"
                  name="kode_ddc"
                  type="text"
                  value={kodeDdc}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setKodeDdc(nextCode);
                    if (nextCode !== kodeDdc) {
                      setSumberKodeDdc("");
                      setDdcVerifiedAt(null);
                      if (statusDdc === "terverifikasi") setStatusDdc("belum_ditinjau");
                    }
                  }}
                  required={statusDdc === "terverifikasi"}
                  placeholder="Contoh: 800 atau 899.2213"
                  pattern="[0-9]{3}([.][0-9]{1,12})?"
                  maxLength={16}
                  className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm"
                />
              </label>
              <label htmlFor="admin-book-call-number" className="block space-y-1 text-xs font-medium text-foreground">
                <span>Nomor panggil lokal</span>
                <input
                  id="admin-book-call-number"
                  name="nomor_panggil"
                  type="text"
                  value={nomorPanggil}
                  onChange={(e) => setNomorPanggil(e.target.value)}
                  placeholder="Contoh: 813.02 TER p"
                  className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label htmlFor="admin-book-ddc-status" className="block space-y-1 text-xs font-medium text-foreground">
                <span>Status klasifikasi DDC</span>
                <select
                  id="admin-book-ddc-status"
                  name="status_ddc"
                  value={statusDdc}
                  onChange={(e) => setStatusDdc(e.target.value as "belum_ditinjau" | "terverifikasi")}
                  className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="belum_ditinjau">Belum ditinjau</option>
                  <option value="terverifikasi">Terverifikasi</option>
                </select>
              </label>
              <label htmlFor="admin-book-ddc-source" className="block space-y-1 text-xs font-medium text-foreground">
                <span>Sumber verifikasi DDC{statusDdc === "terverifikasi" ? " (wajib)" : ""}</span>
                <input
                  id="admin-book-ddc-source"
                  name="sumber_kode_ddc"
                  type="text"
                  value={sumberKodeDdc}
                  onChange={(e) => {
                    if (e.target.value !== sumberKodeDdc) setDdcVerifiedAt(null);
                    setSumberKodeDdc(e.target.value);
                  }}
                  placeholder="Contoh: katalog Perpusnas, rekaman MARC"
                  maxLength={500}
                  required={statusDdc === "terverifikasi"}
                  className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
            </div>
            {editingBookId && statusDdc === "terverifikasi" && ddcVerifiedAt && (
              <p className="text-[11px] text-muted-foreground">
                Terakhir diverifikasi{" "}
                <time dateTime={ddcVerifiedAt}>
                  {formatDdcVerificationDate.format(new Date(ddcVerifiedAt))}
                </time>
              </p>
            )}
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Kode yang belum diverifikasi tidak dipakai untuk filter publik. Perubahan kode membatalkan verifikasi sebelumnya.
            </p>
            <label htmlFor="admin-book-category" className="block space-y-1 text-xs font-medium">
              <span>Kategori tematik (sekunder)</span>
              <select
                id="admin-book-category"
                name="kategori_id"
                value={kategoriId}
                onChange={(e) => setKategoriId(e.target.value)}
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </label>
            <h2 className="mt-4 border-b border-border pb-2 text-sm font-semibold">Deskripsi dan sampul</h2>
            <label htmlFor="admin-book-cover" className="block space-y-1 text-xs font-medium text-foreground">
              <span>Path sampul</span>
              <input
                id="admin-book-cover"
                name="cover_url"
                type="text"
                required
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </label>
            <label htmlFor="admin-book-synopsis" className="block space-y-1 text-xs font-medium text-foreground">
              <span>Sinopsis</span>
              <textarea
                id="admin-book-synopsis"
                name="sinopsis"
                required={!editingBookId}
                rows={3}
                value={sinopsis}
                onChange={(e) => setSinopsis(e.target.value)}
                className="min-h-24 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11"
                onClick={() => {
                  setIsAddOpen(false);
                  resetBookForm();
                }}
                disabled={isSubmittingAdd}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                className="min-h-11"
                loading={isSubmittingAdd}
                loadingText="Menyimpan metadata..."
              >
                {editingBookId ? "Simpan Perubahan" : "Simpan Buku"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={lifecycleAction !== null}
        onOpenChange={(open) => {
          if (!open && !isLifecycleBusy) {
            setLifecycleAction(null);
            setArchiveReason("");
            setPermanentConfirmText("");
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {lifecycleAction?.type === "archive"
                ? "Arsipkan Buku"
                : lifecycleAction?.type === "restore"
                  ? "Pulihkan Buku"
                  : "Hapus Buku Permanen"}
            </DialogTitle>
            <DialogDescription>
              {lifecycleAction?.type === "archive"
                ? "Judul tidak lagi tampil atau dapat dipesan warga. Reservasi aktif akan dibatalkan dan pemohon diberi notifikasi."
                : lifecycleAction?.type === "restore"
                  ? "Judul kembali ke katalog warga. Reservasi yang dibatalkan tidak akan diaktifkan kembali."
                  : "Tindakan ini tidak dapat dibatalkan. Riwayat yang harus dipertahankan akan membuat penghapusan ditolak."}
            </DialogDescription>
          </DialogHeader>
          {lifecycleAction?.type === "archive" && (
            <label htmlFor="archive-reason" className="block space-y-1.5 text-sm font-medium">
              <span>Alasan arsip (opsional)</span>
              <textarea
                id="archive-reason"
                value={archiveReason}
                maxLength={300}
                onChange={(event) => setArchiveReason(event.target.value)}
                rows={3}
                className="min-h-24 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                placeholder="Contoh: koleksi ditarik karena kondisi fisik tidak layak"
              />
            </label>
          )}
          {lifecycleAction?.type === "permanent-delete" && (
            <label htmlFor="confirm-permanent-delete" className="block space-y-1.5 text-sm font-medium">
              <span>Ketik judul buku untuk mengonfirmasi: {lifecycleAction.book.judul}</span>
              <input
                id="confirm-permanent-delete"
                value={permanentConfirmText}
                onChange={(event) => setPermanentConfirmText(event.target.value)}
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                autoComplete="off"
              />
            </label>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={isLifecycleBusy}
              onClick={() => {
                setLifecycleAction(null);
                setArchiveReason("");
                setPermanentConfirmText("");
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant={lifecycleAction?.type === "restore" ? "default" : "destructive"}
              className="min-h-11"
              loading={isLifecycleBusy}
              disabled={
                !lifecycleAction ||
                isLifecycleBusy ||
                (lifecycleAction.type === "permanent-delete" &&
                  permanentConfirmText !== lifecycleAction.book.judul)
              }
              onClick={() => void runLifecycleAction()}
            >
              {lifecycleAction?.type === "archive"
                ? "Arsipkan"
                : lifecycleAction?.type === "restore"
                  ? "Pulihkan"
                  : "Hapus Permanen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
