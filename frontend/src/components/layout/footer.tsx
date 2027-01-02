import Link from "next/link";
import Image from "next/image";
import {
  BookOpen,
  Camera,
  HelpCircle,
  MapPin,
  Music2,
  ShieldCheck,
} from "lucide-react";

const FOOTER_LINKS = [
  {
    title: "Jelajahi",
    Icon: BookOpen,
    links: [
      { label: "Katalog Buku", href: "/pencarian" },
      { label: "Jelajahi Kategori", href: "/#kategori" },
    ],
  },
  {
    title: "Layanan",
    Icon: HelpCircle,
    links: [
      { label: "Pusat Bantuan", href: "/layanan-dan-ketentuan" },
      { label: "FAQ", href: "/layanan-dan-ketentuan#faq" },
      { label: "Peraturan Perpustakaan", href: "/layanan-dan-ketentuan#peraturan" },
    ],
  },
  {
    title: "Tentang BILIK",
    Icon: ShieldCheck,
    links: [
      { label: "Profil Perpustakaan", href: "/tentang" },
      { label: "Tentang Pengembang", href: "/tentang-pengembang" },
    ],
  },
] as const;

export function Footer({ desktopOnly = true }: { desktopOnly?: boolean }) {
  return (
    <footer
      className={`mt-10 border-t border-border pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0 ${
        desktopOnly ? "hidden lg:block" : ""
      }`}
    >
      <div className="border-b border-border bg-card">
        <div className="mx-auto flex w-[min(calc(100%-32px),1280px)] flex-col gap-5 py-7 sm:w-[min(calc(100%-48px),1280px)] sm:flex-row sm:items-center sm:justify-between sm:py-8">
          <Link
            href="/"
            className="inline-flex w-fit items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="BILIK BAZMA, kembali ke beranda"
          >
            <Image
              src="/BILIK.webp"
              alt="Logo BILIK"
              width={48}
              height={48}
              className="h-12 w-12 object-contain"
            />
            <span className="text-lg font-extrabold tracking-tight text-heading">
              BILIK BAZMA
            </span>
          </Link>
          <p className="max-w-xl text-left text-sm font-extrabold leading-relaxed text-heading sm:text-right">
            ENERGI MASA DEPAN INDONESIA
          </p>
        </div>
      </div>

      <div className="bg-primary text-primary-foreground">
        <div className="mx-auto w-[min(calc(100%-32px),1280px)] space-y-8 py-8 sm:w-[min(calc(100%-48px),1280px)] sm:py-10">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr]">
            <div className="space-y-3">
              <h2 className="text-sm font-bold tracking-wide">Perpustakaan BILIK</h2>
              <p className="max-w-sm text-xs leading-relaxed text-primary-foreground/75">
                Ruang literasi digital SMK TI BAZMA untuk menemukan bacaan, ilmu, dan inspirasi.
              </p>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-primary-foreground/75">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Jl. Cikampak Cicadas, Ciampea, Kabupaten Bogor, Jawa Barat
              </p>
            </div>

            {FOOTER_LINKS.map(({ title, Icon, links }) => (
              <nav key={title} aria-label={title} className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-bold tracking-wide">
                  <Icon className="h-4 w-4 text-primary-foreground/75" aria-hidden="true" />
                  {title}
                </h2>
                <ul className="space-y-2.5">
                  {links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-8 items-center text-xs text-primary-foreground/75 transition-colors hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>

          <div className="flex flex-col gap-4 border-t border-primary-foreground/20 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-primary-foreground/70">
              © {new Date().getFullYear()} BILIK | Perpustakaan Digital SMK TI BAZMA
            </p>
            <nav aria-label="Media sosial resmi" className="flex flex-wrap items-center gap-2">
              <Link
                href="https://www.instagram.com/smktibazma/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram resmi SMK TI BAZMA"
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary-foreground/25 px-3 text-primary-foreground/80 transition-colors hover:bg-primary-foreground/10 hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs">@smktibazma</span>
              </Link>
              <Link
                href="https://www.tiktok.com/@smktibazmaibs"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TikTok resmi SMK TI BAZMA"
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary-foreground/25 px-3 text-primary-foreground/80 transition-colors hover:bg-primary-foreground/10 hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
              >
                <Music2 className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs">@smktibazmaibs</span>
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}
