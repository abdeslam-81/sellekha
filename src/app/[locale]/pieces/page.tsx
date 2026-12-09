import { query } from "@/lib/db";
import { getBuyer, searchOffers, vehicleCatalog, type Offer } from "@/lib/buyer";
import { getDict, isLocale, money, tf, type Locale } from "@/lib/i18n";
import { visionEnabled } from "@/lib/vision";
import { AddToCart } from "@/components/Cart";
import { Stars } from "@/components/Stars";
import { photoSearch } from "@/app/actions/search";

type Mode = "ref" | "veh" | "photo";
type SP = { mode?: string; q?: string; w?: string; make?: string; model?: string; year?: string; engine?: string; view?: string; ai?: string; pn?: string; err?: string };
const YEAR = new Date().getFullYear();

export default async function Search({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SP> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const b = t.buy, F = t.find;
  const { kind } = await getBuyer(locale);
  const mode: Mode = sp.mode === "veh" || sp.mode === "photo" ? sp.mode : "ref";
  const view = sp.view === "brand" ? "brand" : "store";
  const q = (sp.q ?? "").slice(0, 100), w = (sp.w ?? "").slice(0, 60);
  const make = (sp.make ?? "").slice(0, 40), model = (sp.model ?? "").slice(0, 40), engine = (sp.engine ?? "").slice(0, 40);
  const yr = Number.parseInt(sp.year ?? "", 10);
  const year = yr >= 1970 && yr <= YEAR + 1 ? yr : null;
  const pn = (sp.pn ?? "").slice(0, 40);

  const filters = { wilaya: w, kind, ...(mode === "veh" ? { q, make, model, engine, year } : { q }) };
  const [byPn, wilayas, catalog] = await Promise.all([
    mode === "photo" && pn ? searchOffers({ q: pn, wilaya: w, kind }) : Promise.resolve([] as Offer[]),
    query<{ wilaya: string }>(`SELECT DISTINCT wilaya FROM stores WHERE wilaya IS NOT NULL ORDER BY wilaya`),
    mode === "veh" ? vehicleCatalog() : Promise.resolve([]),
  ]);
  // Photo : si la référence lue sur la pièce donne des résultats, on les garde ; sinon on cherche par mots-clés.
  const offers = byPn.length ? byPn : await searchOffers(filters);
  const searched = !!(q || make || model || engine || year || pn);
  const models = catalog.find((c) => c.make === make)?.models ?? catalog.flatMap((c) => c.models ?? []);

  // Regroupement : par magasin (ordre du classement) ou par marque de pièce.
  const groups = new Map<string, Offer[]>();
  for (const o of offers) {
    const k = view === "brand" ? (o.brand || F.noBrand) : o.store_id;
    groups.set(k, [...(groups.get(k) ?? []), o]);
  }
  const qs = (extra: Record<string, string>) => {
    const u = new URLSearchParams(Object.entries({ mode, q, w, make, model, engine, year: year ? String(year) : "", ai: sp.ai ?? "", pn }).filter(([, v]) => v));
    for (const [k, v] of Object.entries(extra)) u.set(k, v);
    return `?${u.toString()}`;
  };
  const wilayaSelect = (
    <label style={{ flex: "1 1 160px" }}>{t.auth.wilaya}
      <select name="w" defaultValue={w}><option value="">{b.anyWilaya}</option>{wilayas.map((x) => <option key={x.wilaya}>{x.wilaya}</option>)}</select>
    </label>
  );

  return (
    <>
      <div className="top"><div><h1>{b.title}</h1><p className="sub">{b.sub}</p></div></div>

      <div className="modes" role="tablist">
        {([["ref", "🔎", F.modeRef], ["veh", "🚗", F.modeVeh], ["photo", "📷", F.modePhoto]] as const).map(([m, ic, label]) => (
          <a key={m} role="tab" aria-selected={mode === m} href={`?mode=${m}`} className={mode === m ? "on" : ""}><span aria-hidden>{ic}</span>{label}</a>
        ))}
      </div>

      {mode === "ref" && (
        <form className="row card" action={`/${locale}/pieces`} style={{ marginBottom: 14 }}>
          <input type="hidden" name="mode" value="ref" />
          <label style={{ flex: "3 1 260px" }}>{F.refLabel}<input name="q" type="search" defaultValue={q} placeholder={F.refPh} autoFocus /></label>
          {wilayaSelect}
          <button className="btn y">{b.go}</button>
        </form>
      )}

      {mode === "veh" && (
        <form className="card" action={`/${locale}/pieces`} style={{ marginBottom: 14 }}>
          <input type="hidden" name="mode" value="veh" />
          <div className="fg">
            <label>{F.make}
              <select name="make" defaultValue={make}><option value="">{F.anyMake}</option>{catalog.map((c) => <option key={c.make}>{c.make}</option>)}</select>
            </label>
            <label>{F.model}<input name="model" list="models" defaultValue={model} maxLength={40} /></label>
            <label>{F.year}<input name="year" type="number" inputMode="numeric" min={1970} max={YEAR + 1} defaultValue={year ?? ""} /></label>
            <label>{F.engine}<input name="engine" defaultValue={engine} maxLength={40} placeholder={F.enginePh} /></label>
            <label>{F.partOpt}<input name="q" defaultValue={q} maxLength={100} placeholder={F.partPh} /></label>
            {wilayaSelect}
          </div>
          <datalist id="models">{[...new Set(models)].map((m) => <option key={m} value={m} />)}</datalist>
          <button className="btn y">{b.go}</button>
        </form>
      )}

      {mode === "photo" && (
        <form className="card photo-drop" action={photoSearch} style={{ marginBottom: 14 }}>
          <input type="hidden" name="locale" value={locale} />
          <div className="pd-ic" aria-hidden>📷</div>
          <h2>{F.photoTitle}</h2>
          <p className="sub" style={{ marginTop: 0 }}>{F.photoSub}</p>
          {!visionEnabled() && <p className="alert">{F.photoOff}</p>}
          {sp.err === "file" && <p className="alert" role="alert">{F.photoFile}</p>}
          {sp.err === "unknown" && <p className="alert" role="alert">{F.photoUnknown}</p>}
          <div className="row" style={{ justifyContent: "center" }}>
            <input type="file" name="file" accept="image/*" capture="environment" required disabled={!visionEnabled()} style={{ flex: "1 1 240px" }} />
            {wilayaSelect}
            <button className="btn y" disabled={!visionEnabled()}>{F.photoBtn}</button>
          </div>
        </form>
      )}

      {mode === "photo" && sp.ai && (
        <p className="okmsg" role="status">🤖 {tf(F.aiFound, { x: sp.ai.slice(0, 80) })}{pn ? <> · {tf(F.aiRef, { x: pn })}</> : null}</p>
      )}

      {searched && (
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <span className="sub" style={{ margin: 0, flex: "1 1 260px" }}>{tf(b.results, { n: offers.length })} · {F.sortNote}</span>
          <div className="seg" role="group" style={{ flex: "0 0 auto" }}>
            <a href={qs({ view: "store" })} className={`segl${view === "store" ? " on" : ""}`}>{F.viewStore}</a>
            <a href={qs({ view: "brand" })} className={`segl${view === "brand" ? " on" : ""}`}>{F.viewBrand}</a>
          </div>
        </div>
      )}

      <div className="grid" style={{ gap: 12 }}>
        {[...groups.entries()].map(([key, list]) => {
          const first = list[0]!;
          return (
            <section key={key} className="card">
              <div className="ghead">
                {view === "store" ? (
                  <>
                    <div>
                      <h2 style={{ margin: 0 }}>🏪 {first.store_name}</h2>
                      <div className="rate">
                        {first.wilaya && <small>📍 {first.wilaya}</small>}
                        <Stars value={first.rating ?? 0} label={tf(t.profile.outOf, { n: first.rating ?? 0 })} />
                        <small>{first.reviews ? `${(first.rating ?? 0).toFixed(1)} · ${tf(t.profile.reviewsN, { n: first.reviews })}` : t.profile.noRating}</small>
                      </div>
                    </div>
                    {first.sponsored && <span className="bd low">★ {F.sponsored}</span>}
                  </>
                ) : (
                  <>
                    <h2 style={{ margin: 0 }}>{key}</h2>
                    <small className="veh">{tf(F.offers, { n: list.length })} · {tf(F.fromPrice, { x: money(Math.min(...list.map((o) => o.price)), locale) })}</small>
                  </>
                )}
              </div>
              {list.map((o) => (
                <div key={o.part_id + o.store_id} className="offer">
                  <div>
                    <b>{o.name}</b>{o.brand && view === "store" && <span className="tag" style={{ marginInlineStart: 8, padding: "1px 8px", fontSize: 12 }}>{o.brand}</span>}<br />
                    <span className="ref">{o.ref}{o.mfr_ref ? ` · ${o.brand ?? ""} ${o.mfr_ref}` : ""}</span>
                    {o.vehicles && <><br /><span className="veh">{o.vehicles}</span></>}
                    <div className="storeline">
                      {view === "brand" && <>🏪 {o.store_name}{o.wilaya ? ` · ${o.wilaya}` : ""} · {o.reviews ? <>★ {(o.rating ?? 0).toFixed(1)} · </> : null}{o.sponsored && <span className="bd low">{F.sponsored}</span>} </>}
                      <span className="bd ok">{tf(b.inStock, { n: o.qty })}</span>
                    </div>
                  </div>
                  <div style={{ textAlign: "end" }}>
                    <small className="veh">{kind === "B2B" ? b.proPrice : b.price}</small><br />
                    <span className="price">{money(o.price, locale)}</span><br />
                    <AddToCart item={{ part_id: o.part_id, store_id: o.store_id, store: `${o.store_name}${o.wilaya ? " · " + o.wilaya : ""}`, wilaya: o.wilaya, ref: o.ref, name: o.name, price: o.price, max: o.qty }} label={b.add} done={b.added} />
                  </div>
                </div>
              ))}
            </section>
          );
        })}
        {!offers.length && mode !== "photo" && <p className="empty card">{searched ? b.none : b.hint}</p>}
        {!offers.length && mode === "photo" && sp.ai && <p className="empty card">{b.none}</p>}
      </div>
    </>
  );
}
