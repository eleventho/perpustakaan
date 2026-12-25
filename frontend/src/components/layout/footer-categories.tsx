"use client";

import * as React from "react";
import Link from "next/link";
import type { CategoryItem } from "@/types/library";

const DEFAULT_CATEGORIES: { id: string; nama: string }[] = [
  { id: "teknologi-sija", nama: "Teknologi & SIJA" },
  { id: "pemrograman-web", nama: "Pemrograman & Web" },
  { id: "jaringan-komputer", nama: "Jaringan Komputer" },
  { id: "keislaman-akhlak", nama: "Keislaman & Akhlak" },
  { id: "sastra-bahasa", nama: "Sastra & Bahasa" },
  { id: "sains-matematika", nama: "Sains & Matematika" },
  { id: "literasi-pengembangan-diri", nama: "Literasi & Pengembangan Diri" },
];

export function FooterCategories() {
  const [categories, setCategories] = React.useState<{ id: string; nama: string }[]>(DEFAULT_CATEGORIES);

  React.useEffect(() => {
    let active = true;
    fetch("/api/v1/katalog/kategori")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !Array.isArray(json?.data) || json.data.length === 0) return;
        setCategories(
          (json.data as CategoryItem[]).map((c) => ({ id: c.id, nama: c.nama }))
        );
      })
      .catch((error) => {
        console.error("Gagal memuat kategori footer:", error);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mb-8 border-b border-border pb-7">
      <h4 className="text-xs font-bold uppercase tracking-wider text-heading mb-3">
        Kategori Koleksi
      </h4>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/pencarian?kategori=${encodeURIComponent(cat.nama)}`}
            className="text-muted-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
          >
            {cat.nama}
          </Link>
        ))}
      </div>
    </div>
  );
}
