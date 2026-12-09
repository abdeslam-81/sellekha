import { requireUser, homePath } from "@/lib/auth";
import { getDict, isLocale, tf, type Locale } from "@/lib/i18n";
import { CAR_BRANDS, LANGS, MAX_PHOTOS, SPECIALTIES, VEHICLES, completeness, getPhotos, getProfile, getTrainings } from "@/lib/profile";
import { WILAYAS } from "@/lib/wilayas";
import { SimpleHeader } from "@/components/SimpleHeader";
import { Avatar } from "@/components/Stars";
import { addPhoto, addTraining, deletePhoto, deleteTraining, saveProfile, uploadAvatar } from "@/app/actions/profile";

const VEH_ICON = { moto: "🏍️", voiture: "🚗", fourgon: "🚐", camion: "🚚" } as const;
const YEAR = new Date().getFullYear();

export default async function EditProfile({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ ok?: string; err?: string; welcome?: string }> }) {
  const { locale: l } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const P = t.profile;
  const user = await requireUser(locale, ["pro", "livreur"]);
  const courier = user.role === "livreur";
  const [p, trainings, photos] = await Promise.all([getProfile(user.id), getTrainings(user.id), getPhotos(user.id, courier ? "vehicle" : "photo")]);
  if (!p) return null;
  const pct = completeness(p, trainings.length, photos.length);
  const home = homePath(locale, user.role);
  const hidden = <input type="hidden" name="locale" value={locale} />;
  const err = sp.err === "file" ? P.errFile : sp.err === "many" ? P.errMany : sp.err === "title" ? P.errTitle : sp.err ? t.common.invalid : null;
  let n = 0;
  const Sect = ({ title, id }: { title: string; id?: string }) => (
    <div className="sect" id={id}><span className="num">{++n}</span><h2>{title}</h2></div>
  );

  return (
    <div className="space" data-space={courier ? "livreur" : "pro"}>
      <SimpleHeader locale={locale} t={t} home={home} user={user} space={courier ? "livreur" : "pro"}
        links={[{ href: home, label: courier ? t.courier.nav : t.nav.search }, { href: `/${locale}/profil`, label: P.nav, on: true }]} />
      <main style={{ maxWidth: 900 }}>
        {sp.welcome && <p className="okmsg">{P.welcome}</p>}
        {sp.ok && <p className="okmsg" role="status">{sp.ok === "deleted" ? t.common.deleted : t.common.saved}</p>}
        {err && <p className="alert" role="alert">{err}</p>}

        <div className="card ptop" style={{ marginBottom: 14 }}>
          <Avatar id={p.avatar_id} name={p.full_name} size={84} />
          <div style={{ flex: "1 1 260px" }}>
            <h1 style={{ fontSize: "clamp(24px,4vw,32px)" }}>{P.editTitle}</h1>
            <p className="sub">{P.editSub}</p>
            <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 700 }}>
              <span>{tf(P.completeness, { n: pct })}</span>
              <a href={`/${locale}/p/${user.id}`}>{P.view} →</a>
            </div>
            <div className="prog" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
          </div>
        </div>

        {/* Photo de profil : formulaire à part (envoi de fichier). */}
        <form action={uploadAvatar} className="card" style={{ marginBottom: 14 }}>
          {hidden}
          <label htmlFor="avatar">{P.photo}</label>
          <div className="upl" style={{ marginTop: 6 }}>
            <input id="avatar" type="file" name="file" accept="image/jpeg,image/png,image/webp" required />
            <button className="btn">{P.changePhoto}</button>
          </div>
          <p className="veh" style={{ margin: "6px 0 0" }}>{P.photoHint}</p>
        </form>

        <form action={saveProfile}>
          {hidden}
          <section className="card" style={{ marginBottom: 14 }}>
            <Sect title={P.secPerso} />
            <div className="fg">
              <label>{P.fullName}<input name="full_name" defaultValue={p.full_name} required minLength={2} maxLength={80} autoComplete="name" /></label>
              <label>{P.phone}<input name="phone" type="tel" dir="ltr" defaultValue={p.phone ?? ""} maxLength={20} autoComplete="tel" /></label>
              <label>{P.wilaya}
                <select name="wilaya" defaultValue={p.wilaya ?? ""}>
                  <option value="">—</option>
                  {WILAYAS.map((w, i) => <option key={w} value={w}>{String(i + 1).padStart(2, "0")} · {w}</option>)}
                </select>
              </label>
              <label>{P.commune}<input name="commune" defaultValue={p.commune ?? ""} maxLength={80} /></label>
              <label>{P.birthYear}<input name="birth_year" type="number" inputMode="numeric" min={1940} max={2015} defaultValue={p.birth_year ?? ""} /></label>
              <label>{P.experience}<input name="experience_years" type="number" inputMode="numeric" min={0} max={60} defaultValue={p.experience_years ?? ""} /></label>
              <label className="full">{P.headline}<input name="headline" maxLength={90} defaultValue={p.headline ?? ""} placeholder={courier ? P.headlinePhCourier : P.headlinePhMech} /></label>
              <label className="full">{P.bio}<textarea name="bio" rows={4} maxLength={1500} defaultValue={p.bio ?? ""} placeholder={P.bioPh} /></label>
            </div>
            <label>{P.languages}</label>
            <div className="pills">
              {LANGS.map((x) => <label key={x} className="pill"><input type="checkbox" name="languages" value={x} defaultChecked={p.languages.includes(x)} />{P.langs[x]}</label>)}
            </div>
          </section>

          {courier ? (
            <>
              <section className="card" style={{ marginBottom: 14 }}>
                <Sect title={P.secVehicle} />
                <label>{P.vehicleType}</label>
                <div className="tiles" style={{ marginBottom: 12 }}>
                  {VEHICLES.map((v) => (
                    <label key={v} className="tile"><input type="radio" name="vehicle_type" value={v} defaultChecked={p.vehicle_type === v} /><span className="e" aria-hidden>{VEH_ICON[v]}</span>{P.vt[v]}</label>
                  ))}
                </div>
                <div className="fg">
                  <label>{P.vehicleBrand}<input name="vehicle_brand" maxLength={40} defaultValue={p.vehicle_brand ?? ""} placeholder="Yamaha, Renault…" /></label>
                  <label>{P.vehicleModel}<input name="vehicle_model" maxLength={40} defaultValue={p.vehicle_model ?? ""} placeholder="Kangoo, Crypton…" /></label>
                  <label>{P.vehicleYear}<input name="vehicle_year" type="number" inputMode="numeric" min={1970} max={YEAR + 1} defaultValue={p.vehicle_year ?? ""} /></label>
                  <label>{P.capacity}<input name="capacity_kg" type="number" inputMode="numeric" min={0} max={40000} defaultValue={p.capacity_kg ?? ""} /></label>
                  <label>{P.license}<input name="license" maxLength={20} defaultValue={p.license ?? ""} placeholder={P.licensePh} /></label>
                </div>
              </section>
              <section className="card" style={{ marginBottom: 14 }}>
                <Sect title={P.secZones} />
                <label>{P.availability}<input name="availability" maxLength={120} defaultValue={p.availability ?? ""} placeholder={P.availabilityPh} /></label>
                <label style={{ marginTop: 12 }}>{P.zones}</label>
                <div className="pills" style={{ maxHeight: 260, overflowY: "auto", padding: 2 }}>
                  {WILAYAS.map((w) => <label key={w} className="pill"><input type="checkbox" name="zones" value={w} defaultChecked={p.zones.includes(w)} />{w}</label>)}
                </div>
              </section>
            </>
          ) : (
            <section className="card" style={{ marginBottom: 14 }}>
              <Sect title={P.secJob} />
              <div className="fg">
                <label>{P.workshopName}<input name="workshop_name" maxLength={80} defaultValue={p.workshop_name ?? p.company ?? ""} /></label>
                <label>{P.hours}<input name="hours" maxLength={120} defaultValue={p.hours ?? ""} placeholder={P.hoursPh} /></label>
                <label className="full">{P.workshopAddress}<input name="workshop_address" maxLength={200} defaultValue={p.workshop_address ?? ""} /></label>
              </div>
              <label>{P.specialties}</label>
              <div className="pills" style={{ marginBottom: 12 }}>
                {SPECIALTIES.map((x) => <label key={x} className="pill"><input type="checkbox" name="specialties" value={x} defaultChecked={p.specialties.includes(x)} />{P.spec[x]}</label>)}
              </div>
              <label>{P.brands}</label>
              <div className="pills" style={{ marginBottom: 12 }}>
                {CAR_BRANDS.map((x) => <label key={x} className="pill"><input type="checkbox" name="car_brands" value={x} defaultChecked={p.car_brands.includes(x)} />{x}</label>)}
              </div>
              <div className="pills">
                <label className="pill"><input type="checkbox" name="mobile" defaultChecked={p.mobile} />{P.mobile}</label>
                <label className="pill"><input type="checkbox" name="towing" defaultChecked={p.towing} />{P.towing}</label>
              </div>
            </section>
          )}
          <div className="savebar"><button className="btn y w" style={{ minHeight: 52, fontSize: 17 }}>{P.saveProfile}</button></div>
        </form>

        {/* Parcours : diplômes, stages, expériences. */}
        <section className="card" style={{ margin: "14px 0" }}>
          <Sect title={P.secTraining} id="training" />
          {trainings.map((x) => (
            <div key={x.id} className="trow">
              <div>
                <span className="bd low">{P.tk[x.kind]}</span> <b>{x.title}</b>
                <div className="veh">{[x.org && tf(P.at, { x: x.org }), x.city, [x.start_year, x.end_year].filter(Boolean).join("–")].filter(Boolean).join(" · ")}</div>
                {x.file_id && <a className="veh" href={`/api/f/${x.file_id}`} target="_blank" rel="noopener">📎 {P.tFileView}</a>}
              </div>
              <form action={deleteTraining}>{hidden}<input type="hidden" name="id" value={x.id} /><button className="btn s d">{P.remove}</button></form>
            </div>
          ))}
          {!trainings.length && <p className="empty">{P.tNone}</p>}
          <form action={addTraining} className="rateform">
            {hidden}
            <div className="fg">
              <label>{P.tKind}
                <select name="kind" defaultValue="diploma">{(["diploma", "internship", "job"] as const).map((k) => <option key={k} value={k}>{P.tk[k]}</option>)}</select>
              </label>
              <label className="full">{P.tTitle}<input name="title" required minLength={2} maxLength={120} placeholder={P.tTitlePh} /></label>
              <label>{P.tOrg}<input name="org" maxLength={120} placeholder={P.tOrgPh} /></label>
              <label>{P.tCity}<input name="city" maxLength={80} /></label>
              <label>{P.tFrom}<input name="start_year" type="number" inputMode="numeric" min={1950} max={YEAR + 1} /></label>
              <label>{P.tTo}<input name="end_year" type="number" inputMode="numeric" min={1950} max={YEAR + 5} /></label>
              <label className="full">{P.tFile}<input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
            </div>
            <button className="btn k">+ {P.add}</button>
          </form>
        </section>

        {/* Galerie : atelier (mécanicien) ou véhicule (livreur). */}
        <section className="card" style={{ marginBottom: 14 }}>
          <Sect title={courier ? P.secVehiclePhotos : P.secPhotos} id="photos" />
          <div className="gal" style={{ marginBottom: 12 }}>
            {photos.map((ph) => (
              <div key={ph.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/f/${ph.id}`} alt="" loading="lazy" />
                <form action={deletePhoto}>{hidden}<input type="hidden" name="id" value={ph.id} /><button className="btn s d" style={{ background: "var(--card)" }} aria-label={P.remove}>✕</button></form>
              </div>
            ))}
          </div>
          {!photos.length && <p className="empty">{P.photosNone}</p>}
          {photos.length < MAX_PHOTOS && (
            <form action={addPhoto} className="upl">
              {hidden}
              <input type="file" name="file" accept="image/jpeg,image/png,image/webp" required aria-label={P.choose} />
              <button className="btn">{P.addPhoto}</button>
            </form>
          )}
          <p className="veh" style={{ margin: "6px 0 0" }}>{P.photosHint}</p>
        </section>
      </main>
    </div>
  );
}
