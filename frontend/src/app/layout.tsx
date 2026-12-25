import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { AuthProvider } from "@/lib/auth-context";
import { NotificationProvider } from "@/lib/notification-context";
import { NotifikasiPerangkatProvider } from "@/lib/notifikasi-perangkat-context";
import { ToastProvider } from "@/components/ui/toast";
import { PromptPemasangan } from "@/components/pwa/prompt-pemasangan";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Perpustakaan Digital SMK TI Bazma",
  description:
    "Sistem informasi perpustakaan digital berbasis web untuk SMK TI Bazma - Yayasan BAZMA Pertamina",
  applicationName: "BILIK",
  appleWebApp: {
    capable: true,
    title: "BILIK",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/FAV.ico",
    shortcut: "/FAV.ico",
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${plusJakartaSans.variable} ${geistMono.variable} font-sans antialiased`}
    >
      <body className="bg-background text-foreground flex min-h-screen flex-col font-sans">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AuthProvider>
            <NotificationProvider>
              <NotifikasiPerangkatProvider>
                <ToastProvider>{children}</ToastProvider>
                <PromptPemasangan />
              </NotifikasiPerangkatProvider>
            </NotificationProvider>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
