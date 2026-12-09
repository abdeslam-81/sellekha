import { getDict, isLocale, tf, type Locale } from "@/lib/i18n";
import { getShop, listParts } from "@/lib/shop";
import { Pos } from "@/components/Pos";

export default async function Till({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { business, store } = await getShop(locale);
  const parts = (await listParts(business.id, store.id)).map((p) => ({
    id: p.id, ref: p.ref, name: p.name, qty: p.qty, min: p.min_qty, b2b: p.b2b_price, b2c: p.b2c_price,
    hay: [p.ref, p.name, p.brand, p.mfr_ref, p.category, p.vehicles, p.location].join(" ").toLowerCase(), vehicles: p.vehicles,
  }));
  return (
    <Pos
      key={store.id}
      locale={locale}
      t={t}
      title={tf(t.pos.title, { store: store.name })}
      storeName={store.name}
      parts={parts}
      defaultKind={business.sales_mode === "b2b" ? "B2B" : "B2C"}
    />
  );
}
