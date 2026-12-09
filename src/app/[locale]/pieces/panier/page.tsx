import { one, query } from "@/lib/db";
import { getBuyer } from "@/lib/buyer";
import { getDict, isLocale, type Locale } from "@/lib/i18n";
import { CartView, type Mech } from "@/components/Cart";

export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { user } = await getBuyer(locale);
  const [u, mechs] = await Promise.all([
    one<{ phone: string | null }>(`SELECT phone FROM users WHERE id = $1`, [user.id]),
    // Mécaniciens proposés pour le montage, les mieux notés d'abord (filtrés par wilaya du magasin dans le panier).
    query<Mech>(
      `SELECT u.id, u.full_name AS name, u.wilaya, p.avatar_id, COALESCE(p.mobile, false) AS mobile, p.workshop_name AS workshop,
              r.avg::float AS rating, COALESCE(r.n, 0)::int AS reviews
         FROM users u LEFT JOIN profiles p ON p.user_id = u.id
         LEFT JOIN (SELECT user_id, avg(rating)::numeric(3,2) AS avg, count(*) AS n FROM reviews WHERE user_id IS NOT NULL GROUP BY user_id) r ON r.user_id = u.id
        WHERE u.role = 'pro' AND u.id <> $1
        ORDER BY r.avg DESC NULLS LAST, r.n DESC NULLS LAST LIMIT 300`, [user.id]),
  ]);
  return (
    <>
      <div className="top"><div><h1>{t.buy.cartTitle}</h1></div></div>
      <CartView locale={locale} t={t} phone={u?.phone ?? ""} mechs={user.role === "client" ? mechs : []} />
    </>
  );
}
