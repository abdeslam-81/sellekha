import { requireUser } from "@/lib/auth";
import { spaceAccess } from "@/lib/buyer";
import { one, query } from "@/lib/db";
import { getDict, isLocale, money, shortDate, tf, type Locale } from "@/lib/i18n";
import { SimpleHeader } from "@/components/SimpleHeader";
import { SpaceBand } from "@/components/Space";
import { Avatar, Stars } from "@/components/Stars";
import { getProfile, userRating } from "@/lib/profile";
import { courierAction } from "@/app/actions/courier";

interface Run {
  id: string; number: string; created_at: string; total: number; n: number; courier_status: "assigned" | "picked_up" | "delivered" | null;
  store: string; store_wilaya: string | null; store_commune: string | null; store_phone: string | null;
  buyer: string; buyer_wilaya: string | null; address: string | null; phone: string | null;
}

const SELECT = `SELECT o.id, o.number, o.created_at, o.total, o.courier_status,
    (SELECT sum(qty)::int FROM order_lines l WHERE l.order_id = o.id) AS n,
    st.name AS store, st.wilaya AS store_wilaya, st.commune AS store_commune, st.phone AS store_phone,
    COALESCE(u.company, u.full_name) AS buyer, u.wilaya AS buyer_wilaya`;

export default async function Runs({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ w?: string; ok?: string; err?: string }> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const user = await requireUser(locale, ["livreur"]);
  const access = await spaceAccess(user);
  const me = await one<{ wilaya: string | null }>(`SELECT wilaya FROM users WHERE id = $1`, [user.id]);
  const w = sp.w !== undefined ? sp.w.slice(0, 60) : me?.wilaya ?? "";
  const c = t.courier;

  const [mine, open, wilayas, prof, rating, done] = await Promise.all([
    // Mes courses : l'adresse et le téléphone du client ne sont visibles qu'une fois la course prise.
    query<Run>(`${SELECT}, o.address, o.phone FROM orders o JOIN stores st ON st.id = o.store_id JOIN users u ON u.id = o.buyer_id
                WHERE o.courier_id = $1 AND o.courier_status IN ('assigned','picked_up') ORDER BY o.created_at`, [user.id]),
    query<Run>(`${SELECT}, NULL AS address, NULL AS phone FROM orders o JOIN stores st ON st.id = o.store_id JOIN users u ON u.id = o.buyer_id
                WHERE o.delivery = 'delivery' AND o.status IN ('accepted','ready') AND o.courier_id IS NULL AND ($1 = '' OR st.wilaya = $1)
                ORDER BY o.created_at LIMIT 50`, [w]),
    query<{ wilaya: string }>(`SELECT DISTINCT wilaya FROM stores WHERE wilaya IS NOT NULL ORDER BY wilaya`),
    getProfile(user.id), userRating(user.id),
    one<{ n: number }>(`SELECT count(*)::int AS n FROM orders WHERE courier_id = $1 AND courier_status = 'delivered'`, [user.id]),
  ]);
  const P = t.profile;

  const card = (r: Run, actions: [string, string, string][]) => (
    <div key={r.id} className="card">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
        <div><h2 style={{ margin: 0 }}>{money(r.total, locale)}</h2><p className="sub" style={{ margin: "2px 0 0" }}><bdi dir="ltr">{r.number}</bdi> · {shortDate(r.created_at, locale)}</p></div>
        {r.courier_status && <span className={`bd ${r.courier_status === "picked_up" ? "in" : "low"}`}>{c.status[r.courier_status]}</span>}
      </div>
      <div className="list" style={{ marginTop: 8 }}>
        <div><span>🏪 <b>{tf(c.pickupAt, { store: r.store })}</b><br /><span className="veh">{[r.store_commune, r.store_wilaya].filter(Boolean).join(" · ")}{r.store_phone ? <> · <a href={`tel:${r.store_phone}`} dir="ltr">{r.store_phone}</a></> : null}</span></span><span /></div>
        <div><span>📍 <b>{tf(c.deliverTo, { buyer: r.buyer })}</b><br /><span className="veh">{r.address ?? r.buyer_wilaya ?? ""}{r.phone ? <> · <a href={`tel:${r.phone}`} dir="ltr">{r.phone}</a></> : null}</span></span><span /></div>
      </div>
      <p className="veh">{tf(c.items, { n: r.n, total: money(r.total, locale) })}</p>
      <div className="row">
        {actions.map(([act, label, cls]) => (
          <form key={act} action={courierAction} style={{ flex: "1 1 auto" }}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="id" value={r.id} />
            <input type="hidden" name="act" value={act} />
            <button className={`btn w ${cls}`} disabled={!access.active}>{label}</button>
          </form>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space" data-space="livreur">
      <SimpleHeader locale={locale} t={t} home={`/${locale}/livraisons`} user={user} space="livreur"
        links={[{ href: `/${locale}/livraisons`, label: c.nav, on: true }, { href: `/${locale}/profil`, label: t.profile.nav }]} />
      {access.expired && <div className="banner">{t.buy.expired}</div>}
      {!access.expired && access.daysLeft != null && access.daysLeft <= 30 && <div className="banner">{tf(t.buy.trialLeft, { n: access.daysLeft })}</div>}
      <SpaceBand space="livreur" base={`/${locale}/livraisons`} hello={tf(t.ident.hello, { name: user.full_name.split(" ")[0] })} name={t.ident.livreur.name} tag={t.ident.livreur.tag} />
      <main>
        {sp.ok && <p className="okmsg" role="status">{c.ok}</p>}
        {sp.err && <p className="alert" role="alert">{sp.err === "taken" ? c.taken : sp.err === "expired" ? t.buy.errExpired : t.common.invalid}</p>}
        {prof && (
          <a href={`/${locale}/p/${user.id}`} className="card mcard" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginBottom: 18 }}>
            <Avatar id={prof.avatar_id} name={prof.full_name} size={56} />
            <div style={{ flex: "1 1 180px", minWidth: 0 }}>
              <b style={{ display: "block" }}>{P.myRating}</b>
              <div className="rate"><Stars value={rating.avg} label={tf(P.outOf, { n: rating.avg })} />{rating.n ? <small>{rating.avg.toFixed(1)} · {tf(P.reviewsN, { n: rating.n })}</small> : <small>{P.noRating}</small>}</div>
              <div className="veh">✅ {tf(P.deliveries, { n: done?.n ?? 0 })}{prof.vehicle_type ? ` · ${P.vt[prof.vehicle_type]}` : ""}</div>
            </div>
            <span style={{ fontWeight: 700, marginInlineStart: "auto" }}>{P.view} →</span>
          </a>
        )}
        <h1>{c.mine}</h1>
        <div className="grid g2 sec">
          {mine.map((r) => card(r, r.courier_status === "assigned" ? [["pickup", c.pickedUp, "y"]] : [["deliver", c.delivered, "y"]]))}
          {!mine.length && <p className="empty">{c.noneMine}</p>}
        </div>
        <div className="top sec" style={{ marginTop: 30 }}><div><h1>{c.title}</h1><p className="sub">{c.sub}</p></div></div>
        <div className="chips">
          {["", ...wilayas.map((x) => x.wilaya)].map((x) => <a key={x} href={`?w=${encodeURIComponent(x)}`} className={`chip${w === x ? " on" : ""}`}>{x || t.buy.anyWilaya}</a>)}
        </div>
        <div className="grid g2">
          {open.map((r) => card(r, [["take", c.take, "k"]]))}
          {!open.length && <p className="empty">{c.none}</p>}
        </div>
      </main>
    </div>
  );
}
