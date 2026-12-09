import { notFound } from "next/navigation";
import { z } from "zod";
import { getUser, homePath } from "@/lib/auth";
import { one } from "@/lib/db";
import { getDict, isLocale, shortDate, tf, type Locale } from "@/lib/i18n";
import { getPhotos, getProfile, getTrainings, userRating, userReviews } from "@/lib/profile";
import { SimpleHeader } from "@/components/SimpleHeader";
import { Avatar, StarInput, Stars } from "@/components/Stars";
import { reviewMechanic } from "@/app/actions/profile";

const VEH_ICON = { moto: "🏍️", voiture: "🚗", fourgon: "🚐", camion: "🚚" } as const;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return {};
  const u = await one<{ full_name: string }>(`SELECT full_name FROM users WHERE id = $1 AND role IN ('pro','livreur')`, [id]);
  return u ? { title: u.full_name } : {};
}

/** Profil public d'un mécanicien ou d'un livreur. */
export default async function PublicProfile({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { locale: l, id } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const P = t.profile;
  if (!z.uuid().safeParse(id).success) notFound();
  const p = await getProfile(id);
  if (!p || (p.role !== "pro" && p.role !== "livreur")) notFound();
  const courier = p.role === "livreur";
  const viewer = await getUser();
  const [trainings, photos, rating, reviews, delivered, mine] = await Promise.all([
    getTrainings(id), getPhotos(id, courier ? "vehicle" : "photo"), userRating(id), userReviews(id),
    courier ? one<{ n: number }>(`SELECT count(*)::int AS n FROM orders WHERE courier_id = $1 AND courier_status = 'delivered'`, [id]) : null,
    viewer ? one<{ rating: number; comment: string | null }>(`SELECT rating, comment FROM reviews WHERE author_id = $1 AND user_id = $2 AND order_id IS NULL`, [viewer.id, id]) : null,
  ]);
  const canReview = !courier && !!viewer && viewer.id !== id && ["client", "pro", "magasin"].includes(viewer.role);
  const age = p.birth_year ? new Date().getFullYear() - p.birth_year : null;
  const home = viewer ? homePath(locale, viewer.role) : `/${locale}`;
  const links = viewer
    ? [{ href: home, label: t.common.back }, ...(viewer.id === id ? [{ href: `/${locale}/profil`, label: P.nav }] : [])]
    : [{ href: `/${locale}/connexion`, label: t.home.login }];

  return (
    <>
      <SimpleHeader locale={locale} t={t} home={home} user={viewer} links={links} />
      <section className="phero">
        <div className="in">
          <Avatar id={p.avatar_id} name={p.full_name} size={132} />
          <div style={{ flex: "1 1 300px" }}>
            <span className="role-tag">{t.roles[courier ? "livreur" : "pro"]}</span>
            <h1>{p.full_name}</h1>
            {p.headline && <p className="hl">{p.headline}</p>}
            <div className="rate">
              <Stars value={rating.avg} label={tf(P.outOf, { n: rating.avg })} size={22} />
              {rating.n ? <><b style={{ color: "#F7F5F0" }}>{rating.avg.toFixed(1)}</b><small>{tf(P.reviewsN, { n: rating.n })}</small></> : <small>{P.noRating}</small>}
            </div>
            <div className="meta">
              {(p.commune || p.wilaya) && <span>📍 {[p.commune, p.wilaya].filter(Boolean).join(", ")}</span>}
              {p.experience_years != null && <span>🛠️ {tf(P.years, { n: p.experience_years })}</span>}
              {delivered && <span>✅ {tf(P.deliveries, { n: delivered.n })}</span>}
              <span>🗓️ {tf(P.memberSince, { date: new Date(p.created_at).toLocaleDateString(locale === "ar" ? "ar-DZ" : locale === "en" ? "en-GB" : "fr-FR", { month: "long", year: "numeric" }) })}</span>
            </div>
          </div>
        </div>
      </section>

      <main>
        {sp.ok && <p className="okmsg" role="status">{P.thanks}</p>}
        {sp.err && <p className="alert" role="alert">{P.errRating}</p>}
        <div className="pgrid">
          <div style={{ display: "grid", gap: 14 }}>
            {p.bio && <section className="card"><h2>{P.about}</h2><p style={{ margin: 0, whiteSpace: "pre-line" }}>{p.bio}</p></section>}

            {!courier && (p.specialties.length > 0 || p.car_brands.length > 0) && (
              <section className="card">
                <h2>{P.specialties}</h2>
                <div className="tags">{p.specialties.map((s) => <span key={s} className="tag k">{P.spec[s as keyof typeof P.spec] ?? s}</span>)}</div>
                {p.car_brands.length > 0 && <>
                  <h3 style={{ margin: "14px 0 8px" }}>{P.brands}</h3>
                  <div className="tags">{p.car_brands.map((b) => <span key={b} className="tag">{b}</span>)}</div>
                </>}
              </section>
            )}

            {trainings.length > 0 && (
              <section className="card">
                <h2>{P.training}</h2>
                <ol className="tl">
                  {trainings.map((x) => (
                    <li key={x.id} className={x.kind}>
                      <span className="yr">{[x.start_year, x.end_year].filter(Boolean).join(" – ")}{(x.start_year || x.end_year) ? " · " : ""}{P.tk[x.kind]}</span>
                      <b>{x.title}</b>
                      <span className="veh">{[x.org && tf(P.at, { x: x.org }), x.city].filter(Boolean).join(" · ")}</span>
                      {x.file_id && (viewer
                        ? <div><a className="tag y" style={{ marginTop: 6, textDecoration: "none" }} href={`/api/f/${x.file_id}`} target="_blank" rel="noopener">📎 {P.proof}</a></div>
                        : <div><span className="tag" style={{ marginTop: 6 }}>📎 {P.proof}</span></div>)}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {photos.length > 0 && (
              <section className="card">
                <h2>{P.gallery}</h2>
                <div className="gal">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {photos.map((ph) => <a key={ph.id} href={`/api/f/${ph.id}`} target="_blank" rel="noopener"><img src={`/api/f/${ph.id}`} alt="" loading="lazy" /></a>)}
                </div>
              </section>
            )}

            <section className="card" id="avis">
              <h2>{P.reviews} {rating.n > 0 && <small className="veh">· {tf(P.reviewsN, { n: rating.n })}</small>}</h2>
              {reviews.map((r) => (
                <div key={r.id} className="rv">
                  <div className="who"><b>{r.author}</b><span className="rate"><Stars value={r.rating} label={tf(P.outOf, { n: r.rating })} /><small>{shortDate(r.created_at, locale)}</small></span></div>
                  {r.comment && <p>{r.comment}</p>}
                </div>
              ))}
              {!reviews.length && <p className="empty">{P.noReviews}</p>}
              {canReview && (
                <form action={reviewMechanic} className="rateform">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="user_id" value={id} />
                  <h3 style={{ marginBottom: 8 }}>{mine ? tf(P.yourReview, { n: mine.rating }) : P.leaveReview}</h3>
                  <StarInput name="rating" label={P.yourRating} value={mine?.rating} required />
                  <label style={{ marginTop: 10 }}>{P.comment}<textarea name="comment" rows={3} maxLength={600} defaultValue={mine?.comment ?? ""} placeholder={P.commentPh} /></label>
                  <button className="btn y" style={{ marginTop: 10 }}>{P.sendReview}</button>
                </form>
              )}
            </section>
          </div>

          <aside className="side">
            <div className="card">
              {viewer && p.phone
                ? <a className="btn y w bigcall" href={`tel:${p.phone}`}>📞 {P.call} · <span dir="ltr">{p.phone}</span></a>
                : <a className="btn k w" href={`/${locale}/connexion`}>{P.loginToContact}</a>}
              <dl className="facts" style={{ margin: "12px 0 0" }}>
                {!courier && p.workshop_name && <div><dt>{P.workshop}</dt><dd>{p.workshop_name}</dd></div>}
                {!courier && viewer && p.workshop_address && <div><dt>📍</dt><dd>{p.workshop_address}</dd></div>}
                {!courier && p.hours && <div><dt>{P.hoursLabel}</dt><dd>{p.hours}</dd></div>}
                {courier && p.availability && <div><dt>{P.availability}</dt><dd>{p.availability}</dd></div>}
                {p.languages.length > 0 && <div><dt>{P.speaks}</dt><dd>{p.languages.map((x) => P.langs[x as keyof typeof P.langs] ?? x).join(", ")}</dd></div>}
                {age != null && <div><dt>🎂</dt><dd>{tf(P.age, { n: age })}</dd></div>}
              </dl>
              {!courier && (p.mobile || p.towing) && (
                <div className="tags" style={{ marginTop: 10 }}>
                  {p.mobile && <span className="tag y">🚗 {P.mobileBadge}</span>}
                  {p.towing && <span className="tag y">🪝 {P.towingBadge}</span>}
                </div>
              )}
            </div>

            {courier && p.vehicle_type && (
              <div className="card">
                <h2>{P.vehicle}</h2>
                <div className="vcard">
                  <span className="ic" aria-hidden>{VEH_ICON[p.vehicle_type]}</span>
                  <div>
                    <b style={{ fontSize: 18 }}>{[p.vehicle_brand, p.vehicle_model].filter(Boolean).join(" ") || P.vt[p.vehicle_type]}</b>
                    <div className="veh">{[P.vt[p.vehicle_type], p.vehicle_year, p.capacity_kg != null && tf(P.kg, { n: p.capacity_kg })].filter(Boolean).join(" · ")}</div>
                    {p.license && <div className="veh">{P.license} : {p.license}</div>}
                  </div>
                </div>
              </div>
            )}

            {courier && p.zones.length > 0 && (
              <div className="card">
                <h2>{P.zonesLabel}</h2>
                <div className="tags">{p.zones.map((z) => <span key={z} className="tag">{z}</span>)}</div>
              </div>
            )}
          </aside>
        </div>
      </main>
    </>
  );
}
