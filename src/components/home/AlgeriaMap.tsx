"use client";
import { useEffect, useRef } from "react";

/* Carte de l'Algérie en points (style « matrice de points ») avec des livraisons qui volent entre les villes.
   Dessinée sur un <canvas> : légère, nette sur tous les écrans, et à l'arrêt quand elle n'est pas visible. */

// Contour simplifié de l'Algérie [longitude, latitude].
const BORDER: [number, number][] = [
  [-8.67, 27.67], [-8.67, 28.75], [-7.0, 29.5], [-5.6, 29.6], [-4.6, 30.1], [-3.6, 30.9], [-3.7, 31.6], [-2.6, 32.1],
  [-1.2, 32.1], [-1.5, 33.2], [-1.7, 34.1], [-1.8, 34.9], [-2.2, 35.1], [-1.2, 35.3], [0.1, 35.9], [1.4, 36.5],
  [3.0, 36.8], [4.6, 36.9], [5.6, 36.8], [6.6, 37.1], [8.0, 36.9], [8.6, 36.9], [8.4, 36.2], [8.3, 35.3], [8.2, 34.6],
  [7.5, 34.1], [7.6, 33.3], [8.4, 32.5], [9.1, 32.0], [9.5, 30.2], [9.9, 29.1], [9.8, 27.0], [9.9, 26.5],
  [10.4, 25.0], [11.6, 24.4], [12.0, 23.5], [11.0, 22.6], [7.5, 20.9], [5.8, 19.4], [4.2, 19.2], [3.2, 19.0],
  [3.2, 19.8], [1.6, 20.6], [1.1, 21.1], [-1.5, 22.8], [-4.8, 25.0], [-6.5, 26.3], [-8.67, 27.3],
];
const CITIES: [number, number][] = [
  [3.06, 36.75], [-0.63, 35.7], [6.61, 36.36], [5.08, 36.75], [5.41, 36.19], [7.76, 36.9], [-1.32, 34.88], [5.73, 34.85],
  [3.67, 32.49], [5.33, 31.95], [-2.22, 31.62], [5.52, 22.78], [-0.29, 27.87], [6.17, 35.55], [3.26, 34.67], [4.05, 36.71],
  [2.83, 36.47], [6.86, 33.37], [-8.15, 27.67], [8.47, 24.55], [2.88, 30.58], [0.14, 35.4],
];
const LON0 = -9.2, LON1 = 12.4, LAT0 = 18.6, LAT1 = 37.6;

function inside([x, y]: [number, number]) {
  let c = false;
  for (let i = 0, j = BORDER.length - 1; i < BORDER.length; j = i++) {
    const [xi, yi] = BORDER[i]!, [xj, yj] = BORDER[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

interface Trip { a: number; b: number; t: number; speed: number }

export function AlgeriaMap() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = 0.42;
    const dots: [number, number][] = [];
    for (let lat = LAT1; lat > LAT0; lat -= step) for (let lon = LON0; lon < LON1; lon += step) if (inside([lon, lat])) dots.push([lon, lat]);

    let W = 0, H = 0, dpr = 1, s = 1, ox = 0, oy = 0;
    const px = ([lon, lat]: [number, number]): [number, number] => [ox + (lon - LON0) * s, oy + (LAT1 - lat) * s];
    const resize = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      s = Math.min(W / (LON1 - LON0), H / (LAT1 - LAT0));
      ox = (W - (LON1 - LON0) * s) / 2; oy = (H - (LAT1 - LAT0) * s) / 2;
    };
    resize();

    const trips: Trip[] = [];
    const newTrip = (): Trip => {
      // La plupart des courses partent du nord, là où il y a le plus de magasins.
      const a = Math.floor(Math.random() * (Math.random() < 0.7 ? 10 : CITIES.length));
      let b = Math.floor(Math.random() * CITIES.length);
      if (b === a) b = (b + 3) % CITIES.length;
      return { a, b, t: 0, speed: 0.004 + Math.random() * 0.005 };
    };
    for (let i = 0; i < 7; i++) { const tr = newTrip(); tr.t = Math.random(); trips.push(tr); }

    const curve = (tr: Trip, t: number): [number, number] => {
      const [x1, y1] = px(CITIES[tr.a]!), [x2, y2] = px(CITIES[tr.b]!);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * 0.35;
      const u = 1 - t;
      return [u * u * x1 + 2 * u * t * mx + t * t * x2, u * u * y1 + 2 * u * t * my + t * t * y2];
    };

    let raf = 0, visible = false, time = 0;
    const draw = () => {
      time += 1;
      ctx.clearRect(0, 0, W, H);
      const heads = trips.map((tr) => curve(tr, tr.t));
      const r = Math.max(1, s * 0.1);
      for (const d of dots) {
        const [x, y] = px(d);
        let glow = 0;
        for (const [hx, hy] of heads) { const k = 1 - Math.hypot(hx - x, hy - y) / (s * 2.2); if (k > glow) glow = k; }
        ctx.fillStyle = glow > 0 ? `rgba(255,196,0,${0.22 + glow * 0.7})` : "rgba(247,245,240,0.2)";
        ctx.beginPath(); ctx.arc(x, y, r + glow * r * 0.8, 0, 6.283); ctx.fill();
      }
      CITIES.forEach((c, i) => {
        const [x, y] = px(c);
        const ph = ((time * 0.012 + i * 0.37) % 1);
        ctx.strokeStyle = `rgba(255,196,0,${(1 - ph) * 0.6})`; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, r * 2 + ph * s * 0.9, 0, 6.283); ctx.stroke();
        ctx.fillStyle = "#FFC400"; ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, 6.283); ctx.fill();
      });
      for (const tr of trips) {
        const tail = 0.28;
        ctx.lineCap = "round";
        for (let k = 0; k < 14; k++) {
          const t0 = Math.max(0, tr.t - tail * (k / 14)), t1 = Math.max(0, tr.t - tail * ((k + 1) / 14));
          const [x0, y0] = curve(tr, t0), [x1, y1] = curve(tr, t1);
          ctx.strokeStyle = `rgba(255,196,0,${0.9 * (1 - k / 14)})`; ctx.lineWidth = 2.4 * (1 - k / 14) + 0.4;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
        const [hx, hy] = curve(tr, tr.t);
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, hy, r * 1.6, 0, 6.283); ctx.fill();
        tr.t += tr.speed;
        if (tr.t > 1.25) Object.assign(tr, newTrip());
      }
      if (visible && !reduce) raf = requestAnimationFrame(draw);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(draw);
    });
    io.observe(cv);
    const ro = new ResizeObserver(() => { resize(); if (reduce || !visible) draw(); });
    ro.observe(cv);
    draw();
    return () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  return <canvas ref={ref} className="dzmap" aria-hidden="true" />;
}
