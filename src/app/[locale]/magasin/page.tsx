import { query } from "@/lib/db";
import { getDict, isLocale, longDate, money, shortDate, tf, type Locale } from "@/lib/i18n";
import { getShop, levelOf, listParts } from "@/lib/shop";
import { LevelBadge } from "@/components/LevelBadge";

const dkey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function Dashboard({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { business, store } = await getShop(locale);
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 6);

  const [parts, sales, top] = await Promise.all([
    listParts(business.id, store.id),
    query<{ number: string; kind: string; payment: string; customer: string; total: number; margin: number; created_at: string }>(
      `SELECT number, kind, payment, customer, total, margin, created_at FROM sales WHERE store_id = $1 AND created_at >= $2 ORDER BY created_at DESC`, [store.id, start]),
    query<{ name: string; q: number; ca: number }>(
      `SELECT l.name, sum(l.qty)::int AS q, sum(l.qty * l.unit_price)::int AS ca FROM sale_lines l JOIN sales s ON s.id = l.sale_id
        WHERE s.store_id = $1 AND s.created_at >= $2 GROUP BY l.ref, l.name ORDER BY ca DESC LIMIT 5`, [store.id, start]),
  ]);
  const lastSales = sales.length ? sales : await query<(typeof sales)[number]>(
    `SELECT number, kind, payment, customer, total, margin, created_at FROM sales WHERE store_id = $1 ORDER BY created_at DESC LIMIT 6`, [store.id]);

  const today = dkey(new Date());
  const sum = (a: { total: number }[]) => a.reduce((x, v) => x + v.total, 0);
  const todays = sales.filter((s) => dkey(new Date(s.created_at)) === today);
  const total7 = sum(sales), margin7 = sales.reduce((a, s) => a + s.margin, 0);
  const alerts = parts.filter((p) => levelOf(p.qty, p.min_qty) !== "ok").sort((a, b) => a.qty - b.qty);
  const outs = alerts.filter((p) => p.qty <= 0).length;
  const value = parts.reduce((a, p) => a + p.qty * (p.buy_price ?? 0), 0);
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const k = dkey(d);
    return { k, l: k === today ? t.dash.today : d.toLocaleDateString(locale === "ar" ? "ar-DZ" : locale === "en" ? "en-GB" : "fr-FR", { weekday: "short" }), v: sum(sales.filter((s) => dkey(new Date(s.created_at)) === k)) };
  });
  const max = Math.max(1, ...days.map((d) => d.v));
  const kpis: [string, string, string, string][] = [
    ["hot", t.dash.salesToday, money(sum(todays), locale), tf(t.dash.tickets, { n: todays.length })],
    ["", t.dash.sales7, money(total7, locale), tf(t.dash.tickets, { n: sales.length })],
    ["", t.dash.margin7, money(margin7, locale), total7 ? tf(t.dash.pctRevenue, { n: Math.round((100 * margin7) / total7) }) : ""],
    ["", t.dash.stockValue, money(value, locale), t.dash.atBuy],
    ["", t.dash.alerts, String(alerts.length), tf(t.dash.outCount, { n: outs })],
  ];
  const base = `/${locale}/magasin`;

  return (
    <>
      <div className="top">
        <div>
          <h1>{outs ? tf(t.dash.outTitle, { n: outs, store: store.name }) : tf(t.dash.okTitle, { store: store.name })}</h1>
          <p className="sub">{longDate(new Date(), locale)} · {tf(t.dash.refs, { n: parts.length })}</p>
        </div>
        <a className="btn y" href={`${base}/caisse`}>{t.dash.newSale}</a>
      </div>
      <div className="kpis">
        {kpis.map(([c, a, b, s]) => (
          <div key={a} className={`kpi ${c}`}><small>{a}</small><span className="big">{b}</span><small>{s}</small></div>
        ))}
      </div>
      <div className="grid g2">
        <div className="card">
          <h2>{t.dash.chart}</h2>
          <div className="bars">
            {days.map((d) => (
              <div key={d.k} className={`bar${d.k === today ? " t" : ""}`}>
                <b>{d.v ? `${Math.round(d.v / 1000)}k` : ""}</b>
                <i style={{ height: Math.round((d.v / max) * 120) }} />
                <span>{d.l}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h2>{t.dash.restock}</h2>
          <div className="list">
            {alerts.slice(0, 7).map((p) => (
              <div key={p.id}>
                <span><a href={`${base}/stock/${p.id}`}><b>{p.name}</b></a><br /><span className="ref">{p.ref}</span> · {tf(t.dash.min, { n: p.min_qty })}</span>
                <span><LevelBadge qty={p.qty} min={p.min_qty} t={t} /> <a className="btn s" href={`${base}/mouvements?part=${p.id}&kind=in`}>{t.dash.addIn}</a></span>
              </div>
            ))}
            {!alerts.length && <p className="empty">{t.dash.noAlerts}</p>}
          </div>
        </div>
        <div className="card">
          <h2>{t.dash.lastSales}</h2>
          <div className="list">
            {lastSales.slice(0, 6).map((s) => (
              <div key={s.number}>
                <span><b>{s.customer}</b> <span className="bd in">{s.kind}</span><br /><span className="veh">{s.number} · {shortDate(s.created_at, locale)} · {t.pos.payments[s.payment as keyof typeof t.pos.payments]}</span></span>
                <b className="n">{money(s.total, locale)}</b>
              </div>
            ))}
            {!lastSales.length && <p className="empty">{t.dash.noSales}</p>}
          </div>
        </div>
        <div className="card">
          <h2>{t.dash.top}</h2>
          <div className="list">
            {top.map((x) => (
              <div key={x.name}><span>{x.name}<br /><span className="veh">{tf(t.dash.sold, { n: x.q })}</span></span><b>{money(x.ca, locale)}</b></div>
            ))}
            {!top.length && <p className="empty">{t.dash.noTop}</p>}
          </div>
        </div>
      </div>
    </>
  );
}
