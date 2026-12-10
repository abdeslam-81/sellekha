import type { Locale } from "@/lib/i18n";

/** Pied de page commun : droits, contact et crédits des photos (obligatoires pour les images CC BY / CC BY-SA). */
export const CONTACT_EMAIL = "contact@sellekha-dz.com";

const T = {
  fr: { rights: "Tous droits réservés.", contact: "Contact", credits: "Crédits photos" },
  en: { rights: "All rights reserved.", contact: "Contact", credits: "Photo credits" },
  ar: { rights: "جميع الحقوق محفوظة.", contact: "اتصل بنا", credits: "مصادر الصور" },
} as const;

export function brandName(locale: string) {
  return locale === "ar" ? "سلّكها" : "Sellekha";
}

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = T[locale] ?? T.fr;
  return (
    <footer className="sfoot">
      <span>© 2026 {brandName(locale)}. {t.rights}</span>
      <a href={`mailto:${CONTACT_EMAIL}`}>{t.contact} : <bdi>{CONTACT_EMAIL}</bdi></a>
      <a href={`/${locale}/credits`}>{t.credits}</a>
    </footer>
  );
}
