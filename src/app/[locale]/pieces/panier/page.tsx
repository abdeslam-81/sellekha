import { one } from "@/lib/db";
import { getBuyer } from "@/lib/buyer";
import { getDict, isLocale, type Locale } from "@/lib/i18n";
import { CartView } from "@/components/Cart";

export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { user } = await getBuyer(locale);
  const u = await one<{ phone: string | null }>(`SELECT phone FROM users WHERE id = $1`, [user.id]);
  return (
    <>
      <div className="top"><div><h1>{t.buy.cartTitle}</h1></div></div>
      <CartView locale={locale} t={t} phone={u?.phone ?? ""} />
    </>
  );
}
