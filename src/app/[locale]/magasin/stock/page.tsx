import { getDict, isLocale, money, tf, type Locale } from "@/lib/i18n";
import { getShop, levelOf, listParts, matches } from "@/lib/shop";
import { LevelBadge } from "@/components/LevelBadge";
import { Flash } from "@/components/Flash";

type SP = { q?: string; cat?: string; al?: string; ok?: string; err?: string };

export default async function Stock({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SP> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { business, store } = await getShop(locale);
  const all = await listParts(business.id, store.id);
  const q = (sp.q ?? "").slice(0, 100), cat = sp.cat ?? "", al = sp.al === "1";
  const cats = [...new Set(all.map((p) => p.category).filter(Boolean) as string[])].sort();
  const ps = all.filter((p) => (!cat || p.category === cat) && (!al || levelOf(p.qty, p.min_qty) !== "ok") && (!q || matches(p, q)));
  const base = `/${locale}/magasin/stock`;
  const link = (o: Partial<SP>) => { const u = new URLSearchParams(); const m = { q, cat, al: al ? "1" : "", ...o }; Object.entries(m).forEach(([k, v]) => v && u.set(k, v)); const s = u.toString(); return s ? `${base}?${s}` : base; };
  const th = t.stock;

  return (
    <>
      <div className="top">
        <div>
          <h1>{tf(th.title, { store: store.name })}</h1>
          <p className="sub">{tf(th.count, { n: ps.length, q: ps.reduce((a, p) => a + p.qty, 0) })}</p>
        </div>
        <div className="row" style={{ flex: "0 1 auto" }}>
          <a className="btn" href={`${base}/export`} download>{th.exportCsv}</a>
          <a className="btn y" href={`${base}/nouveau`}>{th.newPart}</a>
        </div>
      </div>
      <Flash t={t} sp={sp} scope="part" />
      <form className="row" action={base}>
        <label style={{ flex: "3 1 260px" }}>{th.searchLabel}<input name="q" type="search" placeholder={th.searchPh} defaultValue={q} /></label>
        {cat && <input type="hidden" name="cat" value={cat} />}
        <label style={{ flex: "0 0 auto", display: "flex", gap: 8, alignItems: "center", minHeight: 44, fontSize: 15, color: "var(--ink)" }}>
          <input type="checkbox" name="al" value="1" defaultChecked={al} /> {th.alertsOnly}
        </label>
        <button className="btn k">{th.go}</button>
      </form>
      <div className="chips">
        {["", ...cats].map((c) => <a key={c} href={link({ cat: c })} className={`chip${cat === c ? " on" : ""}`}>{c || t.common.all}</a>)}
      </div>
      <div className="card scroll" style={{ padding: "4px 12px" }}>
        <table className="stack">
          <thead><tr><th>{th.thRef}</th><th>{th.thPart}</th><th>{th.thVeh}</th><th className="n">{th.thHere}</th><th className="n">{th.thOthers}</th><th className="n">{th.thB2C}</th><th className="n">{th.thB2B}</th></tr></thead>
          <tbody>
            {ps.map((p) => (
              <tr key={p.id} className="click">
                <td className="ref" data-l={th.thRef}><a className="cell" href={`${base}/${p.id}`}>{p.ref}</a></td>
                <td data-l={th.thPart}><a className="cell" href={`${base}/${p.id}`}><b>{p.name}</b>{p.location && <><br /><span className="veh">{tf(th.location, { x: p.location })}</span></>}</a></td>
                <td className="veh" data-l={th.thVeh}>{p.vehicles}</td>
                <td className="n" data-l={th.thHere}><LevelBadge qty={p.qty} min={p.min_qty} t={t} /></td>
                <td className="n" data-l={th.thOthers}>{p.total_qty - p.qty}</td>
                <td className="n" data-l={th.thB2C}>{p.b2c_price ? money(p.b2c_price, locale) : <span className="bd low">{th.toFix}</span>}</td>
                <td className="n" data-l={th.thB2B}>{money(p.b2b_price, locale)}</td>
              </tr>
            ))}
            {!ps.length && <tr><td colSpan={7} className="empty">{th.none} {!all.length && th.emptyCatalog}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
