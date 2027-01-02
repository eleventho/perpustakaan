import type { MetadataRoute } from "next";
import { prisma } from "@/server/prisma";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: "/", changeFrequency: "daily", priority: 1 },
    { url: "/pencarian", changeFrequency: "daily", priority: 0.9 },
    { url: "/layanan-dan-ketentuan", changeFrequency: "monthly", priority: 0.6 },
    { url: "/tentang", changeFrequency: "monthly", priority: 0.5 },
    { url: "/tentang-pengembang", changeFrequency: "monthly", priority: 0.4 },
  ];

  try {
    const books = await prisma.buku.findMany({
      where: { archived_at: null },
      select: { slug: true, created_at: true },
      orderBy: { created_at: "desc" },
      take: 500,
    });

    const bookRoutes: MetadataRoute.Sitemap = books.map((b) => ({
      url: `/buku/${b.slug}`,
      lastModified: b.created_at,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    return [...staticRoutes, ...bookRoutes];
  } catch {
    return staticRoutes;
  }
}
