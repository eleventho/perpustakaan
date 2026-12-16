import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/prisma";
import { requireAdminMaster } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { kunciBukuSirkulasi, promosikanAntreanFIFO } from "@/server/fifo";
import { catatAuditCommit } from "@/server/audit";
import { emitPromosiAntrean, emitRealtimeEvent } from "@/server/realtime";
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
        const promoted = await prisma.$transaction(async (tx) => {
          await kunciBukuSirkulasi(tx, r.buku_id);
          const reservasiTerkini = await tx.reservasi.findUnique({
            where: { id: r.id },
            include: { buku: true },
          });
          if (
            !reservasiTerkini ||
            reservasiTerkini.status !== "siap_diambil" ||
            !reservasiTerkini.waktu_tenggat ||
            reservasiTerkini.waktu_tenggat.getTime() > now.getTime()
          ) {
            return null;
          }

          await tx.reservasi.update({
            where: { id: reservasiTerkini.id },
            data: {
              status: "kedaluwarsa",
              alasan_batal: "Batas waktu pengambilan 24 jam telah berakhir.",
            },
          });

          const promoted = reservasiTerkini.eksemplar_id
            ? await promosikanAntreanFIFO(tx, r.buku_id, reservasiTerkini.eksemplar_id)
            : null;

          const notifikasi = await tx.notifikasi.create({
            data: {
              pengguna_id: reservasiTerkini.pengguna_id,
              target_peran: "warga",
              judul: "Pengajuan Peminjaman Kedaluwarsa",
              pesan: `Batas waktu pengambilan buku "${reservasiTerkini.buku.judul}" (${reservasiTerkini.kode_reservasi}) telah berakhir. Eksemplar dikembalikan ke sirkulasi.`,
              tautan: `/profil/peminjaman/${reservasiTerkini.id}`,
            },
          });
          return {
            promoted,
            pengguna_id: reservasiTerkini.pengguna_id,
            reservasi_id: reservasiTerkini.id,
            eksemplar_id: reservasiTerkini.eksemplar_id,
            notifikasi_id: notifikasi.id,
          };
        }, { isolationLevel: "Serializable" });
        if (promoted) {
          if (promoted.promoted) {
            emitPromosiAntrean(
              promoted.promoted.pengguna_id,
              promoted.promoted.id,
              promoted.promoted.eksemplar_id
            );
          }
          emitRealtimeEvent({
            topic: "reservasi",
            action: "updated",
            pengguna_id: promoted.pengguna_id,
            entity_id: promoted.reservasi_id,
          });
          emitRealtimeEvent({
            topic: "notifikasi",
            action: "created",
            pengguna_id: promoted.pengguna_id,
            target_peran: "warga",
            entity_id: promoted.notifikasi_id,
          });
          if (promoted.eksemplar_id) {
            emitRealtimeEvent({
              topic: "eksemplar",
              action: "updated",
              entity_id: promoted.eksemplar_id,
            });
          }
          expiredReservations += 1;
        }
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
          const notifikasi = await prisma.notifikasi.create({
            data: {
              pengguna_id: r.pengguna_id,
              target_peran: "warga",
              judul,
              pesan: `Segera ambil buku "${r.buku.judul}" (${r.kode_reservasi}) di perpustakaan sebelum batas waktu berakhir dalam kurang dari 1 jam.`,
              tautan: `/profil/peminjaman/${r.id}`,
            },
          });
          emitRealtimeEvent({
            topic: "notifikasi",
            action: "created",
            pengguna_id: r.pengguna_id,
            target_peran: "warga",
            entity_id: notifikasi.id,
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

      if (diffDays < 0) {
        const daysOverdue = Math.abs(diffDays);
        const expectedNominal = daysOverdue * dendaPerHari;
        let pinjamanBerubah = false;
        let dendaBerubah = false;
        let notifikasiDendaDibuat = false;

        const dendaId = await prisma.$transaction(async (tx) => {
          if (p.status === "aktif") {
            await tx.pinjaman.update({
              where: { id: p.id },
              data: { status: "terlambat" },
            });
            overdueMarked += 1;
            pinjamanBerubah = true;
          }

          const existingFine = p.denda[0];
          let idDenda: string | null = null;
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
            finesAccrued += 1;
            dendaBerubah = true;
            notifikasiDendaDibuat = true;
          } else if (existingFine.jumlah_hari_terlambat < daysOverdue) {
            await tx.denda.update({
              where: { id: existingFine.id },
              data: {
                jumlah_hari_terlambat: daysOverdue,
                nominal: expectedNominal,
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
            finesAccrued += 1;
            dendaBerubah = true;
            notifikasiDendaDibuat = true;
          }
          return idDenda;
        });

        if (pinjamanBerubah) {
          emitRealtimeEvent({
            topic: "pinjaman",
            action: "updated",
            pengguna_id: p.pengguna_id,
            entity_id: p.id,
          });
        }
        if (dendaBerubah) {
          emitRealtimeEvent({
            topic: "denda",
            action: "updated",
            pengguna_id: p.pengguna_id,
            entity_id: dendaId ?? undefined,
          });
        }
        if (notifikasiDendaDibuat) {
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
    if (isTransactionConflict(err)) {
      return problemResponse(409, "CONCURRENT_REQUEST", "Sirkulasi Berubah", "Transaksi sirkulasi berubah selama scheduler berjalan. Jalankan ulang scheduler.");
    }
    console.error("Cron harian error:", err);
    return problemResponse(500, "INTERNAL_ERROR", "Kesalahan Server", "Gagal menjalankan scheduler harian.");
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
