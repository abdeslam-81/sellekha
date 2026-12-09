import { getDict, isLocale, tf, type Locale } from "@/lib/i18n";
import { getBuyer } from "@/lib/buyer";
import { one } from "@/lib/db";
import { Logo } from "@/components/Logo";
import { LangSwitch } from "@/components/LangSwitch";
import { ShopNav } from "@/components/ShopNav";
import { logout } from "@/app/actions/auth";
import { SpaceBand, SpaceChip } from "@/components/Space";

export default async function BuyerLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const { user, expired, daysLeft } = await getBuyer(locale);
  const t = getDict(locale);
  const base = `/${locale}/pieces`;
  const items: { k: string; l: string; s: string; icon?: string; badge?: number }[] = [
    { k: "", l: t.nav.search, s: t.nav.search, icon: "search" },
    { k: "panier", l: t.nav.cart, s: t.nav.cart },
    { k: "commandes", l: t.nav.myOrders, s: t.nav.orders },
    { k: "mecaniciens", l: t.profile.navMechanics, s: t.profile.navMechanicsShort },
  ];
  if (user.role === "pro") {
    const r = await one<{ n: number }>(`SELECT count(*)::int AS n FROM orders WHERE mechanic_id = $1 AND mechanic_status = 'requested'`, [user.id]);
    items.splice(3, 0, { k: "montages", l: t.service.jobsNav, s: t.service.jobsNav, badge: r?.n ?? 0 });
  }
  const space = user.role === "pro" ? "pro" : "client";
  return (
    <div className="space" data-space={space}>
      <style>{`@media(max-width:1099px){body{padding-bottom:76px}}`}</style>
      <header className="app">
        <div className="hd">
          <Logo href={base} />
          <SpaceChip space={space} label={t.ident[space].name} />
          <ShopNav base={base} items={items} />
          <div className="end">
            {user.role === "pro"
              ? <a href={`/${locale}/profil`} className="uname mel" title={t.profile.nav}>{user.full_name} · {t.profile.nav}</a>
              : <span className="uname" style={{ fontSize: 14, color: "#cfccc4" }}>{user.full_name} · {t.roles[user.role]}</span>}
            <LangSwitch locale={locale} label={t.common.language} />
            <form action={logout}>
              <input type="hidden" name="locale" value={locale} />
              <button className="btn s" title={t.common.logout} aria-label={t.common.logout}>⎋</button>
            </form>
          </div>
        </div>
      </header>
      {expired && <div className="banner">{t.buy.expired}</div>}
      {!expired && daysLeft != null && daysLeft <= 30 && <div className="banner">{tf(t.buy.trialLeft, { n: daysLeft })}</div>}
      <SpaceBand space={space} base={base} hello={tf(t.ident.hello, { name: user.full_name.split(" ")[0] })} name={t.ident[space].name} tag={t.ident[space].tag} />
      <main>{children}</main>
    </div>
  );
}
