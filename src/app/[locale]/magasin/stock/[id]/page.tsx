import { notFound } from "next/navigation";
import { one, query } from "@/lib/db";
import { getDict, isLocale, money, tf, type Locale } from "@/lib/i18n";
import { getShop } from "@/lib/shop";
import { deletePart, savePart } from "@/app/actions/shop";
import { Flash } from "@/components/Flash";
import { MovementRows, type MvRow } from "@/components/MovementRows";

interface Part {
  id: string; ref: string; name: string; category: string | null; brand: string | null; mfr_ref: string | null; buy_price: number | null; b2b_price: number | null; b2c_price: number | null;
  min_qty: number; supplier_id: string | null; condition: string; location: string | null; source_url: string | null; note: string | null;
}

export default async function PartPage({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale: l, id } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { business, store, stores } = await getShop(locale);
  const isNew = id === "nouveau";
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const p = isNew ? undefined : await one<Part>(`SELECT * FROM parts WHERE id = $1 AND business_id = $2`, [id, business.id]);
  if (!isNew && !p) notFound();
  const [suppliers, cats, vehicles, stock, moves] = await Promise.all([
    query<{ id: string; name: string }>(`SELECT id, name FROM suppliers WHERE business_id = $1 ORDER BY name`, [business.id]),
    query<{ category: string }>(`SELECT DISTINCT category FROM parts WHERE business_id = $1 AND category IS NOT NULL ORDER BY category`, [business.id]),
    p ? query<{ make: string | null; model: string | null; engine: string | null; year_from: number | null; year_to: number | null }>(`SELECT make, model, engine, year_from, year_to FROM part_vehicles WHERE part_id = $1`, [p.id]) : [],
    p ? query<{ store_id: string; qty: number }>(`SELECT store_id, qty FROM stock WHERE part_id = $1`, [p.id]) : [],
    p ? query<MvRow>(
      `SELECT m.id, m.kind, m.qty, m.store_id, m.to_store_id, m.unit_price, m.note, m.created_at, p.ref, p.name
         FROM movements m JOIN parts p ON p.id = m.part_id
        WHERE m.part_id = $1 AND (m.store_id = $2 OR m.to_store_id = $2) ORDER BY m.created_at DESC LIMIT 12`, [p.id, store.id]) : [],
  ]);
  const qtyAt = (sid: string) => stock.find((s) => s.store_id === sid)?.qty ?? 0;
  const vehText = vehicles.map((v) => [v.make ?? "", v.model ?? "", v.engine ?? "", v.year_from ? `${v.year_from}${v.year_to ? "-" + v.year_to : ""}` : ""].join(" ; ").replace(/( ; )+$/, "")).join("\n");
  const tp = t.part;
  const base = `/${locale}/magasin`;
  const marginPct = p?.b2c_price && p.buy_price ? Math.round((100 * (p.b2c_price - p.buy_price)) / p.b2c_price) : null;
  const F = ({ k, label, v, num, ph }: { k: string; label: string; v?: string | number | null; num?: boolean; ph?: string }) => (
    <label>{label}<input name={k} defaultValue={v ?? ""} inputMode={num ? "numeric" : undefined} placeholder={ph} list={k === "category" ? "cats" : undefined} /></label>
  );

  return (
    <>
      <p className="noprint"><a href={`${base}/stock`}>← {t.nav.stock}</a></p>
      <div className="top">
        <div>
          <h1>{p ? p.name : tp.newTitle}</h1>
          <p className="sub">{p ? `${p.ref}${p.category ? " · " + p.category : ""}` : tp.newSub}</p>
        </div>
      </div>
      <Flash t={t} sp={sp} scope="part" />
      {p && (
        <>
          <div className="kpis">
            {stores.map((s) => (
              <div key={s.id} className={`kpi${s.id === store.id ? " hot" : ""}`}><small>{s.name}</small><span className="big">{qtyAt(s.id)}</span><small>{tp.inStock}</small></div>
            ))}
            <div className="kpi"><small>{tp.marginB2C}</small><span className="big mg">{marginPct != null ? `${marginPct} %` : "—"}</span><small>{marginPct != null ? tf(tp.perPiece, { x: money(p.b2c_price! - p.buy_price!, locale) }) : ""}</small></div>
          </div>
          <div className="row" style={{ marginBottom: 14 }}>
            <a className="btn" href={`${base}/mouvements?part=${p.id}&kind=in`}>{tp.moveIn}</a>
            <a className="btn" href={`${base}/mouvements?part=${p.id}&kind=out`}>{tp.moveOut}</a>
            <a className="btn" href={`${base}/mouvements?part=${p.id}&kind=transfer`}>{tp.moveTransfer}</a>
            <a className="btn" href={`${base}/mouvements?part=${p.id}&kind=count`}>{tp.moveCount}</a>
          </div>
        </>
      )}
      <form action={savePart} className="card">
        <input type="hidden" name="locale" value={locale} />
        {p && <input type="hidden" name="id" value={p.id} />}
        <div className="fg">
          {!p && <F k="ref" label={tp.ref} ph={tp.refPh} />}
          <F k="name" label={tp.name} v={p?.name} />
          <F k="category" label={tp.category} v={p?.category} />
          <F k="brand" label={tp.brand} v={p?.brand} />
          <F k="mfr_ref" label={tp.mfrRef} v={p?.mfr_ref} />
          <F k="location" label={tp.location} v={p?.location} />
          <F k="buy_price" label={tp.buy} v={p?.buy_price} num />
          <F k="b2b_price" label={tp.b2b} v={p?.b2b_price} num />
          <F k="b2c_price" label={tp.b2c} v={p?.b2c_price} num />
          <F k="min_qty" label={tp.min} v={p?.min_qty ?? 2} num />
          <label>{tp.supplier}
            <select name="supplier_id" defaultValue={p?.supplier_id ?? ""}>
              <option value="">—</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>{tp.condition}
            <select name="condition" defaultValue={p?.condition ?? "new"}>
              {(["new", "used", "refurb", "unknown"] as const).map((c) => <option key={c} value={c}>{tp.conditions[c]}</option>)}
            </select>
          </label>
          <label className="full">{tp.vehicles} <span>({tp.vehiclesHint})</span>
            <textarea name="vehicles" rows={4} defaultValue={vehText} placeholder={"Renault ; Clio 4 ; 1.5 dCi ; 2012-2019"} dir="ltr" />
          </label>
        </div>
        <datalist id="cats">{cats.map((c) => <option key={c.category} value={c.category} />)}</datalist>
        <button className="btn y">{tp.save}</button>
      </form>
      {p && (
        <>
          <div className="sec">
            <h3>{tp.history}</h3>
            <div className="scroll"><MovementRows rows={moves} t={t} locale={locale} storeId={store.id} stores={stores} /></div>
            {p.source_url && /^https:\/\//.test(p.source_url) && (
              <p className="foot">{tp.source} : <a href={p.source_url} target="_blank" rel="noopener noreferrer">{p.source_url.replace(/^https:\/\/(www\.)?/, "").slice(0, 60)}</a>{p.note ? " · " + p.note : ""}</p>
            )}
          </div>
          <form action={deletePart} className="row sec">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="id" value={p.id} />
            <label style={{ flex: "0 1 auto", display: "flex", gap: 8, alignItems: "center", color: "var(--ink)", fontSize: 15 }}><input type="checkbox" name="confirm" /> {tp.confirmDel}</label>
            <button className="btn d">{tp.del}</button>
          </form>
        </>
      )}
    </>
  );
}
