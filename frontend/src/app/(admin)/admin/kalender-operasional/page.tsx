import KalenderOperasionalClient from "./kalender-operasional-client";
import {
  tanggalValid,
  tanggalWibDariWaktu,
} from "@/lib/kalender-operasional";

export default async function KalenderOperasionalPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const nilaiTanggal = Array.isArray(params.tanggal)
    ? params.tanggal[0]
    : params.tanggal;
  const tanggalAwal =
    nilaiTanggal && tanggalValid(nilaiTanggal)
      ? nilaiTanggal
      : tanggalWibDariWaktu(new Date());

  return <KalenderOperasionalClient tanggalAwal={tanggalAwal} />;
}
