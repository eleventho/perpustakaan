import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { requireAdmin } from "@/server/auth";
import { isTransactionConflict, problemResponse } from "@/server/errors";
import { pindaiOpnameSchema } from "@/lib/opname-validation";
import { pindaiEksemplarOpname } from "@/server/opname/service";
import { punyaAksesSesi } from "@/server/akses-sesi";
import { prisma } from "@/server/prisma";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return problemResponse(
        auth.error.status,
        auth.error.code,
        auth.error.title,
        auth.error.detail
      );
    }

    const { id } = await context.params;
    const sesi = await prisma.opnameSesi.findUnique({
      where: { id },
      select: { kode_akses_hash: true },
    });
    if (
      sesi?.kode_akses_hash &&
      !punyaAksesSesi(request, auth, "opname", id)
    ) {
      metric("opname.pindai.ditolak_akses", 1, { hasil: "kode_diperlukan" });
      return problemResponse(
        403,
        "KODE_AKSES_DIPERLUKAN",
        "Kode Akses Diperlukan",
        "Buka sesi dengan kode akses sebelum melakukan pemindaian."
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = pindaiOpnameSchema.safeParse(body);
    if (!parsed.success) {
      return problemResponse(
        422,
        "DATA_TIDAK_VALID",
        "Validasi Gagal",
        parsed.error.issues[0]?.message || "Data pemindaian tidak valid."
      );
    }

    const result = await pindaiEksemplarOpname(
      {
        sesi_id: id,
        kode_barcode: parsed.data.kode_barcode,
        kondisi: parsed.data.kondisi,
        konfirmasi_perubahan: parsed.data.konfirmasi_perubahan,
        kondisi_sebelumnya: parsed.data.kondisi_sebelumnya,
      },
      auth.pengguna
    );

    if (!result.ok) {
      if (result.error.data) {
        return NextResponse.json(
          {
            type: `https://bilik.smktibazma.sch.id/problems/${result.error.code.toLowerCase().replace(/_/g, "-")}`,
            title: result.error.title,
            status: result.error.status,
            code: result.error.code,
            detail: result.error.detail,
            instance: "/api/v1",
            data: result.error.data,
          },
          {
            status: result.error.status,
            headers: { "Content-Type": "application/problem+json" },
          }
        );
      }
      return problemResponse(
        result.error.status,
        result.error.code,
        result.error.title,
        result.error.detail
      );
    }

    return NextResponse.json({ ok: true, data: result.data });
  } catch (err) {
    if (isTransactionConflict(err)) {
      return problemResponse(
        409,
        "TRANSAKSI_BERSAMAAN",
        "Konflik Pemindaian",
        "Eksemplar baru saja dipindai oleh Admin lain secara bersamaan."
      );
    }
    console.error("Admin opname pindai POST error:", err);
    return problemResponse(
      500,
      "KESALAHAN_INTERNAL",
      "Kesalahan Server",
      "Gagal memproses pemindaian eksemplar."
    );
  }
}
