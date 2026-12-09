import { query } from "@/lib/db";
import { getBuyer } from "@/lib/buyer";
import { getDict, isLocale, money, shortDate, tf, type Locale } from "@/lib/i18n";
import { cancelOrder } from "@/app/actions/orders";
import { reviewOrder } from "@/app/actions/profile";
import { StarInput, Stars } from "@/components/Stars";

type Status = "pending" | "accepted" | "ready" | "delivered" | "refused" | "cancelled";
interface O { id: string; number: string; status: Status; delivery: string; total: number; created_at: string; store: string; wilaya: string | null; phone: string | null; courier: string | null; courier_id: string | null; store_rating: number | null; courier_rating: number | null; review_comment: string | null; courier_phone: string | null; courier_status: "assigned" | "picked_up" | "delivered" | null; lines: { ref: string; name: string; qty: number }[] }
const TONE: Record<Status, string> = { pending: "low", accepted: "in", ready: "in", delivered: "ok", refused: "out", cancelled: "out" };
const STEPS: Status[] = ["pending", "accepted", "ready", "delivered"];

export default async function MyOrders({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ sent?: string; rated?: string; err?: string }> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const { user } = await getBuyer(locale);
  const orders = await query<O>(
    `SELECT o.id, o.number, o.status, o.delivery, o.total, o.created_at, st.name AS store, st.wilaya, st.phone,
            c.full_name AS courier, o.courier_id, c.phone AS courier_phone, o.courier_status,
            (SELECT rating FROM reviews r WHERE r.order_id = o.id AND r.author_id = o.buyer_id AND r.store_id IS NOT NULL) AS store_rating,
            (SELECT rating FROM reviews r WHERE r.order_id = o.id AND r.author_id = o.buyer_id AND r.user_id IS NOT NULL) AS courier_rating,
            (SELECT comment FROM reviews r WHERE r.order_id = o.id AND r.author_id = o.buyer_id ORDER BY r.created_at DESC LIMIT 1) AS review_comment,
            (SELECT json_agg(json_build_object('ref', l.ref, 'name', l.name, 'qty', l.qty)) FROM order_lines l WHERE l.order_id = o.id) AS lines
       FROM orders o JOIN stores st ON st.id = o.store_id LEFT JOIN users c ON c.id = o.courier_id WHERE o.buyer_id = $1 ORDER BY o.created_at DESC LIMIT 100`, [user.id]);
  const b = t.buy;
  return (
    <>
      <div className="top"><div><h1>{b.ordersTitle}</h1></div></div>
      {sp.sent && /^C-[0-9A-F-]+$/i.test(sp.sent) && <p className="okmsg" role="status">{tf(b.sent, { n: sp.sent })}</p>}
      {sp.rated && <p className="okmsg" role="status">{t.profile.thanks}</p>}
      {sp.err && <p className="alert" role="alert">{t.profile.errRating}</p>}
      <div className="grid g2">
        {orders.map((o) => {
          const step = STEPS.indexOf(o.status);
          return (
            <div key={o.id} id={`o-${o.id}`} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <h2 style={{ margin: 0 }}>{o.store}</h2>
                  <p className="sub" style={{ margin: "2px 0 0" }}>{o.number} · {shortDate(o.created_at, locale)}{o.wilaya ? ` · ${o.wilaya}` : ""}{o.phone ? <> · <span dir="ltr">{o.phone}</span></> : null}</p>
                </div>
                <span className={`bd ${TONE[o.status]}`}>{b.status[o.status]}</span>
              </div>
              {step >= 0 && (
                <div className="steps" style={{ margin: "12px 0" }}>
                  {STEPS.map((s, i) => <span key={s} className={`bd ${i <= step ? "ok" : ""}`} style={i > step ? { border: "1px solid var(--line)", color: "var(--mut)" } : undefined}>{b.status[s]}</span>)}
                </div>
              )}
              {o.courier && (
                <p className="veh">🛵 <a href={`/${locale}/p/${o.courier_id}`}>{tf(t.orders.courier, { name: o.courier, phone: o.courier_phone ?? "" })}</a>{o.courier_status && <> · <span className="bd in">{t.courier.status[o.courier_status]}</span></>}</p>
              )}
              <div className="list">
                {o.lines.map((x) => <div key={x.ref}><span>{x.qty} × {x.name}</span><span className="ref">{x.ref}</span></div>)}
              </div>
              <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                <b>{money(o.total, locale)} · {o.delivery === "pickup" ? b.pickup : b.deliver}</b>
                {o.status === "pending" && (
                  <form action={cancelOrder} style={{ flex: "0 0 auto" }}>
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="id" value={o.id} />
                    <button className="btn s d">{b.cancel}</button>
                  </form>
                )}
              </div>
              {o.status === "delivered" && (o.store_rating && (!o.courier_id || o.courier_rating) ? (
                <div className="rateform rate">
                  <span className="bd ok">{t.profile.rated}</span>
                  <span className="veh">{t.profile.rateStore}</span><Stars value={o.store_rating} label={tf(t.profile.outOf, { n: o.store_rating })} />
                  {o.courier_rating && <><span className="veh">{t.profile.rateCourier}</span><Stars value={o.courier_rating} label={tf(t.profile.outOf, { n: o.courier_rating })} /></>}
                </div>
              ) : (
                <form action={reviewOrder} className="rateform">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="order_id" value={o.id} />
                  <h3 style={{ marginBottom: 8 }}>⭐ {t.profile.rateOrder}</h3>
                  <div className="row" style={{ alignItems: "start" }}>
                    <StarInput uid={`s-${o.id}`} name="store_rating" label={`${t.profile.rateStore} · ${o.store}`} value={o.store_rating} required />
                    {o.courier_id && <StarInput uid={`c-${o.id}`} name="courier_rating" label={`${t.profile.rateCourier} · ${o.courier}`} value={o.courier_rating} required />}
                  </div>
                  <label style={{ marginTop: 8 }}>{t.profile.comment}<textarea name="comment" rows={2} maxLength={600} defaultValue={o.review_comment ?? ""} placeholder={t.profile.commentPh} /></label>
                  <button className="btn y" style={{ marginTop: 8 }}>{t.profile.sendReview}</button>
                </form>
              ))}
            </div>
          );
        })}
        {!orders.length && <p className="empty">{b.ordersEmpty}</p>}
      </div>
    </>
  );
}
