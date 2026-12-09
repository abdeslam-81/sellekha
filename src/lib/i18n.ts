import { fr } from "./dict/fr";
import { ar } from "./dict/ar";
import { en } from "./dict/en";

export const LOCALES = ["fr", "ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export type Dict = typeof fr;

const DICTS: Record<Locale, Dict> = { fr, ar, en };

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);
export const dirOf = (l: Locale) => (l === "ar" ? "rtl" : "ltr");
export const getDict = (l: Locale): Dict => DICTS[l] ?? fr;

/** Remplace {cle} par la valeur. */
export function tf(s: string, vars: Record<string, string | number> = {}) {
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

const NUM_LOCALE: Record<Locale, string> = { fr: "fr-FR", ar: "fr-FR", en: "en-US" };

export function money(n: number | null | undefined, l: Locale) {
  if (n == null || Number.isNaN(n)) return "—";
  const v = Math.round(n).toLocaleString(NUM_LOCALE[l]);
  return l === "ar" ? `${v} دج` : `${v} DA`;
}

export function shortDate(d: Date | string, l: Locale) {
  const x = new Date(d);
  return x.toLocaleString(l === "ar" ? "ar-DZ-u-nu-latn" : l === "en" ? "en-GB" : "fr-FR", {
    day: "numeric", month: "2-digit", hour: "2-digit", minute: "2-digit",
  });
}

export function longDate(d: Date, l: Locale) {
  return d.toLocaleDateString(l === "ar" ? "ar-DZ-u-nu-latn" : l === "en" ? "en-GB" : "fr-FR", {
    weekday: "long", day: "numeric", month: "long",
  });
}
