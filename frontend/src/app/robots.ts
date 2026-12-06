import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/pencarian", "/buku/", "/layanan-dan-ketentuan", "/tentang", "/tentang-pengembang"],
        disallow: ["/admin", "/profil", "/favorit", "/notifikasi", "/masuk", "/api"],
      },
    ],
    sitemap: "/sitemap.xml",
  };
}
