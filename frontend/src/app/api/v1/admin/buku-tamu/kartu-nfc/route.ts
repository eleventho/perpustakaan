import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { prisma } from "@/server/prisma";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { catatAuditCommit } from "@/server/audit";
import { emitRealtimeEvent } from "@/server/realtime";

const tautkanKartuNfcSchema = z.object({
  pengguna_id: z.string().trim().min(1).max(64),
  token_nfc: z.string().uuid(),
});

function pelanggaranUnik(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  let outcome = "gagal";

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      outcome = "ditolak";
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      outcome = "json_tidak_valid";
      return problemResponse(
        400,
        "INVALID_JSON",
        "Format Tidak Valid",
        "Isi permintaan tautan kartu NFC harus berupa JSON yang valid."
      );
    }

    const parsed = tautkanKartuNfcSchema.safeParse(body);
    if (!parsed.success) {
      outcome = "validasi_gagal";
      return problemResponse(
        422,
        "VALIDATION_ERROR",
        "Validasi Gagal",
        "Identitas warga atau token kartu NFC tidak valid."
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const member = await tx.pengguna.findFirst({
          where: {
            id: parsed.data.pengguna_id,
            deleted_at: null,
            peran: { has: "warga" },
          },
          select: {
            id: true,
            nama_lengkap: true,
            nomor_induk: true,
            token_nfc: true,
          },
        });

        if (!member) return null;

        await tx.pengguna.update({
          where: { id: member.id },
          data: { token_nfc: parsed.data.token_nfc },
        });

        await catatAuditCommit(tx, {
          pengguna_id: auth.pengguna.id,
          konteks_peran: auth.pengguna.is_admin_master
            ? "admin_master"
            : "admin",
          aksi: "tautkan_kartu_nfc",
          pesan_commit: member.token_nfc
            ? `Mengganti kartu NFC warga ${member.nomor_induk}`
            : `Menautkan kartu NFC warga ${member.nomor_induk}`,
          tabel: "pengguna",
          entitas_id: member.id,
        });

        return {
          id: member.id,
          nama_lengkap: member.nama_lengkap,
          nomor_induk: member.nomor_induk,
          kartu_diganti: Boolean(member.token_nfc),
        };
      },
      { isolationLevel: "Serializable" }
    );

    if (!result) {
      outcome = "warga_tidak_ditemukan";
      return problemResponse(
        404,
        "USER_NOT_FOUND",
        "Warga Tidak Ditemukan",
        "Warga yang dipilih tidak ditemukan atau tidak lagi aktif."
      );
    }

    outcome = "berhasil";
    emitRealtimeEvent({
      topic: "pengguna",
      action: "updated",
      pengguna_id: result.id,
      entity_id: result.id,
    });

    return NextResponse.json({ data: result });
  } catch (error) {
    if (pelanggaranUnik(error)) {
      outcome = "token_sudah_digunakan";
      return problemResponse(
        409,
        "NFC_TOKEN_ALREADY_ASSIGNED",
        "Token Kartu Sudah Tertaut",
        "Token NFC tersebut sudah dipasangkan ke warga lain. Tulis kartu kembali lalu coba ulang."
      );
    }
    if (isTransactionConflict(error)) {
      outcome = "konflik";
      return problemResponse(
        409,
        "CONCURRENT_REQUEST",
        "Data Kartu Berubah",
        "Tautan kartu berubah saat diproses. Coba simpan kembali."
      );
    }

    console.error("Admin Buku Tamu NFC pairing error:", error);
    return problemResponse(
      500,
      "INTERNAL_ERROR",
      "Kesalahan Server",
      "Gagal menyimpan tautan kartu NFC."
    );
  } finally {
    metric("buku_tamu.kartu_nfc.dipasangkan", 1, { outcome });
    metric(
      "buku_tamu.kartu_nfc.durasi_ms",
      performance.now() - startedAt,
      { outcome }
    );
  }
}
