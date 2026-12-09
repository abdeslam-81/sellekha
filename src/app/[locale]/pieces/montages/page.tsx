import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { getBuyer } from "@/lib/buyer";
import { getDict, isLocale, money, tf, type Locale } from "@/lib/i18n";
import { mechanicAction } from "@/app/actions/orders";

interface Job {
  id: string; number: string; service: "install_home" | "install_workshop"; mechanic_status: "requested" | "accepted" | "declined" | "done";
  appointment_at: string; address: string | null; phone: string | null; note: string | null; status: string; total: number;
  client: string; store: string; lines: { name: string; qty: number }[];
}
const TONE = { requested: "low", accepted: "in", declined: "out", done: "ok" } as const;

/** Mécanicien : les demandes de montage envoyées par les clients. */
export default async function Jobs({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const S = t.service;
  const { user } = await getBuyer(locale);
  if (user.role !== "pro") redirect(`/${locale}/pieces`);
  const jobs = await query<Job>(
    `SELECT o.id, o.number, o.service, o.mechanic_status, o.appointment_at, o.status, o.total, o.note,
            CASE WHEN o.mechanic_status IN ('accepted','done') THEN o.address END AS address,
            CASE WHEN o.mechanic_status IN ('accepted','done') THEN o.phone END AS phone,
            u.full_name AS client, st.name AS store,
            (SELECT json_agg(json_build_object('name', l.name, 'qty', l.qty)) FROM order_lines l WHERE l.order_id = o.id) AS lines
       FROM orders o JOIN users u ON u.id = o.buyer_id JOIN stores st ON st.id = o.store_id
      WHERE o.mechanic_id = $1 AND o.status NOT IN ('refused','cancelled')
      ORDER BY (o.mechanic_status = 'requested') DESC, o.appointment_at LIMIT 100`, [user.id]);
  const fmt = (d: string) => new Date(d).toLocaleString(locale === "ar" ? "ar-DZ" : locale === "en" ? "en-GB" : "fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const btn = (j: Job, act: string, label: string, cls: string) => (
    <form action={mechanicAction} style={{ flex: "1 1 auto" }}>
      <input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={j.id} /><input type="hidden" name="act" value={act} />
      <button className={`btn w ${cls}`}>{label}</button>
    </form>
  );
  return (
    <>
      <div className="top"><div><h1>{S.jobsTitle}</h1><p className="sub">{S.jobsSub}</p></div></div>
      {sp.ok && <p className="okmsg" role="status">{t.courier.ok}</p>}
      {sp.err && <p className="alert" role="alert">{t.common.invalid}</p>}
      <div className="grid g2">
        {jobs.map((j) => (
          <div key={j.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: 0 }}>📅 {fmt(j.appointment_at)}</h2>
                <p className="sub" style={{ margin: "2px 0 0" }}>{j.client} · {j.service === "install_home" ? S.atHome : S.atShop} · {j.number}</p>
              </div>
              <span className={`bd ${TONE[j.mechanic_status]}`}>{S.status[j.mechanic_status]}</span>
            </div>
            <div className="list" style={{ marginTop: 8 }}>
              {j.lines.map((x, i) => <div key={i}><span>{x.qty} × {x.name}</span><span /></div>)}
            </div>
            <p className="veh">🏪 {j.store} · {tf(S.partsAt, { x: t.buy.status[j.status as keyof typeof t.buy.status] ?? j.status })} · {money(j.total, locale)}</p>
            {j.address && <p className="veh">📍 {j.address}{j.phone ? <> · <a href={`tel:${j.phone}`} dir="ltr">{j.phone}</a></> : null}</p>}
            {j.note && <p className="veh">📝 {j.note}</p>}
            <div className="row">
              {j.mechanic_status === "requested" && <>{btn(j, "accept", S.accept, "y")}{btn(j, "decline", S.decline, "d")}</>}
              {j.mechanic_status === "accepted" && btn(j, "done", S.done, "k")}
            </div>
          </div>
        ))}
        {!jobs.length && <p className="empty">{S.jobsNone}</p>}
      </div>
    </>
  );
}
