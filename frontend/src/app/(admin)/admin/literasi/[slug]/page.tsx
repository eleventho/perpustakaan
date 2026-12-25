import LiterasiSesiClient from "./sesi-client";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ baru?: string }>;
};

export default async function LiterasiSesiPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return <LiterasiSesiClient slug={slug} bukaAwal={query.baru === "1"} />;
}
