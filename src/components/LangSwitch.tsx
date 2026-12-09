"use client";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n";

const LABELS: Record<Locale, string> = { fr: "FR", ar: "ع", en: "EN" };

export function LangSwitch({ locale, label }: { locale: Locale; label: string }) {
  const path = usePathname() || "/";
  const rest = path.replace(/^\/(fr|ar|en)(?=\/|$)/, "");
  return (
    <nav className="langs" aria-label={label}>
      {(Object.keys(LABELS) as Locale[]).map((l) => (
        <a
          key={l}
          href={`/${l}${rest}`}
          className={l === locale ? "on" : ""}
          lang={l}
          onClick={() => { document.cookie = `sk_lang=${l}; path=/; max-age=31536000; samesite=lax`; }}
        >
          {LABELS[l]}
        </a>
      ))}
    </nav>
  );
}
