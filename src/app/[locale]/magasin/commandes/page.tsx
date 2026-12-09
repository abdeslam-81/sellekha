import { query } from "@/lib/db";
import { getDict, isLocale, money, shortDate, tf, type Locale } from "@/lib/i18n";
import { getShop } from "@/lib/shop";
import { updateOrder } from "@/app/actions/orders";

interface O { service: string; mechanic: string | null; appointment_at: string | null;
  id: string; number: string; status: keyof ReturnType<typeof getDict>["buy"]["status"]; kind: string; delivery: string; address: string | null; phone: string;
  note: string | null; total: number; created_at: string; buyer: string; courier: string | null; courier_phone: string | null; courier_status: "assigned" | "picked_up" | "delivered" | null; lines: { ref: string; name: string; qty: number; unit_price: number }[];
}

export default async function StoreOrders({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { store } = await getShop(locale);
  const orders = await query<O>(
    `SELECT o.service, (SELECT full_name FROM users mu WHERE mu.id = o.mechanic_id) AS mechanic, o.appointment_at, o.id, o.number, o.status, o.kind, o.delivery, o.address, o.phone, o.note, o.total, o.created_at,
            COALESCE(u.company, u.full_name) AS buyer, c.full_name AS courier, c.phone AS courier_phone, o.courier_status,
            (SELECT json_agg(json_build_object('ref', l.ref, 'name', l.name, 'qty', l.qty, 'unit_price', l.unit_price)) FROM order_lines l WHERE l.order_id = o.id) AS lines
       FROM orders o JOIN users u ON u.id = o.buyer_id LEFT JOIN users c ON c.id = o.courier_id
      WHERE o.store_id = $1 ORDER BY (o.status = 'pending') DESC, o.created_at DESC LIMIT 100`, [store.id]);
  const to = t.orders;
  const actions: Record<string, [string, string, string][]> = {
    pending: [["accept", to.accept, "y"], ["refuse", to.refuse, "d"]],
    accepted: [["ready", to.ready, "k"], ["delivered", to.delivered, ""]],
    ready: [["delivered", to.delivered, "y"]],
  };
  const pendingN = orders.filter((o) => o.status === "pending").length;
  const tone: Record<string, string> = { pending: "low", accepted: "in", ready: "in", delivered: "ok", refused: "out", cancelled: "out" };

  return (
    <>
      <div className="top"><div><h1>{to.title}</h1><p className="sub">{tf(to.sub, { store: store.name })}{pendingN ? ` · ${tf(to.pending, { n: pendingN })}` : ""}</p></div></div>
      {sp.ok && <p className="okmsg" role="status">{t.common.saved}</p>}
      {sp.err && <p className="alert" role="alert">{sp.err === "errStock" ? tf(to.errStock, { ref: sp.ref ?? "" }) : t.common.invalid}</p>}
      <div className="grid g2">
        {orders.map((o) => (
          <div key={o.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "start" }}>
              <div>
                <h2 style={{ margin: 0 }}>{o.buyer} <span className="bd in">{o.kind}</span></h2>
                <p className="sub" style={{ margin: "2px 0 0" }}><bdi dir="ltr">{o.number}</bdi> · {shortDate(o.created_at, locale)} · <span dir="ltr">{o.phone}</span></p>
              </div>
              <span className={`bd ${tone[o.status]}`}>{t.buy.status[o.status]}</span>
            </div>
            <div className="list" style={{ marginTop: 8 }}>
              {o.lines.map((l) => <div key={l.ref}><span>{l.qty} × <bdi>{l.name}</bdi><br /><span className="ref">{l.ref}</span></span><b>{money(l.qty * l.unit_price, locale)}</b></div>)}
            </div>
            <p style={{ margin: "8px 0" }}><b>{money(o.total, locale)}</b> · {o.delivery === "pickup" ? to.pickup : tf(to.deliver, { x: o.address ?? "" })}</p>
            {o.note && <p className="veh">« {o.note} »</p>}
              {o.service !== "none" && o.mechanic && o.appointment_at && <p className="veh">{tf(t.service.line, { where: o.service === "install_home" ? t.service.atHome : t.service.atShop, name: o.mechanic, date: shortDate(o.appointment_at, locale) })}</p>}
            {o.delivery === "delivery" && ["accepted", "ready", "delivered"].includes(o.status) && (
              <p className="veh">🛵 {o.courier ? <>{tf(to.courier, { name: o.courier, phone: o.courier_phone ?? "" })}{o.courier_status && <> · <span className="bd in">{t.courier.status[o.courier_status]}</span></>}</> : to.waitingCourier}</p>
            )}
            {actions[o.status] && (
              <div className="row">
                {actions[o.status].filter(([act]) => !(act === "delivered" && o.delivery === "delivery" && o.courier)).map(([act, label, cls]) => (
                  <form key={act} action={updateOrder} style={{ flex: "0 0 auto" }}>
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="act" value={act} />
                    <button className={`btn s ${cls}`}>{label}</button>
                  </form>
                ))}
              </div>
            )}
          </div>
        ))}
        {!orders.length && <p className="empty">{to.empty}</p>}
      </div>
    </>
  );
}
