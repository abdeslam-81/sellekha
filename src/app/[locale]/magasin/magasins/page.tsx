import { query } from "@/lib/db";
import { getDict, isLocale, money, type Locale } from "@/lib/i18n";
import { getShop, type Store } from "@/lib/shop";
import { saveStore, selectStore } from "@/app/actions/shop";
import { Flash } from "@/components/Flash";

export default async function Stores({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { business, store, stores } = await getShop(locale);
  const d30 = new Date(); d30.setDate(d30.getDate() - 29); d30.setHours(0, 0, 0, 0);
  const stats = await query<{ id: string; value: number; outs: number; ca: number }>(
    `SELECT st.id,
            COALESCE((SELECT sum(s.qty * COALESCE(p.buy_price, 0)) FROM stock s JOIN parts p ON p.id = s.part_id WHERE s.store_id = st.id), 0)::int AS value,
            (SELECT count(*) FROM parts p WHERE p.business_id = $1 AND COALESCE((SELECT qty FROM stock s WHERE s.part_id = p.id AND s.store_id = st.id), 0) <= 0)::int AS outs,
            COALESCE((SELECT sum(total) FROM sales WHERE store_id = st.id AND created_at >= $2), 0)::int AS ca
       FROM stores st WHERE st.business_id = $1`, [business.id, d30]);
  const s = t.stores;
  const editing = stores.find((x) => x.id === sp.edit);
  const form = (x?: Store) => (
    <form action={saveStore}>
      <input type="hidden" name="locale" value={locale} />
      {x && <input type="hidden" name="id" value={x.id} />}
      <div className="fg">
        <label>{s.name}<input name="name" defaultValue={x?.name} required maxLength={120} /></label>
        <label>{s.wilaya}<input name="wilaya" defaultValue={x?.wilaya ?? ""} maxLength={60} /></label>
        <label>{s.commune}<input name="commune" defaultValue={x?.commune ?? ""} maxLength={60} /></label>
        <label>{s.phone}<input name="phone" defaultValue={x?.phone ?? ""} maxLength={30} inputMode="tel" dir="ltr" /></label>
      </div>
      <button className="btn y w">{t.common.save}</button>
    </form>
  );

  return (
    <>
      <div className="top"><div><h1>{s.title}</h1><p className="sub">{s.sub}</p></div></div>
      <Flash t={t} sp={sp} scope="stores" />
      <details className="card" open={!!editing || sp.err != null} style={{ marginBottom: 14 }}>
        <summary>{editing ? `${t.common.edit} · ${editing.name}` : s.add}</summary>
        {form(editing)}
      </details>
      <div className="grid g2">
        {stores.map((m) => {
          const x = stats.find((y) => y.id === m.id) ?? { value: 0, outs: 0, ca: 0 };
          return (
            <div key={m.id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <div><h2 style={{ margin: 0 }}>{m.name}</h2><p className="sub" style={{ margin: "2px 0 0" }}>{[m.code, m.wilaya, m.commune, m.phone].filter(Boolean).join(" · ")}</p></div>
                <a className="btn s" href={`?edit=${m.id}`}>{t.common.edit}</a>
              </div>
              <div className="kpis" style={{ margin: "14px 0 0" }}>
                <div className="kpi"><small>{s.stockValue}</small><span className="big">{money(x.value, locale)}</span></div>
                <div className="kpi"><small>{s.sales30}</small><span className="big">{money(x.ca, locale)}</span></div>
                <div className="kpi"><small>{s.outs}</small><span className="big">{x.outs}</span></div>
              </div>
              {m.id === store.id ? (
                <p className="sub"><span className="bd ok">{s.current}</span></p>
              ) : (
                <form action={selectStore} style={{ marginTop: 12 }}>
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="store" value={m.id} />
                  <button className="btn s">{s.switchTo}</button>
                </form>
              )}
            </div>
          );
        })}
      </div>
      <p className="foot">{s.free}</p>
    </>
  );
}
