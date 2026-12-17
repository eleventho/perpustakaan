import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdminMaster } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";
import {
  hitungBlokKeterlambatan24Jam,
} from "@/server/denda-keterlambatan";

function getJakartaDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getJakartaDayStartMs(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00+07:00`).getTime();
}

async function authorizeCronOrMaster(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (secret && authHeader === `Bearer ${secret}`) {
    return { authorized: true as const, actorId: null as string | null };
  }

  const master = await requireAdminMaster();
  if ("error" in master) {
    return {
      authorized: false as const,
      response: problemResponse(
        master.error.status,
        master.error.code,
        master.error.title,
        master.error.detail
      ),
    };
  }

  return { authorized: true as const, actorId: master.pengguna.id };
}

export async function POST(request: NextRequest) {
  const mulai = performance.now();
  let hasil: "berhasil" | "konflik" | "tidak_berwenang" | "gagal" = "gagal";

  try {
    const authCheck = await authorizeCronOrMaster(request);
    if (!authCheck.authorized) {
      hasil = "tidak_berwenang";
      return authCheck.response;
    }

    const now = new Date();
    const todayKey = getJakartaDateKey(now);
    const todayStartMs = getJakartaDayStartMs(todayKey);
    const todayStartDate = new Date(todayStartMs);

    const kebijakan = await prisma.kebijakanSistem.findFirst();
    const dendaPerHari = kebijakan?.denda_per_hari ?? 500;

    let returnRemindersSent = 0;
    let overdueMarked = 0;
    let finesAccrued = 0;

    // 1. Evaluasi pinjaman aktif / terlambat (pengingat H-3, H-1, Hari-H & denda 24 jam)
    const activeLoans = await prisma.pinjaman.findMany({
      where: {
        status: { in: ["aktif", "terlambat"] },
        tanggal_kembali: null,
      },
      include: {
        eksemplar: {
          include: { buku: true },
        },
      },
    });

    for (const p of activeLoans) {
      const dueKey = getJakartaDateKey(p.tanggal_jatuh_tempo);
      const dueStartMs = getJakartaDayStartMs(dueKey);
      const diffDays = Math.round((dueStartMs - todayStartMs) / 86400000);

      if (diffDays === 3 || diffDays === 1 || diffDays === 0) {
        const judul =
          diffDays === 3
            ? "Pengingat Pengembalian (H-3)"
            : diffDays === 1
            ? "Pengingat Pengembalian Besok (H-1)"
            : "Batas Pengembalian Hari Ini";

        const sudahAda = await prisma.notifikasi.findFirst({
          where: {
            pengguna_id: p.pengguna_id,
            target_peran: "warga",
            judul,
            created_at: { gte: todayStartDate },
            pesan: { contains: p.eksemplar.kode_barcode },
          },
        });

        if (!sudahAda) {
          const keterangan =
            diffDays === 3
              ? "akan jatuh tempo dalam 3 hari"
              : diffDays === 1
              ? "akan jatuh tempo besok"
              : "jatuh tempo hari ini";
          const notifikasi = await prisma.notifikasi.create({
            data: {
              pengguna_id: p.pengguna_id,
              target_peran: "warga",
              judul,
              pesan: `Buku "${p.eksemplar.buku.judul}" (${p.eksemplar.kode_barcode}) ${keterangan}. Harap kembalikan tepat waktu untuk menghindari denda Rp${dendaPerHari.toLocaleString("id-ID")}/hari.`,
              tautan: "/profil?tab=peminjaman",
            },
          });
          emitRealtimeEvent({
            topic: "notifikasi",
            action: "created",
            pengguna_id: p.pengguna_id,
            target_peran: "warga",
            entity_id: notifikasi.id,
          });
          returnRemindersSent += 1;
        }
      }

      if (hitungBlokKeterlambatan24Jam(p.tanggal_jatuh_tempo, now) > 0) {
        const hasilDenda = await prisma.$transaction(async (tx) => {
          const pinjamanTerkini = await tx.pinjaman.findFirst({
            where: {
              id: p.id,
              status: { in: ["aktif", "terlambat"] },
              tanggal_kembali: null,
            },
            select: { id: true, status: true, tanggal_jatuh_tempo: true },
          });
          if (!pinjamanTerkini) return null;

          const daysOverdue = hitungBlokKeterlambatan24Jam(
            pinjamanTerkini.tanggal_jatuh_tempo,
            now
          );
          if (daysOverdue === 0) return null;
          const expectedNominal = daysOverdue * dendaPerHari;

          let pinjamanBerubah = false;
          if (pinjamanTerkini.status === "aktif") {
            const diperbarui = await tx.pinjaman.updateMany({
              where: { id: p.id, status: "aktif", tanggal_kembali: null },
              data: { status: "terlambat" },
            });
            if (diperbarui.count === 0) return null;
            pinjamanBerubah = true;
          }

          const existingFine = await tx.denda.findUnique({
            where: { pinjaman_id: p.id },
            select: { id: true, jumlah_hari_terlambat: true, status: true },
          });
          let idDenda: string | null = null;
          let dendaBerubah = false;
          let notifikasiDendaDibuat = false;

          if (!existingFine) {
            const denda = await tx.denda.create({
              data: {
                pengguna_id: p.pengguna_id,
                pinjaman_id: p.id,
                jumlah_hari_terlambat: daysOverdue,
                nominal: expectedNominal,
                status: "belum_lunas",
              },
            });
            idDenda = denda.id;
            await tx.notifikasi.create({
              data: {
                pengguna_id: p.pengguna_id,
                target_peran: "warga",
                judul: "Keterlambatan & Denda Harian",
                pesan: `Buku "${p.eksemplar.buku.judul}" (${p.eksemplar.kode_barcode}) terlambat ${daysOverdue} hari. Total denda saat ini: Rp${expectedNominal.toLocaleString("id-ID")} (Rp${dendaPerHari.toLocaleString("id-ID")}/hari).`,
                tautan: "/profil?tab=peminjaman",
              },
            });
            dendaBerubah = true;
            notifikasiDendaDibuat = true;
          } else if (
            existingFine.status === "belum_lunas" &&
            existingFine.jumlah_hari_terlambat < daysOverdue
          ) {
            await tx.denda.update({
              where: { id: existingFine.id },
              data: {
                jumlah_hari_terlambat: daysOverdue,
                nominal: daysOverdue * dendaPerHari,
              },
            });
            idDenda = existingFine.id;
            await tx.notifikasi.create({
              data: {
                pengguna_id: p.pengguna_id,
                target_peran: "warga",
                judul: "Akumulasi Denda Keterlambatan",
                pesan: `Buku "${p.eksemplar.buku.judul}" (${p.eksemplar.kode_barcode}) terlambat ${daysOverdue} hari. Total denda saat ini: Rp${expectedNominal.toLocaleString("id-ID")} (+Rp${dendaPerHari.toLocaleString("id-ID")}/hari).`,
                tautan: "/profil?tab=peminjaman",
              },
            });
            dendaBerubah = true;
            notifikasiDendaDibuat = true;
          } else if (existingFine.status === "belum_lunas") {
            idDenda = existingFine.id;
          }
          return { idDenda, pinjamanBerubah, dendaBerubah, notifikasiDendaDibuat };
        }, { isolationLevel: "Serializable" });

        if (!hasilDenda) continue;
        if (hasilDenda.pinjamanBerubah) {
          overdueMarked += 1;
          emitRealtimeEvent({
            topic: "pinjaman",
            action: "updated",
            pengguna_id: p.pengguna_id,
            entity_id: p.id,
          });
        }
        if (hasilDenda.dendaBerubah) {
          finesAccrued += 1;
          emitRealtimeEvent({
            topic: "denda",
            action: "updated",
            pengguna_id: p.pengguna_id,
            entity_id: hasilDenda.idDenda ?? undefined,
          });
        }
        if (hasilDenda.notifikasiDendaDibuat) {
          emitRealtimeEvent({
            topic: "notifikasi",
            action: "created",
            pengguna_id: p.pengguna_id,
            target_peran: "warga",
          });
        }
      }
    }

    await prisma.$transaction(async (tx) => {
      await catatAuditCommit(tx, {
        pengguna_id: authCheck.actorId,
        konteks_peran: "sistem_cron",
        aksi: "cron_harian",
        pesan_commit: `Scheduler pinjaman/denda (${todayKey}): ${returnRemindersSent} pengingat kembali, ${overdueMarked} terlambat, ${finesAccrued} denda diperbarui`,
        tabel: "pinjaman",
        entitas_id: todayKey,
      });
    });

    if (returnRemindersSent > 0 || overdueMarked > 0 || finesAccrued > 0) {
      emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "all" });
      emitRealtimeEvent({ topic: "pinjaman", action: "updated" });
      emitRealtimeEvent({ topic: "denda", action: "updated" });
      invalidateCatalogCache();
    }

    metric("sirkulasi.denda.akumulasi_harian", finesAccrued, { outcome: "success" });
    hasil = "berhasil";
    return NextResponse.json({
      ok: true,
      tanggal_wib: todayKey,
      summary: {
        return_reminders_sent: returnRemindersSent,
        overdue_marked: overdueMarked,
        fines_accrued: finesAccrued,
      },
    });
  } catch (err) {
    if (isTransactionConflict(err)) {
      hasil = "konflik";
      return problemResponse(409, "CONCURRENT_REQUEST", "Sirkulasi Berubah", "Transaksi sirkulasi berubah selama scheduler berjalan. Jalankan ulang scheduler.");
    }
    console.error("Cron harian error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menjalankan scheduler harian.");
  } finally {
    metric("sirkulasi.cron_harian.runs", 1, { outcome: hasil });
    metric("sirkulasi.cron_harian.duration_ms", performance.now() - mulai, { outcome: hasil });
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
