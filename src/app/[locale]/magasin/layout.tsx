import { getDict, isLocale, type Locale } from "@/lib/i18n";
import { getShop } from "@/lib/shop";
import { one } from "@/lib/db";
import { Logo } from "@/components/Logo";
import { LangSwitch } from "@/components/LangSwitch";
import { ShopNav, StoreSelect } from "@/components/ShopNav";
import { logout } from "@/app/actions/auth";
import { switchStore } from "@/app/actions/shop";
import { SpaceBand, SpaceChip } from "@/components/Space";
import { tf } from "@/lib/i18n";

export default async function ShopLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const { user, stores, store } = await getShop(locale);
  const pending = await one<{ n: number }>(`SELECT count(*)::int AS n FROM orders WHERE store_id = $1 AND status = 'pending'`, [store.id]);
  const t = getDict(locale);
  const base = `/${locale}/magasin`;
  const items = [
    { k: "", l: t.nav.dashboard, s: t.nav.dashboard },
    { k: "stock", l: t.nav.stock, s: t.nav.stock },
    { k: "caisse", l: t.nav.pos, s: t.nav.pos },
    { k: "commandes", l: t.nav.orders, s: t.nav.ordersShort, badge: pending?.n ?? 0 },
    { k: "mouvements", l: t.nav.movements, s: t.nav.movementsShort },
    { k: "fournisseurs", l: t.nav.suppliers, s: t.nav.suppliersShort },
    { k: "magasins", l: t.nav.stores, s: t.nav.storesShort },
  ];
  return (
    <div className="space" data-space="magasin">
      <style>{`body{padding-bottom:0}@media(max-width:1099px){body{padding-bottom:76px}}`}</style>
      <header className="app">
        <div className="hd">
          <Logo href={base} />
          <SpaceChip space="magasin" label={t.ident.magasin.name} />
          <ShopNav base={base} items={items} />
          <div className="end">
            <StoreSelect stores={stores} current={store.id} label={t.common.store} action={switchStore} locale={locale} />
            <LangSwitch locale={locale} label={t.common.language} />
            <form action={logout}>
              <input type="hidden" name="locale" value={locale} />
              <button className="btn s" title={t.common.logout} aria-label={t.common.logout}>⎋</button>
            </form>
          </div>
        </div>
      </header>
      <SpaceBand space="magasin" base={base} hello={tf(t.ident.hello, { name: user.full_name.split(" ")[0] })} name={`${t.ident.magasin.name} · ${store.name}`} tag={t.ident.magasin.tag} />
      <main>{children}</main>
    </div>
  );
}
