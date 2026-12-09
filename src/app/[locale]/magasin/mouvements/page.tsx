import { query } from "@/lib/db";
import { getDict, isLocale, type Locale } from "@/lib/i18n";
import { getShop } from "@/lib/shop";
import { addMovement } from "@/app/actions/shop";
import { Flash } from "@/components/Flash";
import { MovementRows, type MvRow } from "@/components/MovementRows";

const KINDS = ["in", "out", "transfer", "count", "sale"] as const;

export default async function Movements({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { business, store, stores } = await getShop(locale);
  const kind = (KINDS as readonly string[]).includes(sp.t ?? "") ? sp.t! : "";
  const [parts, rows] = await Promise.all([
    query<{ id: string; ref: string; name: string; qty: number }>(
      `SELECT p.id, p.ref, p.name, COALESCE(s.qty, 0)::int AS qty FROM parts p LEFT JOIN stock s ON s.part_id = p.id AND s.store_id = $2 WHERE p.business_id = $1 ORDER BY p.ref`, [business.id, store.id]),
    query<MvRow>(
      `SELECT m.id, m.kind, m.qty, m.store_id, m.to_store_id, m.unit_price, m.note, m.created_at, p.ref, p.name
         FROM movements m JOIN parts p ON p.id = m.part_id
        WHERE m.business_id = $1 AND (m.store_id = $2 OR m.to_store_id = $2) AND ($3 = '' OR m.kind = $3)
        ORDER BY m.created_at DESC LIMIT 300`, [business.id, store.id, kind]),
  ]);
  const m = t.mv;
  const base = `/${locale}/magasin/mouvements`;
  const preKind = ["in", "out", "transfer", "count"].includes(sp.kind ?? "") ? sp.kind : "in";
  const others = stores.filter((s) => s.id !== store.id);

  return (
    <>
      <div className="top"><div><h1>{m.title}</h1><p className="sub">{m.sub}</p></div></div>
      <Flash t={t} sp={sp} scope="mv" />
      <details className="card" open={!!sp.part || !!sp.err} style={{ marginBottom: 14 }}>
        <summary>+ {m.newTitle}</summary>
        <form action={addMovement}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="return" value={base} />
          <div className="fg">
            <label>{m.type}
              <select name="kind" defaultValue={preKind}>
                {(["in", "out", "transfer", "count"] as const).map((k) => <option key={k} value={k}>{m.kinds[k]}</option>)}
              </select>
            </label>
            <label className="full">{m.part}
              <select name="part_id" defaultValue={sp.part ?? ""} required>
                <option value="">—</option>
                {parts.map((p) => <option key={p.id} value={p.id}>{p.ref} · {p.name} ({p.qty})</option>)}
              </select>
            </label>
            <label>{m.qty} / {m.counted}<input name="qty" inputMode="numeric" defaultValue="1" required /></label>
            {others.length > 0 && (
              <label>{m.toStore}
                <select name="to_store" defaultValue={others[0].id}>{others.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              </label>
            )}
            <label>{m.unitBuy}<input name="unit_price" inputMode="numeric" /></label>
            <label className="full">{m.note}<input name="note" maxLength={200} /></label>
          </div>
          <button className="btn y w">{t.common.save}</button>
        </form>
      </details>
      <div className="chips">
        {["", ...KINDS].map((k) => <a key={k} href={k ? `${base}?t=${k}` : base} className={`chip${kind === k ? " on" : ""}`}>{k ? m.kinds[k as keyof typeof m.kinds] : t.common.all}</a>)}
      </div>
      <div className="card scroll" style={{ padding: "4px 12px" }}>
        <MovementRows rows={rows} t={t} locale={locale} storeId={store.id} stores={stores} />
      </div>
    </>
  );
}
