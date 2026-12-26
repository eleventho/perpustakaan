import { Prisma } from "@prisma/client";

export async function sinkronkanKeanggotaanWarga(
  tx: Prisma.TransactionClient,
  penggunaId: string,
  termasukWarga: boolean,
  berlakuPada = new Date()
) {
  const keanggotaanAktif = await tx.keanggotaanWarga.findFirst({
    where: { pengguna_id: penggunaId, berakhir_pada: null },
    orderBy: { mulai_berlaku_pada: "desc" },
    select: { id: true, mulai_berlaku_pada: true },
  });

  if (termasukWarga) {
    if (!keanggotaanAktif) {
      await tx.keanggotaanWarga.create({
        data: {
          pengguna_id: penggunaId,
          mulai_berlaku_pada: berlakuPada,
        },
      });
    }
    return;
  }

  if (!keanggotaanAktif) return;
  if (keanggotaanAktif.mulai_berlaku_pada > berlakuPada) {
    await tx.keanggotaanWarga.delete({ where: { id: keanggotaanAktif.id } });
    return;
  }
  await tx.keanggotaanWarga.update({
    where: { id: keanggotaanAktif.id },
    data: { berakhir_pada: berlakuPada },
  });
}
