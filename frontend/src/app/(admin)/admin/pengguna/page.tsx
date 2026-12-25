"use client";

import * as React from "react";
import { UserAvatar } from "@/components/media/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PaginationControls } from "@/components/admin/pagination-controls";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Users,
  Search,
  Plus,
  KeyRound,
  Lock,
  Unlock,
  ShieldAlert,
  ShieldCheck,
  MoreHorizontal,
  Trash2,
  RotateCcw,
  Eye,
} from "lucide-react";

interface AdminUserRow {
  id: string;
  nomor_induk: string;
  nama_lengkap: string;
  email: string | null;
  jabatan: "siswa" | "guru" | "staf";
  kelas: string;
  jurusan: string;
  peran: string[];
  is_admin_master: boolean;
  status_blokir: string;
  denda_aktif: number;
  pinjaman_aktif_count: number;
}

export default function ManajemenPenggunaPage() {
  const [users, setUsers] = React.useState<AdminUserRow[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<"semua" | "warga" | "admin" | "admin_master">("semua");
  const [notification, setNotification] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalUsers, setTotalUsers] = React.useState(0);

  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [newNama, setNewNama] = React.useState("");
  const [newIdentitas, setNewIdentitas] = React.useState("");
  const [newJabatan, setNewJabatan] = React.useState<"siswa" | "guru" | "staf">("siswa");
  const [newKelas, setNewKelas] = React.useState("");
  const [newJurusan, setNewJurusan] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [newPeran, setNewPeran] = React.useState<"warga" | "admin">("warga");

  const [resetTarget, setResetTarget] = React.useState<AdminUserRow | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = React.useState("");
  const [pendingBlockUserId, setPendingBlockUserId] = React.useState<string | null>(null);
  const [isSubmittingReset, setIsSubmittingReset] = React.useState(false);
  const [isSubmittingAdd, setIsSubmittingAdd] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = React.useState<"reset_password" | "blokir" | "buka_blokir" | "hapus" | null>(null);
  const [bulkConfirmation, setBulkConfirmation] = React.useState("");
  const [isSubmittingBulk, setIsSubmittingBulk] = React.useState(false);

  const loadUsers = React.useCallback(async (
    requestedPage: number,
    requestedSearch: string,
    requestedRole: typeof roleFilter
  ) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        limit: "50",
      });
      if (requestedSearch.trim()) params.set("q", requestedSearch.trim());
      if (requestedRole !== "semua") params.set("peran", requestedRole);
      const res = await fetch(`/api/v1/admin/pengguna?${params}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Respons daftar pengguna gagal dimuat.");
      const data = await res.json();
      setUsers(Array.isArray(data.data) ? data.data : []);
      setTotalPages(Math.max(Number(data.pagination?.total_pages) || 1, 1));
      setTotalUsers(Number(data.pagination?.total) || 0);
    } catch (error) {
      console.error("Gagal memuat daftar pengguna:", error);
      setLoadError("Daftar pengguna tidak dapat dimuat. Coba muat ulang.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers(page, searchQuery, roleFilter);
    }, searchQuery.trim() ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadUsers, page, roleFilter, searchQuery]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSelectedIds(new Set()), 0);
    return () => window.clearTimeout(timer);
  }, [page, roleFilter, searchQuery]);

  const handleToggleBlock = async (u: AdminUserRow) => {
    if (pendingBlockUserId) return;
    setPendingBlockUserId(u.id);
    try {
      const res = await fetch(`/api/v1/admin/pengguna/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_blokir" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotification(data?.detail || "Gagal mengubah status blokir.");
        return;
      }
      setNotification(`Status blokir ${u.nama_lengkap} diperbarui.`);
      await loadUsers(page, searchQuery, roleFilter);
    } catch (error) {
      console.error("Perubahan blokir pengguna gagal:", error);
      setNotification("Gagal terhubung ke server saat mengubah status blokir.");
    } finally {
      setPendingBlockUserId(null);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || isSubmittingReset) return;
    setIsSubmittingReset(true);
    try {
      const res = await fetch(`/api/v1/admin/pengguna/${resetTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_password", password_baru: resetPasswordVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotification(data?.detail || "Gagal mereset kata sandi.");
        return;
      }
      setNotification(`Kata sandi ${resetTarget.nama_lengkap} berhasil direset.`);
      setResetTarget(null);
      setResetPasswordVal("");
    } catch (error) {
      console.error("Reset kata sandi pengguna gagal:", error);
      setNotification("Gagal terhubung ke server saat mereset kata sandi.");
    } finally {
      setIsSubmittingReset(false);
    }
  };

  const handleAddUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAdd) return;
    setIsSubmittingAdd(true);
    try {
      const res = await fetch("/api/v1/admin/pengguna", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomor_induk: newIdentitas.trim(),
          nama_lengkap: newNama.trim(),
          jabatan: newJabatan,
          kelas: newJabatan === "siswa" ? newKelas.trim() : "-",
          jurusan: newJabatan === "siswa" ? newJurusan.trim() : "-",
          password: newPassword,
          peran: newPeran,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotification(data?.detail || "Gagal mendaftarkan pengguna.");
        return;
      }
      setIsAddOpen(false);
      setNewNama("");
      setNewIdentitas("");
      setNewJabatan("siswa");
      setNewKelas("");
      setNewJurusan("");
      setNewPassword("");
      setNotification(`Akun ${data.data?.nama_lengkap} berhasil didaftarkan.`);
      setPage(1);
      await loadUsers(1, searchQuery, roleFilter);
    } catch (error) {
      console.error("Pendaftaran pengguna gagal:", error);
      setNotification("Gagal terhubung ke server saat mendaftarkan pengguna.");
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  const filteredUsers = users;

  const selectedUsers = filteredUsers.filter((user) => selectedIds.has(user.id));
  const selectedAllNormal =
    selectedUsers.length > 0 &&
    selectedUsers.every((user) => user.status_blokir === "normal");
  const selectedAllBlocked =
    selectedUsers.length > 0 &&
    selectedUsers.every((user) => user.status_blokir !== "normal");
  const selectableFilteredIds = filteredUsers
    .filter((user) => !user.is_admin_master)
    .map((user) => user.id);
  const allSelectableFilteredSelected =
    selectableFilteredIds.length > 0 &&
    selectableFilteredIds.every((id) => selectedIds.has(id));

  const toggleSelected = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllDisplayed = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allSelectableFilteredSelected) {
        selectableFilteredIds.forEach((id) => next.delete(id));
      } else {
        selectableFilteredIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const openBulkAction = (action: "reset_password" | "blokir" | "buka_blokir" | "hapus") => {
    setBulkAction(action);
    setBulkConfirmation("");
  };

  const submitBulkAction = async () => {
    if (!bulkAction || selectedIds.size === 0 || isSubmittingBulk) return;
    const requiredText =
      bulkAction === "reset_password"
        ? "reset sandi"
        : bulkAction === "hapus"
          ? "hapus pengguna"
          : bulkAction === "blokir"
            ? "blokir pengguna"
            : "buka blokir";
    if (bulkConfirmation.trim().toLowerCase() !== requiredText) {
      setNotification(`Ketikan "${requiredText}" untuk melanjutkan.`);
      return;
    }
    setIsSubmittingBulk(true);
    try {
      const res = await fetch("/api/v1/admin/pengguna", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: bulkAction, ids: [...selectedIds] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotification(data?.detail || "Gagal memproses aksi massal.");
        return;
      }
      setNotification(`${data.diproses ?? selectedIds.size} pengguna berhasil diproses.`);
      setSelectedIds(new Set());
      setBulkAction(null);
      setBulkConfirmation("");
      await loadUsers(page, searchQuery, roleFilter);
    } catch (error) {
      console.error("Aksi massal pengguna gagal:", error);
      setNotification("Gagal terhubung ke server saat memproses aksi massal.");
    } finally {
      setIsSubmittingBulk(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <Users className="h-7 w-7 text-primary" />
          <span>Data Warga</span>
        </h1>

        <Button onClick={() => setIsAddOpen(true)} className="text-xs font-semibold gap-1.5">
          <Plus className="h-4 w-4" />
          <span>Tambah Pengguna</span>
        </Button>
      </div>

      {notification && (
        <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs font-medium flex items-center justify-between">
          <span>{notification}</span>
          <button type="button" onClick={() => setNotification(null)} className="cursor-pointer">
            ✕
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex items-center gap-1.5">
          {(["semua", "warga", "admin", "admin_master"] as const).map((r) => (
            <Button
              key={r}
              size="sm"
              variant={roleFilter === r ? "default" : "outline"}
              onClick={() => {
                setRoleFilter(r);
                setPage(1);
              }}
              className="min-h-11 text-xs capitalize"
            >
              {r.replace("_", " ")}
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <label htmlFor="cari-pengguna" className="sr-only">
            Cari pengguna berdasarkan nama, Nomor Induk, jabatan, kelas, atau jurusan
          </label>
          <input
            id="cari-pengguna"
            name="q"
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama atau Nomor Induk..."
            className="min-h-11 w-full rounded-lg border border-border bg-background pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="flex min-h-11 flex-wrap items-center justify-end gap-2 rounded-lg border border-border bg-muted/30 px-3 py-1.5" aria-live="polite">
        <span className="mr-auto text-xs font-medium text-muted-foreground">
          {selectedIds.size} pengguna dipilih
        </span>
        {selectedIds.size > 0 && (
          <>
          <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => openBulkAction("reset_password")}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Sandi
          </Button>
          {selectedAllNormal && (
            <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => openBulkAction("blokir")}>
              <Lock className="h-3.5 w-3.5" />
              Blokir
            </Button>
          )}
          {selectedAllBlocked && (
            <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => openBulkAction("buka_blokir")}>
              <Unlock className="h-3.5 w-3.5" />
              Buka Blokir
            </Button>
          )}
          <Button type="button" size="sm" variant="destructive" className="gap-1.5" onClick={() => openBulkAction("hapus")}>
            <Trash2 className="h-3.5 w-3.5" />
            Hapus
          </Button>
          </>
        )}
      </div>

      <div
        className="overflow-x-auto rounded-xl border border-border bg-card"
        role="region"
        aria-label="Tabel data warga"
        tabIndex={0}
      >
        <table className="w-full text-left text-xs border-collapse">
          <caption className="sr-only">Daftar pengguna dan klasifikasi warga</caption>
          <thead className="bg-muted/70 text-muted-foreground border-b border-border">
            <tr>
              <th className="w-10 py-3 px-3">
                <input
                  type="checkbox"
                  checked={allSelectableFilteredSelected}
                  onChange={toggleAllDisplayed}
                  aria-label="Pilih semua pengguna yang ditampilkan"
                  className="h-4 w-4 accent-primary"
                />
              </th>
              <th className="py-3 px-4 font-semibold">Pengguna</th>
              <th className="py-3 px-4 font-semibold">Nomor Induk</th>
              <th className="py-3 px-4 font-semibold">Peran</th>
              <th className="py-3 px-4 font-semibold">Jabatan</th>
              <th className="py-3 px-4 font-semibold">Kelas</th>
              <th className="py-3 px-4 font-semibold">Jurusan</th>
              <th className="py-3 px-4 font-semibold">Kelayakan</th>
              <th className="py-3 px-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-muted-foreground">
                  Memuat data...
                </td>
              </tr>
            ) : loadError ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-destructive">
                  {loadError}
                </td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-muted-foreground">
                  Tidak ada pengguna yang cocok.
                </td>
              </tr>
            ) : (
              filteredUsers.map((item) => (
                <tr key={item.id} className="hover:bg-muted/40">
                  <td className="py-3 px-3">
                    {!item.is_admin_master && (
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggleSelected(item.id)}
                        aria-label={`Pilih ${item.nama_lengkap}`}
                        className="h-4 w-4 accent-primary"
                      />
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar nama={item.nama_lengkap} size={32} />
                      <span className="font-bold text-foreground">{item.nama_lengkap}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono">{item.nomor_induk}</td>
                  <td className="py-3 px-4">
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {item.is_admin_master
                        ? "admin_master"
                        : item.peran.includes("admin")
                          ? "admin"
                          : "warga"}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 capitalize">{item.jabatan}</td>
                  <td className="py-3 px-4 text-muted-foreground">{item.kelas}</td>
                  <td className="py-3 px-4 text-muted-foreground">{item.jurusan}</td>
                  <td className="py-3 px-4">
                    {item.status_blokir !== "normal" ? (
                      <Badge variant="destructive" className="text-[10px]">Diblokir</Badge>
                    ) : item.denda_aktif > 0 ? (
                      <span className="text-destructive font-semibold flex items-center gap-1">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Rp {item.denda_aktif.toLocaleString("id-ID")}
                      </span>
                    ) : (
                      <span className="text-emerald-600 font-medium flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Layak
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {!item.is_admin_master && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" size="sm" variant="ghost" className="h-8 w-8 p-0">
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Aksi untuk {item.nama_lengkap}</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setNotification(`Detail ${item.nama_lengkap}: ${item.nomor_induk}, ${item.jabatan}, kelas ${item.kelas}, jurusan ${item.jurusan}`)}>
                            <Eye className="mr-2 h-4 w-4" />
                            Lihat detail
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => {
                              setResetTarget(item);
                              setResetPasswordVal("Warga@1992");
                            }}
                          >
                            <KeyRound className="mr-2 h-4 w-4" />
                            Reset sandi
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={pendingBlockUserId !== null}
                            onSelect={() => handleToggleBlock(item)}
                          >
                            {item.status_blokir === "normal" ? (
                              <Lock className="mr-2 h-4 w-4" />
                            ) : (
                              <Unlock className="mr-2 h-4 w-4" />
                            )}
                            {item.status_blokir === "normal" ? "Blokir" : "Buka blokir"}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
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
        total={totalUsers}
        limit={50}
        itemCount={users.length}
        label="Halaman daftar pengguna"
        onPageChange={setPage}
      />

      {/* Dialog Tambah Pengguna */}
      <Dialog
        open={isAddOpen}
        onOpenChange={(open) => {
          if (open || !isSubmittingAdd) setIsAddOpen(open);
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Pengguna</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddUserSubmit} className="space-y-3 py-2">
            <label htmlFor="pengguna-nama" className="block space-y-1">
              <span className="text-xs font-medium">Nama lengkap</span>
              <input
                id="pengguna-nama"
                name="nama_lengkap"
                type="text"
                required
                value={newNama}
                onChange={(e) => setNewNama(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-xs"
              />
            </label>
            <label htmlFor="pengguna-nomor-induk" className="block space-y-1">
              <span className="text-xs font-medium">Nomor Induk (NISN / NIP)</span>
              <input
                id="pengguna-nomor-induk"
                name="nomor_induk"
                type="text"
                required
                value={newIdentitas}
                onChange={(e) => setNewIdentitas(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-xs font-mono"
              />
            </label>
            <label htmlFor="pengguna-jabatan" className="block space-y-1">
              <span className="text-xs font-medium">Jabatan</span>
              <select
                id="pengguna-jabatan"
                name="jabatan"
                required
                value={newJabatan}
                onChange={(e) => setNewJabatan(e.target.value as "siswa" | "guru" | "staf")}
                className="w-full rounded-md border border-border px-3 py-2 text-xs"
              >
                <option value="siswa">Siswa</option>
                <option value="guru">Guru</option>
                <option value="staf">Staf</option>
              </select>
            </label>
            <label htmlFor="pengguna-kelas" className="block space-y-1">
              <span className="text-xs font-medium">Kelas</span>
              <input
                id="pengguna-kelas"
                name="kelas"
                type="text"
                required={newJabatan === "siswa"}
                disabled={newJabatan !== "siswa"}
                value={newJabatan === "siswa" ? newKelas : "-"}
                onChange={(e) => setNewKelas(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-xs disabled:cursor-not-allowed disabled:bg-muted"
              />
            </label>
            <label htmlFor="pengguna-jurusan" className="block space-y-1">
              <span className="text-xs font-medium">Jurusan</span>
              <input
                id="pengguna-jurusan"
                name="jurusan"
                type="text"
                required={newJabatan === "siswa"}
                disabled={newJabatan !== "siswa"}
                value={newJabatan === "siswa" ? newJurusan : "-"}
                onChange={(e) => setNewJurusan(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-xs disabled:cursor-not-allowed disabled:bg-muted"
              />
            </label>
            <label htmlFor="pengguna-peran" className="block space-y-1">
              <span className="text-xs font-medium">Peran akun</span>
              <select
                id="pengguna-peran"
                name="peran"
                value={newPeran}
                onChange={(e) => setNewPeran(e.target.value as "warga" | "admin")}
                className="w-full rounded-md border border-border px-3 py-2 text-xs"
              >
                <option value="warga">Warga</option>
                <option value="admin">Warga + Admin</option>
              </select>
            </label>
            <label htmlFor="pengguna-kata-sandi" className="block space-y-1">
              <span className="text-xs font-medium">Kata sandi awal</span>
              <input
                id="pengguna-kata-sandi"
                name="password"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-xs"
              />
            </label>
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
                loadingText="Mendaftarkan..."
              >
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(bulkAction)} onOpenChange={(open) => { if (!open && !isSubmittingBulk) { setBulkAction(null); setBulkConfirmation(""); } }}>
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {bulkAction === "reset_password"
                ? "Konfirmasi Reset Sandi Massal"
                : bulkAction === "hapus"
                  ? "Konfirmasi Hapus Pengguna"
                  : bulkAction === "blokir"
                    ? "Konfirmasi Blokir Pengguna"
                    : "Konfirmasi Buka Blokir"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-xs text-muted-foreground">
              {selectedIds.size} pengguna terpilih akan diproses.
            </p>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium">Ketikan perintah untuk konfirmasi</span>
              <input
                value={bulkConfirmation}
                onChange={(event) => setBulkConfirmation(event.target.value)}
                placeholder={
                  bulkAction === "reset_password"
                    ? "reset sandi"
                    : bulkAction === "hapus"
                      ? "hapus pengguna"
                      : bulkAction === "blokir"
                        ? "blokir pengguna"
                        : "buka blokir"
                }
                className="w-full rounded-md border border-border px-3 py-2 text-xs"
              />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setBulkAction(null)} disabled={isSubmittingBulk}>
                Batal
              </Button>
              <Button type="button" size="sm" variant={bulkAction === "hapus" ? "destructive" : "default"} onClick={submitBulkAction} loading={isSubmittingBulk} loadingText="Memproses...">
                Jalankan
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Reset Sandi */}
      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (open || !isSubmittingReset) setResetTarget(open ? resetTarget : null);
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Kata Sandi: {resetTarget?.nama_lengkap}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleResetPasswordSubmit} className="space-y-3 py-2">
            <input
              type="password"
              required
              value={resetPasswordVal}
              onChange={(e) => setResetPasswordVal(e.target.value)}
              placeholder="Kata sandi sementara baru"
              className="w-full rounded-md border border-border px-3 py-2 text-xs"
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setResetTarget(null)}
                disabled={isSubmittingReset}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                loading={isSubmittingReset}
                loadingText="Mereset..."
              >
                Simpan Kata Sandi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
