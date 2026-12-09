import { getUser } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { listParts } from "@/lib/shop";

/** Export du catalogue et du stock de tous les magasins, en CSV (s'ouvre dans Excel). */
export async function GET() {
  const user = await getUser();
  if (!user || (user.role !== "magasin" && user.role !== "admin")) return new Response("Unauthorized", { status: 401 });
  const b = await one<{ id: string }>(`SELECT id FROM businesses WHERE owner_id = $1 ORDER BY created_at LIMIT 1`, [user.id]);
  if (!b) return new Response("Not found", { status: 404 });
  const stores = await query<{ id: string; code: string }>(`SELECT id, code FROM stores WHERE business_id = $1 ORDER BY code`, [b.id]);
  const perStore = await Promise.all(stores.map((s) => listParts(b.id, s.id)));
  const parts = perStore[0] ?? [];
  // Échappement CSV + neutralisation des formules Excel (=, +, -, @).
  const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = ["reference", "categorie", "designation", "marque", "ref_fabricant", "prix_achat_ht_dzd", "prix_vente_b2b_ht_dzd", "prix_vente_b2c_ttc_dzd", "stock_min", ...stores.map((s) => `stock_${s.code}`), "vehicules"];
  const lines = parts.map((p, i) => [p.ref, p.category, p.name, p.brand, p.mfr_ref, p.buy_price, p.b2b_price, p.b2c_price, p.min_qty, ...perStore.map((ps) => ps[i]?.qty ?? 0), p.vehicles].map(cell).join(";"));
  const body = "﻿" + [head.join(";"), ...lines].join("\r\n");
  return new Response(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="sellekha-stock-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
}
