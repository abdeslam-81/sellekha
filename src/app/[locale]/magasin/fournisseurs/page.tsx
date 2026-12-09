import { query } from "@/lib/db";
import { getDict, isLocale, money, tf, type Locale } from "@/lib/i18n";
import { getShop, levelOf, listParts } from "@/lib/shop";
import { saveSupplier } from "@/app/actions/shop";
import { Flash } from "@/components/Flash";
import { LevelBadge } from "@/components/LevelBadge";
import { CopyButton } from "@/components/CopyButton";

interface Sup { id: string; name: string; kind: string | null; city: string | null; phone: string | null; website: string | null; lead_days: number | null }

export default async function Suppliers({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { business, store } = await getShop(locale);
  const [sups, parts] = await Promise.all([
    query<Sup>(`SELECT id, name, kind, city, phone, website, lead_days FROM suppliers WHERE business_id = $1 ORDER BY name`, [business.id]),
    listParts(business.id, store.id),
  ]);
  const s = t.sup;
  const need = (p: { min_qty: number; qty: number }) => Math.max(1, p.min_qty * 2 - p.qty);
  const editing = sups.find((x) => x.id === sp.edit);

  const form = (x?: Sup) => (
    <form action={saveSupplier}>
      <input type="hidden" name="locale" value={locale} />
      {x && <input type="hidden" name="id" value={x.id} />}
      <div className="fg">
        <label>{s.name}<input name="name" defaultValue={x?.name} required maxLength={120} /></label>
        <label>{s.kind}<input name="kind" defaultValue={x?.kind ?? ""} maxLength={60} /></label>
        <label>{s.city}<input name="city" defaultValue={x?.city ?? ""} maxLength={60} /></label>
        <label>{s.phone}<input name="phone" defaultValue={x?.phone ?? ""} maxLength={30} inputMode="tel" dir="ltr" /></label>
        <label>{s.website}<input name="website" defaultValue={x?.website ?? ""} maxLength={200} type="url" dir="ltr" /></label>
        <label>{s.lead}<input name="lead_days" defaultValue={x?.lead_days ?? ""} inputMode="numeric" /></label>
      </div>
      <button className="btn y w">{t.common.save}</button>
    </form>
  );

  return (
    <>
      <div className="top"><div><h1>{s.title}</h1><p className="sub">{tf(s.sub, { store: store.name })}</p></div></div>
      <Flash t={t} sp={sp} scope="sup" />
      <details className="card" open={!!editing || sp.err != null} style={{ marginBottom: 14 }}>
        <summary>{editing ? `${t.common.edit} · ${editing.name}` : s.add}</summary>
        {form(editing)}
      </details>
      <div className="grid g2">
        {sups.map((f) => {
          const ps = parts.filter((p) => p.supplier_id === f.id);
          const al = ps.filter((p) => levelOf(p.qty, p.min_qty) !== "ok");
          const cost = al.reduce((a, p) => a + need(p) * (p.buy_price ?? 0), 0);
          const po = [tf(s.poHeader, { store: store.name, date: new Date().toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR") }), tf(s.poSupplier, { x: f.name }), "",
            ...al.map((p) => `- ${need(p)} x ${p.name} (${p.mfr_ref || p.ref})`), "", s.poThanks].join("\n");
          return (
            <div key={f.id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "start" }}>
                <div>
                  <h2 style={{ margin: 0 }}>{f.name}</h2>
                  <p className="sub" style={{ margin: "2px 0 0" }}>{[f.kind, f.city, f.phone, f.lead_days ? tf(s.delivers, { n: f.lead_days }) : ""].filter(Boolean).join(" · ")}</p>
                  {f.website && /^https:\/\//.test(f.website) && <a className="veh" href={f.website} target="_blank" rel="noopener noreferrer">{f.website.replace(/^https:\/\/(www\.)?/, "")}</a>}
                </div>
                <a className="btn s" href={`?edit=${f.id}`}>{t.common.edit}</a>
              </div>
              <h3 style={{ marginTop: 14 }}>{tf(s.toOrder, { a: al.length, b: ps.length })}</h3>
              <div className="list">
                {al.map((p) => <div key={p.id}><span>{p.name}<br /><span className="ref">{p.ref}</span> <LevelBadge qty={p.qty} min={p.min_qty} t={t} /></span><b>× {need(p)}</b></div>)}
                {!al.length && <p className="empty">{s.nothing}</p>}
              </div>
              {al.length > 0 && (
                <div className="row" style={{ marginTop: 8, justifyContent: "space-between", alignItems: "center" }}>
                  <span>{s.estimate} <b>{money(cost, locale)}</b></span>
                  <CopyButton text={po} label={s.copyPO} done={s.copied} />
                </div>
              )}
            </div>
          );
        })}
        {!sups.length && <p className="empty">{s.none}</p>}
      </div>
    </>
  );
}
