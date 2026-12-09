import { redirect } from "next/navigation";
import { homePath, requireUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { getDict, isLocale, tf, type Locale } from "@/lib/i18n";
import { PublicHeader } from "@/components/PublicHeader";
import { logout } from "@/app/actions/auth";

export default async function Space({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const user = await requireUser(locale);
  if (user.role !== "livreur" && user.role !== "admin") redirect(homePath(locale, user.role));
  const t = getDict(locale);
  const sub = await one<{ trial_ends_at: string | null }>(`SELECT trial_ends_at FROM subscriptions WHERE user_id = $1 AND space = $2`, [user.id, user.role]);
  const role = user.role === "admin" ? "admin" : user.role;
  return (
    <div className="pub">
      <PublicHeader locale={locale} />
      <main style={{ maxWidth: 720 }}>
        <h1>{tf(t.space.title, { name: user.full_name })}</h1>
        <p className="sub">{t.roles[role]}</p>
        <div className="card sec">
          {sub?.trial_ends_at && (
            <p className="okmsg">{tf(t.space.trial, { date: new Date(sub.trial_ends_at).toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR") })}</p>
          )}
          <p>{tf(t.space.soon, { role: t.roles[role] })}</p>
        </div>
        <form action={logout} className="sec">
          <input type="hidden" name="locale" value={locale} />
          <button className="btn">{t.common.logout}</button>
        </form>
      </main>
    </div>
  );
}
