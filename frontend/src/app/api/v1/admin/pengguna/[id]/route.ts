import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import {
  adalahAdminMaster,
  hapusSesiAktif,
  requireAdmin,
} from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { validatePasswordPolicy } from "@/server/password-policy";
import { catatAuditCommit } from "@/server/audit";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
import { KodePeran } from "@prisma/client";
import { sinkronkanKeanggotaanWarga } from "@/server/keanggotaan-warga";

const updateUserSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_blokir"),
  }),
  z.object({
    action: z.literal("reset_password"),
    password_baru: z.string().min(8),
  }),
  z.object({
    action: z.literal("ubah_peran"),
    peran: z.enum(["warga", "admin"]),
  }),
]);

class KesalahanTargetPenggunaBerubah extends Error {}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = performance.now();
  let ukurResetPassword = false;
  let outcome: "success" | "failure" = "failure";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(auth.error.status, auth.error.code, auth.error.title, auth.error.detail);
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(422, "VALIDATION_ERROR", "Validasi Gagal", "Aksi pengelolaan akun tidak valid.");
    }

    const target = await prisma.pengguna.findUnique({ where: { id } });
    if (!target || target.deleted_at) {
      return problemResponse(404, "USER_NOT_FOUND", "Pengguna Tidak Ditemukan", "Akun tidak ditemukan.");
    }

    const pengelolaAdminMaster = adalahAdminMaster(auth.pengguna);
    const targetAdminMaster =
      target.is_admin_master || target.peran.includes("admin_master");
    const targetAkunAdmin =
      targetAdminMaster || target.peran.includes("admin");

    if (!pengelolaAdminMaster && targetAkunAdmin) {
      return problemResponse(
        403,
        "ADMIN_MASTER_DIPERLUKAN",
        "Akun Admin Terlindungi",
        "Hanya Admin Master yang dapat mengelola akun Admin."
      );
    }
    if (targetAdminMaster && parsed.data.action !== "reset_password") {
      return problemResponse(403, "IMMUTABLE_MASTER", "Akun Terlindungi", "Akun Admin Master tidak dapat diblokir atau diturunkan perannya.");
    }

    if (parsed.data.action === "toggle_blokir") {
      const nextStatus = target.status_blokir === "normal" ? "blokir_sementara" : "normal";
      const tanggalLabel = new Date().toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "long",
        year: "numeric",
      });

      const promotions = await prisma.$transaction(async (tx) => {
        const perubahan = await tx.pengguna.updateMany({
          where: {
            id: target.id,
            deleted_at: null,
            ...(pengelolaAdminMaster
              ? {}
              : {
                  is_admin_master: false,
                  peran: { has: "warga" as const },
                  NOT: { peran: { has: "admin" as const } },
                }),
          },
          data: { status_blokir: nextStatus },
        });
        if (perubahan.count !== 1) {
          throw new KesalahanTargetPenggunaBerubah();
        }

        let cancelledCount = 0;
        const promotedReservations: Array<{
          id: string;
          pengguna_id: string;
          eksemplar_id: string;
        }> = [];
        if (nextStatus !== "normal") {
          const reservasiAktif = await tx.reservasi.findMany({
            where: {
              pengguna_id: target.id,
              status: { in: ["menunggu", "siap_diambil"] },
            },
          });

          if (reservasiAktif.length > 0) {
            for (const bukuId of [...new Set(reservasiAktif.map((r) => r.buku_id))].sort()) {
              await kunciBukuSirkulasi(tx, bukuId);
            }
            await tx.reservasi.updateMany({
              where: {
                pengguna_id: target.id,
                status: { in: ["menunggu", "siap_diambil"] },
              },
              data: {
                status: "batal",
                alasan_batal: "Akun diblokir oleh Admin.",
              },
            });
            cancelledCount = reservasiAktif.length;

            for (const r of reservasiAktif) {
              if (r.status === "siap_diambil" && r.eksemplar_id) {
                const promoted = await promosikanAntreanFIFO(tx, r.buku_id, r.eksemplar_id);
                if (promoted?.eksemplar_id) {
                  promotedReservations.push({
                    id: promoted.id,
                    pengguna_id: promoted.pengguna_id,
                    eksemplar_id: promoted.eksemplar_id,
                  });
                }
              }
            }
          }

          await tx.notifikasi.create({
            data: {
              pengguna_id: target.id,
              target_peran: "warga",
              judul: "Akun Diblokir Sementara",
              pesan:
                cancelledCount > 0
                  ? `Akun Anda diblokir pada ${tanggalLabel} karena pelanggaran sistem. Sebanyak ${cancelledCount} antrean atau pengajuan aktif Anda telah dibatalkan otomatis.`
                  : `Akun Anda diblokir pada ${tanggalLabel} karena pelanggaran sistem. Hubungi Admin perpustakaan untuk informasi lebih lanjut.`,
              tautan: "/profil?tab=pelanggaran",
            },
          });
        } else {
          await tx.notifikasi.create({
            data: {
              pengguna_id: target.id,
              target_peran: "warga",
              judul: "Status Blokir Akun Dilepas",
              pesan: `Status blokir akun Anda telah dilepas pada ${tanggalLabel}. Anda dapat kembali mengajukan peminjaman dan mengantre buku.`,
              tautan: "/profil",
            },
          });
        }

        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: pengelolaAdminMaster ? "admin_master" : "admin",
          aksi: nextStatus === "normal" ? "buka_blokir" : "blokir_akun",
          pesan_commit:
            cancelledCount > 0
              ? `Mengubah status blokir ${target.nomor_induk} menjadi ${nextStatus} dan membatalkan ${cancelledCount} antrean/pengajuan aktif`
              : `Mengubah status blokir ${target.nomor_induk} menjadi ${nextStatus}`,
          tabel: "pengguna",
          entitas_id: target.id,
        });
        return promotedReservations;
      }, { isolationLevel: "Serializable" });

      for (const promoted of promotions) {
        emitPromosiAntrean(promoted.pengguna_id, promoted.id, promoted.eksemplar_id);
      }
      emitRealtimeEvent({ topic: "pengguna", action: "updated", pengguna_id: target.id, entity_id: target.id });
      emitRealtimeEvent({ topic: "reservasi", action: "updated", pengguna_id: target.id });
      emitRealtimeEvent({ topic: "notifikasi", action: "created", pengguna_id: target.id, target_peran: "warga" });

      return NextResponse.json({ ok: true, status_blokir: nextStatus });
    }

    if (parsed.data.action === "reset_password") {
      ukurResetPassword = true;
      const policy = validatePasswordPolicy(parsed.data.password_baru);
      if (!policy.valid) {
        return problemResponse(422, "WEAK_PASSWORD", "Kebijakan Kata Sandi", policy.message || "Kata sandi terlalu lemah.");
      }
      const hash = await bcrypt.hash(parsed.data.password_baru, 10);
      await prisma.$transaction(async (tx) => {
        const perubahan = await tx.pengguna.updateMany({
          where: {
            id: target.id,
            deleted_at: null,
            ...(pengelolaAdminMaster
              ? {}
              : {
                  is_admin_master: false,
                  peran: { has: "warga" as const },
                  NOT: { peran: { has: "admin" as const } },
                }),
          },
          data: { password_hash: hash, wajib_ganti_password: true },
        });
        if (perubahan.count !== 1) {
          throw new KesalahanTargetPenggunaBerubah();
        }
        await tx.sesi.deleteMany({
          where: { pengguna_id: target.id },
        });
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: pengelolaAdminMaster ? "admin_master" : "admin",
          aksi: "reset_password",
          pesan_commit: `Mereset kata sandi ${target.nomor_induk} (wajib ganti saat login berikutnya)`,
          tabel: "pengguna",
          entitas_id: target.id,
        });
      });
      if (target.id === auth.pengguna.id) {
        await hapusSesiAktif();
      }
      outcome = "success";
      return NextResponse.json({ ok: true });
    }

    if (parsed.data.action === "ubah_peran") {
      if (!pengelolaAdminMaster) {
        return problemResponse(403, "FORBIDDEN", "Hanya Admin Master", "Hanya Admin Master yang berwenang mengubah peran Admin.");
      }
      const nextRoles: KodePeran[] = parsed.data.peran === "admin" ? ["warga", "admin"] : ["warga"];
      await prisma.$transaction(async (tx) => {
        await tx.pengguna.update({
          where: { id: target.id },
          data: { peran: nextRoles },
        });
        await sinkronkanKeanggotaanWarga(
          tx,
          target.id,
          nextRoles.includes("warga")
        );
        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: "admin_master",
          aksi: "ubah_peran",
          pesan_commit: `Mengubah peran ${target.nomor_induk} menjadi [${nextRoles.join(", ")}]`,
          tabel: "pengguna",
          entitas_id: target.id,
        });
      });
      return NextResponse.json({ ok: true, peran: nextRoles });
    }

    return NextResponse.json({ ok: false }, { status: 400 });
  } catch (err) {
    if (err instanceof KesalahanTargetPenggunaBerubah) {
      return problemResponse(
        409,
        "TARGET_PENGGUNA_BERUBAH",
        "Izin Pengguna Berubah",
        "Peran akun berubah saat diproses. Muat ulang data lalu coba kembali."
      );
    }
    if (isTransactionConflict(err)) {
      return problemResponse(409, "CONCURRENT_REQUEST", "Data Sirkulasi Berubah", "Status sirkulasi baru saja berubah. Muat ulang data dan coba kembali.");
    }
    console.error("Admin pengguna PATCH error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal memperbarui akun pengguna.");
  } finally {
    if (ukurResetPassword) {
      metric("admin.password.reset", 1, { outcome });
      metric("admin.password.reset.duration_ms", performance.now() - startedAt, {
        outcome,
      });
    }
  }
}
