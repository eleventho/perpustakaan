"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { UserAvatar } from "@/components/media/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth-context";
import { ShieldCheck, ShieldOff, Search } from "lucide-react";

interface AdminUserRow {
  id: string;
  nomor_induk: string;
  nama_lengkap: string;
  jabatan: "siswa" | "guru" | "staf";
  kelas: string;
  jurusan: string;
  peran: string[];
  is_admin_master: boolean;
}

export default function ManajemenAdminPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const [users, setUsers] = React.useState<AdminUserRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [pendingUserId, setPendingUserId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (user && !user.is_admin_master) {
      router.replace("/admin");
    }
  }, [user, router]);

  const loadData = React.useCallback(async () => {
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

  const isMaster = Boolean(user?.is_admin_master);
  React.useEffect(() => {
    if (!isMaster) return;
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
  }, [isMaster]);

  const handleToggleAdmin = async (target: AdminUserRow, makeAdmin: boolean) => {
    if (pendingUserId) return;
    setPendingUserId(target.id);
    try {
      const res = await fetch(`/api/v1/admin/pengguna/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ubah_peran", peran: makeAdmin ? "admin" : "warga" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: data?.detail || "Gagal memperbarui peran admin.", variant: "error" });
        return;
      }
      await loadData();
      toast({ message: makeAdmin ? "Peran admin berhasil diberikan." : "Peran admin berhasil dicabut.", variant: "success" });
    } catch (error) {
      console.error("Perubahan peran admin gagal:", error);
      toast({ message: "Gagal terhubung ke server saat memperbarui peran admin.", variant: "error" });
    } finally {
      setPendingUserId(null);
    }
  };

  const filtered = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return u.nama_lengkap.toLowerCase().includes(q) || u.nomor_induk.toLowerCase().includes(q);
  });

  if (!user?.is_admin_master) return null;

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <ShieldCheck className="h-7 w-7 text-primary" />
          <span>Manajemen Admin</span>
        </h1>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau Nomor Induk..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-xs"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-muted/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">Pengguna</th>
                <th className="py-3 px-4">Nomor Induk</th>
                <th className="py-3 px-4">Peran</th>
                <th className="py-3 px-4 text-right">Aksi</th>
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
                filtered.map((item) => {
                  const isAdm = item.peran.includes("admin");
                  return (
                    <tr key={item.id} className="hover:bg-muted/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <UserAvatar nama={item.nama_lengkap} size={32} />
                          <div>
                            <div className="font-bold text-heading">{item.nama_lengkap}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {item.jabatan === "siswa"
                                ? `${item.kelas} - ${item.jurusan}`
                                : item.jabatan === "guru"
                                  ? "Guru"
                                  : "Staf"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">{item.nomor_induk}</td>
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="text-[10px] uppercase">
                          {item.is_admin_master ? "Admin Master" : isAdm ? "Admin" : "Warga"}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {!item.is_admin_master && (
                          <Button
                            size="sm"
                            variant={isAdm ? "outline" : "default"}
                            onClick={() => handleToggleAdmin(item, !isAdm)}
                            disabled={pendingUserId !== null}
                            loading={pendingUserId === item.id}
                            loadingText={isAdm ? "Memperbarui..." : "Menambahkan..."}
                            className="h-7 text-[11px] gap-1"
                          >
                            {isAdm ? (
                              <>
                                <ShieldOff className="h-3.5 w-3.5" />
                                <span>Cabut Admin</span>
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>Jadikan Admin</span>
                              </>
                            )}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
