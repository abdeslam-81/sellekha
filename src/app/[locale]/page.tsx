import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getDict, isLocale, type Locale } from "@/lib/i18n";
import { PublicHeader } from "@/components/PublicHeader";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const user = await getUser();
  if (user) redirect(user.role === "magasin" || user.role === "admin" ? `/${locale}/magasin` : `/${locale}/espace`);
  const t = getDict(locale);
  const roles = ["magasin", "pro", "client", "livreur"] as const;
  return (
    <div className="pub">
      <PublicHeader locale={locale} />
      <section className="hero">
        <h1>{t.home.title}</h1>
        <p>{t.home.sub}</p>
        <div className="row">
          <a className="btn y" href={`/${locale}/inscription`}>{t.home.register}</a>
          <a className="btn" href={`/${locale}/connexion`}>{t.home.login}</a>
        </div>
      </section>
      <main>
        <h2>{t.home.who}</h2>
        <div className="roles">
          {roles.map((r) => (
            <a key={r} className="card" href={`/${locale}/inscription?role=${r}`} style={{ textDecoration: "none" }}>
              <h3>{t.roles[r]}</h3>
              <p className="sub">{t.roleDesc[r]}</p>
            </a>
          ))}
        </div>
        <p className="foot">{t.home.free}</p>
      </main>
    </div>
  );
}
