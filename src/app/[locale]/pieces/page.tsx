import { query } from "@/lib/db";
import { getBuyer, searchOffers } from "@/lib/buyer";
import { getDict, isLocale, money, tf, type Locale } from "@/lib/i18n";
import { AddToCart } from "@/components/Cart";

export default async function Search({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string; w?: string }> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { kind } = await getBuyer(locale);
  const q = (sp.q ?? "").slice(0, 100), w = (sp.w ?? "").slice(0, 60);
  const [offers, wilayas] = await Promise.all([
    searchOffers(q, w, kind),
    query<{ wilaya: string }>(`SELECT DISTINCT wilaya FROM stores WHERE wilaya IS NOT NULL ORDER BY wilaya`),
  ]);
  const b = t.buy;
  return (
    <>
      <div className="top"><div><h1>{b.title}</h1><p className="sub">{b.sub}</p></div></div>
      <form className="row card" action={`/${locale}/pieces`} style={{ marginBottom: 14 }}>
        <label style={{ flex: "3 1 260px" }}>{b.searchLabel}<input name="q" type="search" defaultValue={q} placeholder={b.searchPh} autoFocus /></label>
        <label style={{ flex: "1 1 160px" }}>{t.auth.wilaya}
          <select name="w" defaultValue={w}><option value="">{b.anyWilaya}</option>{wilayas.map((x) => <option key={x.wilaya}>{x.wilaya}</option>)}</select>
        </label>
        <button className="btn y">{b.go}</button>
      </form>
      <div className="card">
        {q && <p className="sub" style={{ marginTop: 0 }}>{tf(b.results, { n: offers.length })}</p>}
        {offers.map((o) => (
          <div key={o.part_id + o.store_id} className="offer">
            <div>
              <b>{o.name}</b><br />
              <span className="ref">{o.ref}{o.mfr_ref ? ` · ${o.brand ?? ""} ${o.mfr_ref}` : ""}</span>
              {o.vehicles && <><br /><span className="veh">{o.vehicles}</span></>}
              <div className="storeline">📍 {o.store_name}{o.wilaya ? ` · ${o.wilaya}` : ""} · <span className="bd ok">{tf(b.inStock, { n: o.qty })}</span></div>
            </div>
            <div style={{ textAlign: "end" }}>
              <small className="veh">{kind === "B2B" ? b.proPrice : b.price}</small><br />
              <span className="price">{money(o.price, locale)}</span><br />
              <AddToCart item={{ part_id: o.part_id, store_id: o.store_id, store: `${o.store_name}${o.wilaya ? " · " + o.wilaya : ""}`, ref: o.ref, name: o.name, price: o.price, max: o.qty }} label={b.add} done={b.added} />
            </div>
          </div>
        ))}
        {!offers.length && <p className="empty">{q ? b.none : b.hint}</p>}
      </div>
    </>
  );
}
