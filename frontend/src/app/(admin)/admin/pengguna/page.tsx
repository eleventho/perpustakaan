"use client";

import * as React from "react";
import { UserAvatar } from "@/components/media/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Users, Search, Plus, KeyRound, Lock, Unlock, ShieldAlert, ShieldCheck } from "lucide-react";

interface AdminUserRow {
  id: string;
  nomor_induk: string;
  nama_lengkap: string;
  email: string | null;
  kelas_atau_jabatan: string;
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

  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [newNama, setNewNama] = React.useState("");
  const [newIdentitas, setNewIdentitas] = React.useState("");
  const [newKelas, setNewKelas] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [newPeran, setNewPeran] = React.useState<"warga" | "admin">("warga");

  const [resetTarget, setResetTarget] = React.useState<AdminUserRow | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = React.useState("");
  const [pendingBlockUserId, setPendingBlockUserId] = React.useState<string | null>(null);
  const [isSubmittingReset, setIsSubmittingReset] = React.useState(false);
  const [isSubmittingAdd, setIsSubmittingAdd] = React.useState(false);

  const loadUsers = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/v1/admin/pengguna", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUsers(data.data || []);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/admin/pengguna", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setUsers(data.data || []);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
      await loadUsers();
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
          kelas_atau_jabatan: newKelas.trim(),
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
      setNewKelas("");
      setNewPassword("");
      setNotification(`Akun ${data.data?.nama_lengkap} berhasil didaftarkan.`);
      await loadUsers();
    } catch (error) {
      console.error("Pendaftaran pengguna gagal:", error);
      setNotification("Gagal terhubung ke server saat mendaftarkan pengguna.");
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter === "admin_master" && !u.is_admin_master) return false;
    if (roleFilter === "admin" && !u.peran.includes("admin")) return false;
    if (roleFilter === "warga" && u.peran.includes("admin")) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        u.nama_lengkap.toLowerCase().includes(q) ||
        u.nomor_induk.toLowerCase().includes(q)
      );
    }
    return true;
  });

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
              onClick={() => setRoleFilter(r)}
              className="text-xs h-8 capitalize"
            >
              {r.replace("_", " ")}
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau Nomor Induk..."
            className="w-full rounded-lg border border-border bg-background pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-muted/70 text-muted-foreground border-b border-border">
            <tr>
              <th className="py-3 px-4 font-semibold">Pengguna</th>
              <th className="py-3 px-4 font-semibold">Nomor Induk</th>
              <th className="py-3 px-4 font-semibold">Peran</th>
              <th className="py-3 px-4 font-semibold">Kelas / Jabatan</th>
              <th className="py-3 px-4 font-semibold">Kelayakan</th>
              <th className="py-3 px-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted-foreground">
                  Memuat data...
                </td>
              </tr>
            ) : (
              filteredUsers.map((item) => (
                <tr key={item.id} className="hover:bg-muted/40">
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
                  <td className="py-3 px-4 text-muted-foreground">{item.kelas_atau_jabatan}</td>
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
                    <div className="flex justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setResetTarget(item);
                          setResetPasswordVal("");
                        }}
                        className="h-7 text-[11px] gap-1 px-2"
                      >
                        <KeyRound className="h-3 w-3" />
                        <span>Reset Sandi</span>
                      </Button>
                      {!item.is_admin_master && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggleBlock(item)}
                          disabled={pendingBlockUserId !== null}
                          loading={pendingBlockUserId === item.id}
                          loadingText="Memproses..."
                          className="h-7 text-[11px] gap-1 px-2"
                        >
                          {item.status_blokir !== "normal" ? (
                            <>
                              <Unlock className="h-3 w-3" />
                              <span>Buka</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3" />
                              <span>Blokir</span>
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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
            <input
              type="text"
              required
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
              placeholder="Nama Lengkap"
              className="w-full rounded-md border border-border px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={newIdentitas}
              onChange={(e) => setNewIdentitas(e.target.value)}
              placeholder="Nomor Induk (NISN / NIP)"
              className="w-full rounded-md border border-border px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              required
              value={newKelas}
              onChange={(e) => setNewKelas(e.target.value)}
              placeholder="Kelas / Jabatan (mis. XII SIJA)"
              className="w-full rounded-md border border-border px-3 py-2 text-xs"
            />
            <select
              value={newPeran}
              onChange={(e) => setNewPeran(e.target.value as "warga" | "admin")}
              className="w-full rounded-md border border-border px-3 py-2 text-xs"
            >
              <option value="warga">Warga</option>
              <option value="admin">Warga + Admin</option>
            </select>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Kata Sandi Awal (min. 8 karakter, huruf besar, angka, simbol)"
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
                loadingText="Mendaftarkan..."
              >
                Simpan
              </Button>
            </DialogFooter>
          </form>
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
