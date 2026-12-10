import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/SiteFooter";
import { Archivo, Cairo, Inter } from "next/font/google";
import { ViewTransition } from "react";
import Script from "next/script";
import { dirOf, getDict, isLocale, LOCALES } from "@/lib/i18n";
import { Fx } from "@/components/Fx";
import "../globals.css";

const archivo = Archivo({ subsets: ["latin"], weight: ["600", "800", "900"], variable: "--f-title", display: "swap" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--f-text", display: "swap" });
const cairo = Cairo({ subsets: ["arabic", "latin"], weight: ["400", "600", "700", "800"], variable: "--f-ar", display: "swap" });

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = getDict(isLocale(locale) ? locale : "fr");
  return {
    title: { default: t.meta.title, template: `%s · ${t.meta.title}` },
    description: t.meta.description,
    manifest: "/manifest.webmanifest",
    icons: { icon: "/icons/icon.svg", apple: "/icons/icon-192.png" },
    appleWebApp: { capable: true, title: "Sellekha", statusBarStyle: "black" },
  };
}

export const viewport: Viewport = { themeColor: "#16161A", width: "device-width", initialScale: 1 };

// Avant le premier affichage de l'accueil : l'écran d'entrée ne joue qu'une fois par visite.
const INTRO_SCRIPT = `try{if(location.pathname.split('/').filter(Boolean).length<2&&!sessionStorage.getItem('sk_intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('sk-intro')}catch(e){}`;
const SW_SCRIPT = `if('serviceWorker' in navigator&&location.hostname!=='localhost'){addEventListener('load',()=>navigator.serviceWorker.register('/sw.js'))}`;

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} dir={dirOf(locale)} suppressHydrationWarning className={`${archivo.variable} ${inter.variable} ${cairo.variable}`}>
      <body>
        <ViewTransition default="sk-page">{children}</ViewTransition>
        <SiteFooter locale={locale} />
        <Fx />
        <Script id="sk-intro" strategy="beforeInteractive">{INTRO_SCRIPT}</Script>
        <Script id="sk-sw" strategy="afterInteractive">{SW_SCRIPT}</Script>
      </body>
    </html>
  );
}
