import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdminMaster } from "@/server/auth";
import { problemResponse } from "@/server/errors";
import { promosikanAntreanFIFO } from "@/server/fifo";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";
import { invalidateCatalogCache } from "@/server/catalog";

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
  try {
    const authCheck = await authorizeCronOrMaster(request);
    if (!authCheck.authorized) return authCheck.response;

    const now = new Date();
    const todayKey = getJakartaDateKey(now);
    const todayStartMs = getJakartaDayStartMs(todayKey);
    const todayStartDate = new Date(todayStartMs);

    const kebijakan = await prisma.kebijakanSistem.findFirst();
    const dendaPerHari = kebijakan?.denda_per_hari ?? 500;

    let expiredReservations = 0;
    let pickupRemindersSent = 0;
    let returnRemindersSent = 0;
    let overdueMarked = 0;
    let finesAccrued = 0;

    // 1. Evaluasi reservasi siap_diambil (T+12, T+23, dan kedaluwarsa T+24)
    const activeReadyReservations = await prisma.reservasi.findMany({
      where: {
        status: "siap_diambil",
        waktu_tenggat: { not: null },
      },
      include: {
        buku: true,
        pengguna: true,
      },
    });

    for (const r of activeReadyReservations) {
      if (!r.waktu_tenggat) continue;
      const msLeft = r.waktu_tenggat.getTime() - now.getTime();
      const hoursLeft = msLeft / (1000 * 60 * 60);

      if (msLeft <= 0) {
        await prisma.$transaction(async (tx) => {
          await tx.reservasi.update({
            where: { id: r.id },
            data: {
              status: "kedaluwarsa",
              alasan_batal: "Batas waktu pengambilan 24 jam telah berakhir.",
            },
          });

          if (r.eksemplar_id) {
            await promosikanAntreanFIFO(tx, r.buku_id, r.eksemplar_id);
          }

          await tx.notifikasi.create({
            data: {
              pengguna_id: r.pengguna_id,
              target_peran: "warga",
              judul: "Pengajuan Peminjaman Kedaluwarsa",
              pesan: `Batas waktu pengambilan buku "${r.buku.judul}" (${r.kode_reservasi}) telah berakhir. Eksemplar dikembalikan ke sirkulasi.`,
              tautan: "/profil?tab=antrean",
            },
          });
        });
        expiredReservations += 1;
      } else if (hoursLeft <= 1) {
        const judul = "Batas Pengambilan 1 Jam Lagi";
        const sudahAda = await prisma.notifikasi.findFirst({
          where: {
            pengguna_id: r.pengguna_id,
            target_peran: "warga",
            judul,
            pesan: { contains: r.kode_reservasi },
          },
        });
        if (!sudahAda) {
          await prisma.notifikasi.create({
            data: {
              pengguna_id: r.pengguna_id,
              target_peran: "warga",
              judul,
              pesan: `Segera ambil buku "${r.buku.judul}" (${r.kode_reservasi}) di perpustakaan sebelum batas waktu berakhir dalam kurang dari 1 jam.`,
              tautan: "/profil?tab=antrean",
            },
          });
          pickupRemindersSent += 1;
        }
      } else if (hoursLeft <= 12) {
        const judul = "Pengingat Pengambilan Buku";
        const sudahAda = await prisma.notifikasi.findFirst({
          where: {
            pengguna_id: r.pengguna_id,
            target_peran: "warga",
            judul,
            pesan: { contains: r.kode_reservasi },
          },
        });
        if (!sudahAda) {
          await prisma.notifikasi.create({
            data: {
              pengguna_id: r.pengguna_id,
              target_peran: "warga",
              judul,
              pesan: `Buku "${r.buku.judul}" (${r.kode_reservasi}) menunggu diambil di perpustakaan. Sisa waktu kurang dari 12 jam.`,
              tautan: "/profil?tab=antrean",
            },
          });
          pickupRemindersSent += 1;
        }
      }
    }

    // 2. Evaluasi pinjaman aktif / terlambat (pengingat H-3, H-1, Hari-H & denda 00:00 WIB)
    const activeLoans = await prisma.pinjaman.findMany({
      where: {
        status: { in: ["aktif", "terlambat"] },
        tanggal_kembali: null,
      },
      include: {
        eksemplar: {
          include: { buku: true },
        },
        denda: {
          where: { status: "belum_lunas" },
          orderBy: { created_at: "desc" },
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
          await prisma.notifikasi.create({
            data: {
              pengguna_id: p.pengguna_id,
              target_peran: "warga",
              judul,
              pesan: `Buku "${p.eksemplar.buku.judul}" (${p.eksemplar.kode_barcode}) ${keterangan}. Harap kembalikan tepat waktu untuk menghindari denda Rp${dendaPerHari.toLocaleString("id-ID")}/hari.`,
              tautan: "/profil?tab=peminjaman",
            },
          });
          returnRemindersSent += 1;
        }
      }

      if (diffDays < 0) {
        const daysOverdue = Math.abs(diffDays);
        const expectedNominal = daysOverdue * dendaPerHari;

        await prisma.$transaction(async (tx) => {
          if (p.status === "aktif") {
            await tx.pinjaman.update({
              where: { id: p.id },
              data: { status: "terlambat" },
            });
            overdueMarked += 1;
          }

          const existingFine = p.denda[0];
          if (!existingFine) {
            await tx.denda.create({
              data: {
                pengguna_id: p.pengguna_id,
                pinjaman_id: p.id,
                jumlah_hari_terlambat: daysOverdue,
                nominal: expectedNominal,
                status: "belum_lunas",
              },
            });
            await tx.notifikasi.create({
              data: {
                pengguna_id: p.pengguna_id,
                target_peran: "warga",
                judul: "Keterlambatan & Denda Harian",
                pesan: `Buku "${p.eksemplar.buku.judul}" (${p.eksemplar.kode_barcode}) terlambat ${daysOverdue} hari. Total denda saat ini: Rp${expectedNominal.toLocaleString("id-ID")} (Rp${dendaPerHari.toLocaleString("id-ID")}/hari).`,
                tautan: "/profil?tab=peminjaman",
              },
            });
            finesAccrued += 1;
          } else if (existingFine.jumlah_hari_terlambat < daysOverdue) {
            await tx.denda.update({
              where: { id: existingFine.id },
              data: {
                jumlah_hari_terlambat: daysOverdue,
                nominal: expectedNominal,
              },
            });
            await tx.notifikasi.create({
              data: {
                pengguna_id: p.pengguna_id,
                target_peran: "warga",
                judul: "Akumulasi Denda Keterlambatan",
                pesan: `Buku "${p.eksemplar.buku.judul}" (${p.eksemplar.kode_barcode}) terlambat ${daysOverdue} hari. Total denda saat ini: Rp${expectedNominal.toLocaleString("id-ID")} (+Rp${dendaPerHari.toLocaleString("id-ID")}/hari).`,
                tautan: "/profil?tab=peminjaman",
              },
            });
            finesAccrued += 1;
          }
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      await catatAuditCommit(tx, {
        pengguna_id: authCheck.actorId,
        konteks_peran: "sistem_cron",
        aksi: "cron_harian",
        pesan_commit: `Scheduler harian (${todayKey}): ${expiredReservations} reservasi kedaluwarsa, ${pickupRemindersSent} pengingat ambil, ${returnRemindersSent} pengingat kembali, ${overdueMarked} terlambat, ${finesAccrued} denda harian diperbarui`,
        tabel: "pinjaman",
        entitas_id: todayKey,
      });
    });

    if (
      expiredReservations > 0 ||
      pickupRemindersSent > 0 ||
      returnRemindersSent > 0 ||
      overdueMarked > 0 ||
      finesAccrued > 0
    ) {
      emitRealtimeEvent({ topic: "notifikasi", action: "created", target_peran: "all" });
      emitRealtimeEvent({ topic: "reservasi", action: "updated" });
      emitRealtimeEvent({ topic: "pinjaman", action: "updated" });
      emitRealtimeEvent({ topic: "denda", action: "updated" });
      invalidateCatalogCache();
    }

    return NextResponse.json({
      ok: true,
      tanggal_wib: todayKey,
      summary: {
        expired_reservations: expiredReservations,
        pickup_reminders_sent: pickupRemindersSent,
        return_reminders_sent: returnRemindersSent,
        overdue_marked: overdueMarked,
        fines_accrued: finesAccrued,
      },
    });
  } catch (err) {
    console.error("Cron harian error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menjalankan scheduler harian.");
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
