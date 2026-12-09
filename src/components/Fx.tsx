"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/* Effets partagés par tout le site :
   - un curseur jaune qui suit la souris et grossit sur les boutons (ordinateur seulement),
   - les boutons « aimantés » qui se penchent vers la souris,
   - un petit onde au clic sur les boutons,
   - les chiffres [data-count] qui défilent jusqu'à leur valeur quand ils apparaissent.
   Tout est coupé si l'appareil demande moins d'animations. */
export function Fx() {
  const path = usePathname();

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const off: (() => void)[] = [];

    // Onde au clic
    const onDown = (e: PointerEvent) => {
      const b = (e.target as Element | null)?.closest?.(".btn") as HTMLElement | null;
      if (!b || reduce) return;
      const r = b.getBoundingClientRect();
      const i = document.createElement("i");
      i.className = "ripple";
      i.style.left = `${e.clientX - r.left}px`; i.style.top = `${e.clientY - r.top}px`;
      b.appendChild(i);
      setTimeout(() => i.remove(), 650);
    };
    addEventListener("pointerdown", onDown, { passive: true });
    off.push(() => removeEventListener("pointerdown", onDown));

    if (fine && !reduce) {
      const dot = document.createElement("div"), ring = document.createElement("div");
      dot.className = "cur-dot"; ring.className = "cur-ring";
      document.body.append(dot, ring);
      let x = -100, y = -100, rx = -100, ry = -100, raf = 0, mag: HTMLElement | null = null;
      const loop = () => {
        rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
        dot.style.transform = `translate3d(${x}px,${y}px,0)`;
        ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
        raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(loop) : 0;
      };
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        x = e.clientX; y = e.clientY;
        if (!raf) raf = requestAnimationFrame(loop);
        const t = e.target as Element;
        const hot = t.closest?.("a,button,summary,label,select,[role=tab],input[type=file]");
        ring.classList.toggle("hot", !!hot);
        ring.classList.toggle("text", !hot && !!t.closest?.("input,textarea"));
        // Aimant : les gros boutons suivent un peu la souris
        const m = t.closest?.(".btn.big,.magnet") as HTMLElement | null;
        if (mag && mag !== m) { mag.style.transform = ""; mag = null; }
        if (m) {
          const r = m.getBoundingClientRect();
          m.style.transform = `translate(${(x - r.left - r.width / 2) * 0.22}px,${(y - r.top - r.height / 2) * 0.3}px)`;
          mag = m;
        }
      };
      const onLeave = () => { ring.classList.add("gone"); dot.classList.add("gone"); };
      const onEnter = () => { ring.classList.remove("gone"); dot.classList.remove("gone"); };
      const onPress = () => ring.classList.add("press");
      const onUp = () => ring.classList.remove("press");
      addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", onLeave);
      document.addEventListener("pointerenter", onEnter);
      addEventListener("pointerdown", onPress, { passive: true });
      addEventListener("pointerup", onUp, { passive: true });
      off.push(() => {
        removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave);
        document.removeEventListener("pointerenter", onEnter); removeEventListener("pointerdown", onPress); removeEventListener("pointerup", onUp);
        cancelAnimationFrame(raf); dot.remove(); ring.remove();
      });
    }
    return () => off.forEach((f) => f());
  }, []);

  // À chaque page : compteurs et apparitions.
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fmt = (v: number, el: HTMLElement) => new Intl.NumberFormat(document.documentElement.lang === "ar" ? "ar-DZ" : "fr-FR").format(Math.round(v)) + (el.dataset.suffix ?? "");
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target as HTMLElement;
      if (el.dataset.count != null) {
        const to = Number(el.dataset.count);
        if (reduce || !Number.isFinite(to)) { el.textContent = fmt(to, el); return; }
        const t0 = performance.now(), dur = 1400;
        const tick = (t: number) => {
          const p = Math.min(1, (t - t0) / dur);
          el.textContent = fmt(to * (1 - Math.pow(1 - p, 4)), el);
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } else el.classList.add("in");
    }), { threshold: 0.15 });
    document.querySelectorAll("[data-count], .rv:not(.in)").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [path]);

  return null;
}
