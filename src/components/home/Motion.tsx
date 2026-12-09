"use client";
import { useEffect } from "react";

/** Effets de la page d'accueil : parallaxe à la souris / au gyroscope, apparition au défilement,
 *  progression du parcours. Tout est coupé si le téléphone demande moins d'animations. */
export function Motion() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
      { threshold: 0.18 },
    );
    document.querySelectorAll(".rv").forEach((el) => (reduce ? el.classList.add("in") : io.observe(el)));
    if (reduce) return () => io.disconnect();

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

    const flow = document.querySelector<HTMLElement>(".flow");
    const onScroll = () => {
      root.style.setProperty("--sy", String(Math.min(1, scrollY / innerHeight)));
      if (flow) {
        const r = flow.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (innerHeight * 0.75 - r.top) / r.height));
        flow.style.setProperty("--p", p.toFixed(3));
      }
    };
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("deviceorientation", onTilt, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      io.disconnect(); cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove); removeEventListener("deviceorientation", onTilt); removeEventListener("scroll", onScroll);
    };
  }, []);
  return null;
}
