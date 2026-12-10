import { isLocale, type Locale } from "@/lib/i18n";
import { PublicHeader } from "@/components/PublicHeader";

const PHOTOS = [
  ["Ventilated Curve Drilled Brake Rotor", "https://commons.wikimedia.org/wiki/File:Ventilated_Curve_Drilled_Brake_Rotor.jpg", "Atharv Chandel", "CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"],
  ["SparkPlug ILZKBR7A", "https://commons.wikimedia.org/wiki/File:SparkPlug_ILZKBR7A.jpg", "NGK SPARKPLUG", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"],
  ["Olejový filtr s těsněním", "https://commons.wikimedia.org/wiki/File:Olejov%C3%BD_filtr_s_t%C4%9Bsn%C4%9Bn%C3%ADm.jpg", "Voton.cz autodíly", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"],
  ["Turbocharger transparent background", "https://commons.wikimedia.org/wiki/File:Turbocharger_transparent_background.png", "Quentin Schwinn (NASA)", "Public domain", ""],
  ["Batterie TUNDRA EFB", "https://commons.wikimedia.org/wiki/File:Batterie_TUNDRA_EFB.jpg", "Rombat france", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"],
] as const;

const T = {
  fr: { h: "Crédits photos", p: "Les photos de pièces viennent de Wikimedia Commons. Nous les avons détourées et recadrées ; les versions modifiées des images CC BY-SA restent sous la même licence." },
  en: { h: "Photo credits", p: "Part photos come from Wikimedia Commons. We cut them out and cropped them; modified versions of CC BY-SA images stay under the same licence." },
  ar: { h: "مصادر الصور", p: "صور القطع مأخوذة من ويكيميديا كومنز. قمنا بقصّها وتعديلها، وتبقى النسخ المعدّلة من صور CC BY-SA تحت نفس الرخصة." },
} as const;

export default async function Credits({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = T[locale];
  return (
    <>
      <PublicHeader locale={locale} />
      <main style={{ maxWidth: 720 }}>
        <h1>{t.h}</h1>
        <p>{t.p}</p>
        <ul className="clist">
          {PHOTOS.map(([title, url, author, lic, licUrl]) => (
            <li key={url} dir="ltr">
              <a href={url} rel="noopener" target="_blank">{title}</a> · {author} ·{" "}
              {licUrl ? <a href={licUrl} rel="noopener" target="_blank">{lic}</a> : lic}
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
