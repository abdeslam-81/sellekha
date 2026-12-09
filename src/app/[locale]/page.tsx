import { redirect } from "next/navigation";
import { getUser, homePath } from "@/lib/auth";
import { getDict, isLocale, type Locale } from "@/lib/i18n";
import { LangSwitch } from "@/components/LangSwitch";
import { PartArt, type PartKind } from "@/components/home/Parts";
import { Motion } from "@/components/home/Motion";
import { Intro } from "@/components/home/Intro";
import { AlgeriaMap } from "@/components/home/AlgeriaMap";
import "./home.css";

const CARS = ["Renault", "Peugeot", "Dacia", "Hyundai", "Kia", "Volkswagen", "Toyota", "Chery", "Fiat", "Citroën", "Seat", "Skoda", "Nissan", "Suzuki", "Mercedes-Benz", "Geely"];
const PARTS = ["Bosch", "Valeo", "MANN-FILTER", "NRF", "Nissens", "Mando", "Filtron", "Brembo", "SKF", "NGK", "Denso", "Sachs", "Gates", "Febi Bilstein", "Mahle", "Sanden"];

// Pièces flottantes de la scène principale : [type, classe de position, profondeur de parallaxe]
const FLOAT: [PartKind, string, number][] = [
  ["battery", "f1", 26], ["plug", "f2", 40], ["turbo", "f3", 18], ["filter", "f4", 32],
];
// Pièces de l'histoire : elles arrivent de loin et s'assemblent autour du disque. [type, départ x, départ y, rotation]
const ASSEMBLE: [PartKind, number, number, number][] = [
  ["battery", -70, -55, -160], ["plug", 65, -70, 220], ["turbo", 80, 20, 300], ["filter", 40, 75, -200], ["plug", -55, 70, 140], ["battery", -85, 5, -260],
];

// Avant le premier affichage : l'écran d'entrée ne joue qu'une fois par visite.
const INTRO_SCRIPT = `try{if(!sessionStorage.getItem('sk_intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('sk-intro')}catch(e){}`;

function AnimatedLogo() {
  return (
    <svg className="alogo" viewBox="0 0 30 36" aria-hidden="true">
      <g className="pin">
        <path d="M15 35C15 35 2 21.5 2 13.5A13 13 0 0 1 28 13.5C28 21.5 15 35 15 35Z" fill="#FFC400" />
        <g className="nut"><path d="M15 6.2 21.4 9.9V17.3L15 21 8.6 17.3V9.9Z" fill="#16161A" /><circle cx="15" cy="13.6" r="3.1" fill="#FFC400" /></g>
      </g>
    </svg>
  );
}

function Marquee({ items, reverse }: { items: string[]; reverse?: boolean }) {
  const row = items.map((b) => <span key={b} className="brand">{b}</span>);
  return (
    <div className={`marquee${reverse ? " rev" : ""}`} dir="ltr">
      <div className="track">{row}{items.map((b) => <span key={b + "2"} className="brand" aria-hidden="true">{b}</span>)}</div>
    </div>
  );
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const user = await getUser();
  if (user) redirect(homePath(locale, user.role));
  const t = getDict(locale);
  const h = t.home;
  const roles = ["magasin", "pro", "client", "livreur"] as const;
  const roleArt: Record<(typeof roles)[number], PartKind> = { magasin: "filter", pro: "turbo", client: "disc", livreur: "battery" };
  const words = h.manifesto.split(" ");
  const counters = h.counters as unknown as [number, string][];

  return (
    <div className="home">
      <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      <Intro label={h.loading} />
      <Motion />
      <header className="hhead">
        <a className="hlogo" href={`/${locale}`} aria-label="Sellekha"><AnimatedLogo /><span>Sellekha</span></a>
        <div className="end">
          <LangSwitch locale={locale} label={t.common.language} />
          <a className="btn s ghost" href={`/${locale}/connexion`}>{h.login}</a>
        </div>
      </header>

      <section className="hero2">
        <div className="grid-bg" aria-hidden="true" />
        <div className="bigword" aria-hidden="true" dir="ltr"><span>{h.bigWord.repeat(4)}</span></div>
        <div className="copy">
          <p className="kicker rv">{h.kicker}</p>
          <h1 className="rv d1">{h.title.split(" ").map((w, i) => <span key={i}>{i > 0 && " "}<span className="word" style={{ animationDelay: `${0.15 + i * 0.06}s` }}>{w}</span></span>)}</h1>
          <p className="lead rv d2">{h.sub}</p>
          <div className="ctas rv d3">
            <a className="btn y big glow" href={`/${locale}/inscription`}>{h.register}<span className="arrow" aria-hidden="true">→</span></a>
            <a className="btn ghost big" href={`/${locale}/connexion`}>{h.login}</a>
          </div>
          <dl className="stats rv d4">
            {h.stats.map(([n, s]) => <div key={s}><dt>{n}</dt><dd>{s}</dd></div>)}
          </dl>
        </div>
        <div className="stage" aria-hidden="true">
          <div className="halo" />
          <div className="disc-wrap" style={{ ["--d" as string]: 10 }}><PartArt kind="disc" className="hero-disc" /></div>
          {FLOAT.map(([k, c, d]) => (
            <div key={k} className={`float ${c}`} style={{ ["--d" as string]: d }}><PartArt kind={k} /></div>
          ))}
          <div className="floor" />
        </div>
        <div className="scrollcue" aria-hidden="true"><i /><span>{h.scroll}</span></div>
      </section>

      <section className="manifesto" data-scroll="in">
        <p>
          {words.map((w, i) => (
            <span key={i} className="mw" style={{ ["--i" as string]: (i / words.length).toFixed(3) }}>{w} </span>
          ))}
        </p>
      </section>

      <section className="brands">
        <h2 className="rv">{h.carsTitle}</h2>
        <Marquee items={CARS} />
        <h2 className="rv">{h.partsTitle}</h2>
        <Marquee items={PARTS} reverse />
        <p className="note">{h.brandsNote}</p>
      </section>

      <section className="story" data-scroll="pin" data-steps={h.flow.length} data-step="0">
        <div className="story-pin">
          <div className="story-copy">
            <p className="kicker">{h.storyKicker}</p>
            <h2>{h.flowTitle}</h2>
            <div className="steps-txt">
              {h.flow.map(([a, b], i) => (
                <div key={a} className="st" data-i={i}>
                  <span className="st-n">0{i + 1}</span>
                  <h3>{a}</h3>
                  <p>{b}</p>
                </div>
              ))}
            </div>
            <div className="st-bar" aria-hidden="true"><i /></div>
          </div>
          <div className="assembly" aria-hidden="true">
            <div className="as-ring" />
            <div className="as-core"><PartArt kind="disc" uid="as" /></div>
            {ASSEMBLE.map(([k, x0, y0, r0], i) => {
              const a = (i / ASSEMBLE.length) * Math.PI * 2 - Math.PI / 2;
              return (
                <div key={i} className="as-part" style={{ ["--x0" as string]: x0, ["--y0" as string]: y0, ["--r0" as string]: `${r0}deg`, ["--x1" as string]: (Math.cos(a) * 36).toFixed(1), ["--y1" as string]: (Math.sin(a) * 36).toFixed(1) }}>
                  <PartArt kind={k} uid={`as${i}`} />
                </div>
              );
            })}
          </div>
          <div className="flood" aria-hidden="true" />
        </div>
      </section>

      <section className="mapsec">
        <div className="map-copy">
          <h2 className="rv">{h.mapTitle}</h2>
          <p className="rv d1">{h.mapSub}</p>
          <dl className="counters">
            {counters.map(([n, s], i) => (
              <div key={s} className={`rv d${i + 1}`}><dt data-count={n}>0</dt><dd>{s}</dd></div>
            ))}
          </dl>
        </div>
        <AlgeriaMap />
      </section>

      <section className="roles-sec">
        <h2 className="rv">{h.who}</h2>
        <div className="roles2">
          {roles.map((r, i) => (
            <a key={r} className={`rcard rv d${i + 1}`} href={`/${locale}/inscription?role=${r}`}>
              <PartArt kind={roleArt[r]} className="rart" uid="r" />
              <h3>{t.roles[r]}</h3>
              <p>{t.roleDesc[r]}</p>
              <span className="go" aria-hidden="true">→</span>
            </a>
          ))}
        </div>
      </section>

      <section className="cta2 rv">
        <PartArt kind="turbo" className="cta-gear" uid="c" />
        <h2>{h.ctaTitle}</h2>
        <p>{h.ctaSub}</p>
        <a className="btn y big glow" href={`/${locale}/inscription?role=magasin`}>{h.register}<span className="arrow" aria-hidden="true">→</span></a>
        <p className="note">{h.free}</p>
      </section>
      <p className="credits"><a href="/parts/CREDITS.md">Photos : Wikimedia Commons (CC BY / CC BY-SA)</a></p>
    </div>
  );
}
