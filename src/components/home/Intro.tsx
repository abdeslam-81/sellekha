"use client";
import { useEffect, useRef, useState } from "react";

/* Écran d'entrée : un écrou qui se serre et un compteur 0 → 100, puis deux volets s'ouvrent sur la page.
   Une seule fois par visite, sautable d'un clic, et absent si le téléphone demande moins d'animations. */
export function Intro({ label }: { label: string }) {
  const [n, setN] = useState(0);
  const [state, setState] = useState<"run" | "open" | "gone">("run");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains("sk-intro")) { setState("gone"); return; }
    sessionStorage.setItem("sk_intro", "1");
    let raf = 0;
    const t0 = performance.now(), dur = 1500;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      setN(Math.round((1 - Math.pow(1 - p, 3)) * 100));
      if (p < 1) raf = requestAnimationFrame(tick); else finish();
    };
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      cancelAnimationFrame(raf);
      setN(100); setState("open");
      html.classList.remove("sk-intro");
      setTimeout(() => setState("gone"), 1000);
    };
    raf = requestAnimationFrame(tick);
    const skip = () => finish();
    root.current?.addEventListener("click", skip);
    addEventListener("keydown", skip, { once: true });
    return () => { cancelAnimationFrame(raf); removeEventListener("keydown", skip); };
  }, []);

  if (state === "gone") return null;
  return (
    <div ref={root} className={`intro ${state}`} aria-hidden="true">
      <div className="lid top" /><div className="lid bot" />
      <div className="intro-core">
        <svg viewBox="0 0 120 120" className="intro-nut">
          <circle cx="60" cy="60" r="54" className="trk" />
          <circle cx="60" cy="60" r="54" className="bar" style={{ strokeDashoffset: 339.3 * (1 - n / 100) }} />
          <g style={{ transform: `rotate(${n * 2.4}deg)`, transformOrigin: "60px 60px" }}>
            <path d="M60 30 86 45V75L60 90 34 75V45Z" fill="#FFC400" />
            <circle cx="60" cy="60" r="12" fill="#0E0E11" />
          </g>
        </svg>
        <b className="intro-n">{String(n).padStart(3, "0")}</b>
        <span className="intro-l">{label}</span>
      </div>
    </div>
  );
}
