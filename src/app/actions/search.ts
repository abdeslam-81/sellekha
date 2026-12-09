"use server";
import { redirect } from "next/navigation";
import { getBuyer } from "@/lib/buyer";
import { prepareUpload } from "@/lib/files";
import { isLocale, type Locale } from "@/lib/i18n";
import { identifyPart, visionEnabled } from "@/lib/vision";

/** Recherche par photo : l'IA reconnaît la pièce, puis on cherche avec ses mots-clés. La photo n'est pas conservée. */
export async function photoSearch(f: FormData) {
  const l = f.get("locale");
  const locale: Locale = isLocale(l) ? l : "fr";
  await getBuyer(locale);
  const base = `/${locale}/pieces?mode=photo`;
  if (!visionEnabled()) redirect(`${base}&err=off`);
  const up = await prepareUpload(f.get("file"), "photo");
  if (!up || up.mime !== "image/webp") redirect(`${base}&err=file`);
  const g = await identifyPart(up!.data);
  if (!g) redirect(`${base}&err=unknown`);
  const w = String(f.get("w") ?? "").slice(0, 60);
  redirect(`${base}&q=${encodeURIComponent(g!.search_keywords.slice(0, 100))}&ai=${encodeURIComponent(g!.part_name_fr.slice(0, 80))}&pn=${encodeURIComponent(g!.part_number.slice(0, 40))}&w=${encodeURIComponent(w)}`);
}
