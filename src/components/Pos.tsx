"use client";
import { useActionState, useMemo, useState } from "react";
import { recordSale, type SaleState } from "@/app/actions/shop";
import { money, shortDate, tf, type Dict, type Locale } from "@/lib/i18n";
import { levelOf } from "@/lib/levels";

interface P { id: string; ref: string; name: string; qty: number; min: number; b2b: number | null; b2c: number | null; hay: string; vehicles: string }
interface Line { id: string; q: number; pu: number }
type Kind = "B2C" | "B2B";

export function Pos({ locale, t, title, storeName, parts, defaultKind }: { locale: Locale; t: Dict; title: string; storeName: string; parts: P[]; defaultKind: Kind }) {
  const tp = t.pos;
  const [kind, setKind] = useState<Kind>(defaultKind);
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [st, action, pending] = useActionState<SaleState, FormData>(async (prev, f) => {
    const r = await recordSale(prev, f);
    if (r.sale) { setCart([]); setQ(""); }
    return r;
  }, {});
  const [showTicket, setShowTicket] = useState(true);
  const byId = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const priceFor = (p: P, k: Kind = kind) => (k === "B2B" ? p.b2b : p.b2c) ?? 0;
  const results = q.trim() ? parts.filter((p) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => p.hay.includes(w))).slice(0, 12) : [];
  const total = cart.reduce((a, l) => a + l.q * l.pu, 0);

  const add = (p: P) => setCart((c) => { const l = c.find((x) => x.id === p.id); return l ? c.map((x) => (x.id === p.id ? { ...x, q: x.q + 1 } : x)) : [...c, { id: p.id, q: 1, pu: priceFor(p) }]; });
  const setLine = (i: number, patch: Partial<Line>) => setCart((c) => c.map((x, j) => (j === i ? { ...x, ...patch } : x)).filter((x) => x.q > 0));
  const switchKind = (k: Kind) => { setKind(k); setCart((c) => c.map((l) => { const p = byId.get(l.id); return p ? { ...l, pu: priceFor(p, k) } : l; })); };
  const badge = (p: P) => { const lv = levelOf(p.qty, p.min); return <span className={`bd ${lv}`}>{lv === "out" ? t.stock.out : lv === "low" ? tf(t.stock.low, { n: p.qty }) : p.qty}</span>; };
  const errText = st.error ? (st.error === "errStock" ? tf(tp.errStock, { ref: st.ref ?? "" }) : st.error === "errPrice" ? tp.errPrice : st.error === "errEmpty" ? tp.errEmpty : t.common.invalid) : "";

  if (st.sale && showTicket) {
    const s = st.sale;
    const text = [
      `SELLEKHA · ${storeName}`, `${tf(tp.ticketNo, { n: s.number })} · ${shortDate(s.date, locale)}`, `${tp.customer} : ${s.customer} (${s.kind})`, "",
      ...s.lines.map((l) => `${l.qty} x ${l.name} (${l.ref}) @ ${money(l.unit_price, locale)} = ${money(l.qty * l.unit_price, locale)}`), "",
      `${tp.total.toUpperCase()} : ${money(s.total, locale)}`, `${tp.payment} : ${tp.payments[s.payment as keyof typeof tp.payments]}`,
    ].join("\n");
    return (
      <>
        <div className="top"><div><h1>{tp.done}</h1><p className="sub">{s.number} · {s.customer}</p></div></div>
        <div className="card" style={{ maxWidth: 640 }}>
          <pre className="ticket">{text}</pre>
          <div className="row noprint" style={{ marginTop: 14 }}>
            <button className="btn" onClick={() => window.print()}>{tp.print}</button>
            <button className="btn y" onClick={() => setShowTicket(false)}>{tp.newSale}</button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="top">
        <div><h1>{title}</h1><p className="sub">{tp.hint}</p></div>
        <div className="seg" role="group">
          {(["B2C", "B2B"] as const).map((k) => <button key={k} type="button" className={kind === k ? "on" : ""} aria-pressed={kind === k} onClick={() => switchKind(k)}>{k === "B2C" ? tp.b2c : tp.b2b}</button>)}
        </div>
      </div>
      <div className="grid g2">
        <div className="card">
          <label>{tp.searchLabel}<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tp.searchPh} autoComplete="off" autoFocus /></label>
          <div className="list" style={{ marginTop: 6 }}>
            {results.map((p) => (
              <div key={p.id}>
                <span><b>{p.name}</b><br /><span className="ref">{p.ref}</span> <span className="veh">{p.vehicles}</span></span>
                <span style={{ textAlign: "end", whiteSpace: "nowrap" }}>
                  {badge(p)}<br /><b>{priceFor(p) ? money(priceFor(p), locale) : tp.priceToFix}</b>{" "}
                  <button type="button" className="btn s k" disabled={p.qty <= 0} onClick={() => add(p)}>{tp.add}</button>
                </span>
              </div>
            ))}
            {!results.length && <p className="empty">{q.trim() ? tp.noneFound : tp.typeToSearch}</p>}
          </div>
        </div>
        <form className="card" action={(f) => { setShowTicket(true); action(f); }}>
          <h2>{tp.ticket}</h2>
          {errText && <p className="alert" role="alert">{errText}</p>}
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="lines" value={JSON.stringify(cart.map((l) => ({ part_id: l.id, qty: l.q, unit_price: l.pu })))} />
          <div className="cart">
            {cart.map((l, i) => {
              const p = byId.get(l.id)!;
              return (
                <div key={l.id}>
                  <span><b>{p.name}</b><br /><span className="ref">{p.ref}</span>{l.q > p.qty && <> <span className="bd out">{tf(tp.stockLeft, { n: p.qty })}</span></>}</span>
                  <b className="n" style={{ textAlign: "end" }}>{money(l.q * l.pu, locale)}</b>
                  <span className="qty">
                    <button type="button" aria-label={tp.less} onClick={() => setLine(i, { q: l.q - 1 })}>−</button>
                    <input value={l.q} inputMode="numeric" aria-label={tp.qty} onChange={(e) => setLine(i, { q: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
                    <button type="button" aria-label={tp.more} onClick={() => setLine(i, { q: l.q + 1 })}>+</button>
                  </span>
                  <span className="qty">{tp.unit} <input className="pu" value={l.pu} inputMode="numeric" aria-label={tp.unit} onChange={(e) => setLine(i, { pu: Math.max(0, parseInt(e.target.value.replace(/\D/g, ""), 10) || 0) })} /></span>
                </div>
              );
            })}
            {!cart.length && <p className="empty">{tp.empty}</p>}
          </div>
          <div className="tot"><span>{tp.total}</span><span>{money(total, locale)}</span></div>
          <div className="fg" style={{ marginTop: 8 }}>
            <label>{tp.customer}<input name="customer" maxLength={120} placeholder={kind === "B2B" ? tp.customerPhB2B : tp.customerPhB2C} /></label>
            <label>{tp.phone}<input name="phone" inputMode="tel" maxLength={30} dir="ltr" /></label>
            <label>{tp.payment}
              <select name="payment">{(["cash", "slickpay", "transfer", "credit"] as const).map((k) => <option key={k} value={k}>{tp.payments[k]}</option>)}</select>
            </label>
          </div>
          <button className="btn y w" disabled={!cart.length || pending}>{tp.validate}</button>
        </form>
      </div>
    </>
  );
}
