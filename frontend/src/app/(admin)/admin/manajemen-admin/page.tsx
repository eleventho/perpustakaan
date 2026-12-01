"use client";

import * as React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/media/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import {
  MOCK_MEMBERS,
  MOCK_AUDIT_LOGS,
  type MockAuditLog,
} from "@/mocks";
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  CheckCircle2,
  AlertTriangle,
  UserPlus,
  UserMinus,
  Lock,
  ArrowLeft,
  Users,
} from "lucide-react";

interface AdminUserRecord {
  id: string;
  nama: string;
  identitas: string;
  kelas_atau_unit: string;
  peran: "warga" | "admin" | "admin_master";
  foto_url?: string;
}

const INITIAL_ADMIN_USERS: AdminUserRecord[] = [
  {
    id: "usr-admin-master",
    nama: "Pak Ridwan Santoso",
    identitas: "ADMIN-001",
    kelas_atau_unit: "Kepala Lab & IT TEFA",
    peran: "admin_master",
    foto_url: "/images/avatars/user-default.png",
  },
  {
    id: "usr-admin-1",
    nama: "Ibu Nurul Hidayah",
    identitas: "ADMIN-002",
    kelas_atau_unit: "Kepala Perpustakaan",
    peran: "admin",
    foto_url: "/images/avatars/user-2.png",
  },
  ...MOCK_MEMBERS.map((m) => ({
    id: m.id,
    nama: m.nama,
    identitas: m.identitas,
    kelas_atau_unit: m.kelas_atau_unit,
    peran: "warga" as const,
    foto_url: m.foto_url,
  })),
];

export default function ManajemenAdminPage() {
  const { user } = useAuth();
  const isMaster = user?.peran === "admin_master";

  const [users, setUsers] = React.useState<AdminUserRecord[]>(INITIAL_ADMIN_USERS);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [filterRole, setFilterRole] = React.useState<"semua" | "admin" | "warga">("semua");
  const [notification, setNotification] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // State Dialog Konfirmasi Native
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const [targetUser, setTargetUser] = React.useState<AdminUserRecord | null>(null);
  const [targetAction, setTargetAction] = React.useState<"tambah" | "cabut" | null>(null);

  // Akses Ditolak jika bukan Admin Master
  if (!isMaster) {
    return (
      <div className="space-y-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/admin" className="hover:text-foreground transition-colors">
            Beranda Admin
          </Link>
          <span>/</span>
          <span className="text-foreground font-medium">Manajemen Admin</span>
        </nav>

        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center max-w-xl mx-auto space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <Lock className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-heading">Akses Khusus Admin Master</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Halaman Manajemen Admin hanya dapat diakses oleh akun dengan peran Admin Master.
              Akun Anda saat ini memiliki peran Admin Perpustakaan dan tidak memiliki wewenang untuk mengubah hierarki akun.
            </p>
          </div>
          <div className="pt-2">
            <Button asChild variant="outline" className="gap-2 text-xs font-semibold">
              <Link href="/admin">
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali ke Dashboard</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const openConfirmation = (record: AdminUserRecord, action: "tambah" | "cabut") => {
    setTargetUser(record);
    setTargetAction(action);
    if (dialogRef.current) {
      dialogRef.current.showModal();
    }
  };

  const closeConfirmation = () => {
    if (dialogRef.current) {
      dialogRef.current.close();
    }
    setTargetUser(null);
    setTargetAction(null);
  };

  const handleConfirmRoleChange = () => {
    if (!targetUser || !targetAction) return;

    const newRole = targetAction === "tambah" ? "admin" : "warga";
    setUsers((prev) =>
      prev.map((u) => (u.id === targetUser.id ? { ...u, peran: newRole } : u))
    );

    // Tambah entri ke mock audit log
    const nowStr = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const newLog: MockAuditLog = {
      id: `log-${Date.now()}`,
      waktu: `${nowStr} WIB`,
      aktor: `${user?.nama} (${user?.identitas})`,
      aksi: targetAction === "tambah" ? "Penetapan Peran Admin" : "Pencabutan Peran Admin",
      target: `${targetUser.nama} (${targetUser.identitas})`,
      tipe: "sistem",
    };
    MOCK_AUDIT_LOGS.unshift(newLog);

    setNotification({
      type: "success",
      message:
        targetAction === "tambah"
          ? `Hak akses Admin berhasil diberikan kepada ${targetUser.nama}.`
          : `Hak akses Admin untuk ${targetUser.nama} berhasil dicabut kembali menjadi Warga biasa.`,
    });

    closeConfirmation();
  };

  // Filter Data
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.identitas.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.kelas_atau_unit.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (filterRole === "admin") {
      return u.peran === "admin" || u.peran === "admin_master";
    }
    if (filterRole === "warga") {
      return u.peran === "warga";
    }
    return true;
  });

  const totalMaster = users.filter((u) => u.peran === "admin_master").length;
  const totalAdmin = users.filter((u) => u.peran === "admin").length;
  const totalWarga = users.filter((u) => u.peran === "warga").length;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/admin" className="hover:text-foreground transition-colors">
          Beranda Admin
        </Link>
        <span>/</span>
        <span className="text-muted-foreground">Sistem</span>
        <span>/</span>
        <span className="text-foreground font-medium">Manajemen Admin</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <ShieldCheck className="h-7 w-7 text-primary" />
            <span>Manajemen Pengelola &amp; Hak Akses Admin</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Pengelolaan wewenang pengelola perpustakaan BILIK. Semua akun berakar dari data Warga dan dapat diberikan mandat peran Admin.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge className="bg-amber-500/10 text-amber-700 border-amber-500/20 text-xs py-1 px-3">
            Otoritas Admin Master
          </Badge>
        </div>
      </div>

      {/* Notification Toast */}
      {notification && (
        <div
          className={`flex items-start justify-between gap-3 rounded-lg border p-4 text-xs font-medium transition-all ${
            notification.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900"
              : "border-red-500/30 bg-red-500/10 text-red-900"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {notification.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-xs hover:opacity-70 focus:outline-none cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            ✕
          </button>
        </div>
      )}

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Admin Master
          </span>
          <div className="text-2xl font-extrabold text-heading">{totalMaster}</div>
          <p className="text-[11px] text-muted-foreground">Otoritas tertinggi sistem</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Admin Perpustakaan
          </span>
          <div className="text-2xl font-extrabold text-primary">{totalAdmin}</div>
          <p className="text-[11px] text-muted-foreground">Akses operasional &amp; sirkulasi</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Warga Terdaftar
          </span>
          <div className="text-2xl font-extrabold text-heading">{totalWarga}</div>
          <p className="text-[11px] text-muted-foreground">Siswa, guru, &amp; staf sekolah</p>
        </div>
      </div>

      {/* Bar Filter & Pencarian */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari berdasarkan nama, NISN/NIP, atau kelas/unit..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-role-select" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              Filter Peran:
            </label>
            <select
              id="filter-role-select"
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value as "semua" | "admin" | "warga")}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
            >
              <option value="semua">Semua Akun ({users.length})</option>
              <option value="admin">Hanya Pengelola ({totalMaster + totalAdmin})</option>
              <option value="warga">Hanya Warga ({totalWarga})</option>
            </select>
          </div>
        </div>

        {/* Tabel Data Akun & Status Admin */}
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Pengguna</th>
                <th className="py-3 px-4">NISN / NIP</th>
                <th className="py-3 px-4">Kelas / Unit</th>
                <th className="py-3 px-4">Peran Saat Ini</th>
                <th className="py-3 px-4 text-right">Aksi Hak Akses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted-foreground">
                    Tidak ditemukan data pengguna yang cocok dengan kriteria pencarian.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          src={item.foto_url}
                          nama={item.nama}
                          size={32}
                          className="h-8 w-8 rounded-full ring-1 ring-border shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-heading truncate">{item.nama}</p>
                          <p className="text-[11px] text-muted-foreground truncate">ID: {item.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-foreground">
                      {item.identitas}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">
                      {item.kelas_atau_unit}
                    </td>
                    <td className="py-3 px-4">
                      {item.peran === "admin_master" && (
                        <Badge className="bg-amber-500/15 text-amber-700 border-amber-500/30 font-bold text-[11px]">
                          Admin Master
                        </Badge>
                      )}
                      {item.peran === "admin" && (
                        <Badge className="bg-primary/10 text-primary border-primary/20 font-bold text-[11px]">
                          Admin Perpustakaan
                        </Badge>
                      )}
                      {item.peran === "warga" && (
                        <Badge variant="outline" className="text-muted-foreground text-[11px]">
                          Warga Biasa
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {item.peran === "admin_master" ? (
                        <span className="text-[11px] font-semibold text-muted-foreground italic">
                          Otoritas Utama
                        </span>
                      ) : item.peran === "admin" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openConfirmation(item, "cabut")}
                          className="h-7 text-[11px] font-semibold text-destructive hover:bg-destructive/10 hover:border-destructive/30 border-border gap-1.5"
                        >
                          <UserMinus className="h-3 w-3" />
                          <span>Cabut Role Admin</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openConfirmation(item, "tambah")}
                          className="h-7 text-[11px] font-semibold text-primary hover:bg-primary-soft hover:border-primary/40 border-border gap-1.5"
                        >
                          <UserPlus className="h-3 w-3" />
                          <span>Jadikan Admin</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Native Modal Dialog Konfirmasi Perubahan Role */}
      <dialog
        ref={dialogRef}
        className="rounded-2xl border border-border bg-card p-0 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-xs max-w-md w-[calc(100%-32px)] text-foreground"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div
              className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
                targetAction === "tambah"
                  ? "bg-primary-soft text-primary"
                  : "bg-destructive/10 text-destructive"
              }`}
            >
              {targetAction === "tambah" ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <ShieldAlert className="h-5 w-5" />
              )}
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-heading">
                {targetAction === "tambah"
                  ? "Konfirmasi Pengangkatan Admin"
                  : "Konfirmasi Pencabutan Hak Admin"}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {targetAction === "tambah"
                  ? `Anda akan memberikan hak akses Admin Perpustakaan kepada ${targetUser?.nama} (${targetUser?.identitas}). Pengguna ini akan dapat mengakses meja sirkulasi, data peminjaman, dan katalog buku.`
                  : `Anda akan mencabut hak akses Admin Perpustakaan dari ${targetUser?.nama} (${targetUser?.identitas}). Pengguna ini akan kembali menjadi Warga biasa tanpa akses ke Mode Admin.`}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Nama Pengguna:</span>
              <span className="font-semibold text-foreground">{targetUser?.nama}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">NISN / NIP:</span>
              <span className="font-mono font-medium text-foreground">{targetUser?.identitas}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Status Baru:</span>
              <span className="font-bold text-primary">
                {targetAction === "tambah" ? "Admin Perpustakaan" : "Warga"}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeConfirmation}
              className="text-xs font-semibold h-9"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant={targetAction === "tambah" ? "default" : "destructive"}
              onClick={handleConfirmRoleChange}
              className="text-xs font-semibold h-9"
            >
              {targetAction === "tambah" ? "Ya, Jadikan Admin" : "Ya, Cabut Akses Admin"}
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
