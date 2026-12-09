import { query } from "@/lib/db";
import { getBuyer } from "@/lib/buyer";
import { getDict, isLocale, tf, type Locale } from "@/lib/i18n";
import { SPECIALTIES } from "@/lib/profile";
import { WILAYAS } from "@/lib/wilayas";
import { Avatar, Stars } from "@/components/Stars";

interface M {
  id: string; full_name: string; wilaya: string | null; avatar_id: string | null; headline: string | null; workshop_name: string | null;
  experience_years: number | null; specialties: string[]; mobile: boolean; towing: boolean; avg: string | null; n: number;
}

/** Annuaire des mécaniciens, filtrable par wilaya et spécialité, les mieux notés en premier. */
export default async function Mechanics({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ w?: string; s?: string }> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const P = t.profile;
  const { user } = await getBuyer(locale);
  const me = await query<{ wilaya: string | null }>(`SELECT wilaya FROM users WHERE id = $1`, [user.id]);
  const w = sp.w !== undefined ? (WILAYAS.includes(sp.w) ? sp.w : "") : (me[0]?.wilaya ?? "");
  const s = (SPECIALTIES as readonly string[]).includes(sp.s ?? "") ? sp.s! : "";
  const list = await query<M>(
    `SELECT u.id, u.full_name, u.wilaya, p.avatar_id, p.headline, p.workshop_name, p.experience_years,
            COALESCE(p.specialties, '{}') AS specialties, COALESCE(p.mobile, false) AS mobile, COALESCE(p.towing, false) AS towing,
            r.avg::text AS avg, COALESCE(r.n, 0)::int AS n
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id
       LEFT JOIN (SELECT user_id, avg(rating)::numeric(3,2) AS avg, count(*) AS n FROM reviews GROUP BY user_id) r ON r.user_id = u.id
      WHERE u.role = 'pro' AND u.id <> $3 AND ($1 = '' OR u.wilaya = $1) AND ($2 = '' OR $2 = ANY(p.specialties))
      ORDER BY r.avg DESC NULLS LAST, r.n DESC NULLS LAST, p.experience_years DESC NULLS LAST, u.created_at
      LIMIT 60`, [w, s, user.id]);

  return (
    <>
      <div className="top"><div><h1>{P.dirTitle}</h1><p className="sub">{P.dirSub}</p></div></div>
      <form className="card row" style={{ marginBottom: 14 }}>
        <label>{t.auth.wilaya}
          <select name="w" defaultValue={w}>
            <option value="">{t.buy.anyWilaya}</option>
            {WILAYAS.map((x, i) => <option key={x} value={x}>{String(i + 1).padStart(2, "0")} · {x}</option>)}
          </select>
        </label>
        <label>{P.specialties}
          <select name="s" defaultValue={s}>
            <option value="">{P.anySpec}</option>
            {SPECIALTIES.map((x) => <option key={x} value={x}>{P.spec[x]}</option>)}
          </select>
        </label>
        <button className="btn k">{P.filter}</button>
      </form>
      <div className="grid g2" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,320px),1fr))" }}>
        {list.map((m) => {
          const avg = m.avg ? Number(m.avg) : 0;
          return (
            <a key={m.id} href={`/${locale}/p/${m.id}`} className="card mcard">
              <div className="h">
                <Avatar id={m.avatar_id} name={m.full_name} size={60} />
                <div>
                  <h3>{m.full_name}</h3>
                  <div className="veh">{[m.workshop_name, m.wilaya].filter(Boolean).join(" · ")}</div>
                  <span className="rate"><Stars value={avg} label={tf(P.outOf, { n: avg })} />{m.n ? <small>{avg.toFixed(1)} · {tf(P.reviewsN, { n: m.n })}</small> : <small>{P.noRating}</small>}</span>
                </div>
              </div>
              {m.headline && <p style={{ margin: 0 }}>{m.headline}</p>}
              <div className="tags">
                {m.experience_years != null && <span className="tag y">{tf(P.years, { n: m.experience_years })}</span>}
                {m.specialties.slice(0, 4).map((x) => <span key={x} className="tag">{P.spec[x as keyof typeof P.spec] ?? x}</span>)}
                {m.mobile && <span className="tag">🚗 {P.mobileBadge}</span>}
                {m.towing && <span className="tag">🪝 {P.towingBadge}</span>}
              </div>
              <span style={{ fontWeight: 700, marginTop: "auto" }}>{P.seeProfile} →</span>
            </a>
          );
        })}
        {!list.length && <p className="empty">{P.dirNone}</p>}
      </div>
    </>
  );
}
