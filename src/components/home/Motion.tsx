"use client";
import { useEffect } from "react";

/* Effets de la page d'accueil, pilotés par le défilement et la souris :
   - parallaxe et inclinaison 3D de la scène des pièces,
   - [data-scroll] : chaque section reçoit --p, sa progression de 0 à 1 pendant qu'on la traverse,
   - l'histoire « du rayon au garage » : étape active selon le défilement,
   - les bandes de marques se penchent selon la vitesse du défilement.
   Tout est coupé si le téléphone demande moins d'animations. */
export function Motion() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scenes = [...document.querySelectorAll<HTMLElement>("[data-scroll]")];
    if (reduce) {
      scenes.forEach((s) => { s.style.setProperty("--p", "1"); s.dataset.step = "3"; });
      return;
    }

    let raf = 0, tx = 0, ty = 0, x = 0, y = 0;
    const loop = () => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      root.style.setProperty("--mx", x.toFixed(3));
      root.style.setProperty("--my", y.toFixed(3));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const onMove = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; kick(); };
    const onTilt = (e: DeviceOrientationEvent) => { if (e.gamma == null || e.beta == null) return; tx = Math.max(-0.5, Math.min(0.5, e.gamma / 60)); ty = Math.max(-0.5, Math.min(0.5, (e.beta - 40) / 60)); kick(); };

    let last = scrollY, vel = 0, sraf = 0;
    const frame = () => {
      sraf = 0;
      const sy = scrollY;
      vel += ((sy - last) - vel) * 0.25; last = sy;
      root.style.setProperty("--sy", String(Math.min(1, sy / innerHeight)));
      root.style.setProperty("--sv", Math.max(-14, Math.min(14, vel * 0.35)).toFixed(2));
      for (const s of scenes) {
        const r = s.getBoundingClientRect();
        if (r.bottom < -50 || r.top > innerHeight + 50) continue;
        // Section collante (plus haute que l'écran) : 0 quand elle se colle, 1 quand elle se décolle.
        const p = s.dataset.scroll === "pin"
          ? (-r.top) / Math.max(1, r.height - innerHeight)
          : (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35);
        const c = Math.max(0, Math.min(1, p));
        s.style.setProperty("--p", c.toFixed(4));
        const n = Number(s.dataset.steps ?? 0);
        if (n) s.dataset.step = String(Math.min(n - 1, Math.floor(c * n * 0.999)));
      }
      if (Math.abs(vel) > 0.05) sraf = requestAnimationFrame(frame);
    };
    const onScroll = () => { if (!sraf) sraf = requestAnimationFrame(frame); };
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("deviceorientation", onTilt, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    frame();
    return () => {
      cancelAnimationFrame(raf); cancelAnimationFrame(sraf);
      removeEventListener("pointermove", onMove); removeEventListener("deviceorientation", onTilt);
      removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll);
    };
  }, []);
  return null;
}
