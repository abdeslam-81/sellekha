import { Logo } from "./Logo";
import { LangSwitch } from "./LangSwitch";
import { logout } from "@/app/actions/auth";
import type { Dict, Locale } from "@/lib/i18n";
import { SpaceChip, type SpaceKind } from "./Space";

/** En-tête des espaces sans onglets (livreur, profil, profil public). */
export function SimpleHeader({ locale, t, home, links = [], user, space }: {
  locale: Locale; t: Dict; home: string; links?: { href: string; label: string; on?: boolean }[]; user?: { full_name: string } | null; space?: SpaceKind;
}) {
  return (
    <header className="app">
      <div className="hd">
        <Logo href={home} />
        {space && <SpaceChip space={space} label={t.ident[space].name} />}
        <nav className="tabs inl" style={{ position: "static", background: "none", border: 0, padding: 0 }}>
          {links.map((x) => <a key={x.href} href={x.href} className={x.on ? "on" : ""} style={{ flexDirection: "row", fontSize: 14 }}>{x.label}</a>)}
        </nav>
        <div className="end">
          {user && <span className="uname" style={{ fontSize: 14, color: "#cfccc4" }}>{user.full_name}</span>}
          <LangSwitch locale={locale} label={t.common.language} />
          {user && (
            <form action={logout}><input type="hidden" name="locale" value={locale} /><button className="btn s" aria-label={t.common.logout} title={t.common.logout}>⎋</button></form>
          )}
        </div>
      </div>
    </header>
  );
}
