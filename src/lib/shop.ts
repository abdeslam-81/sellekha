import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser, type User } from "./auth";
import { one, query } from "./db";
import type { Locale } from "./i18n";

export interface Store { id: string; code: string; name: string; wilaya: string | null; commune: string | null; phone: string | null }
export interface Business { id: string; name: string; sales_mode: "b2c" | "b2b" | "both" }
export interface Shop { user: User; business: Business; stores: Store[]; store: Store }

const STORE_COOKIE = "sk_store";

/** Contexte du magasin : utilisateur (rôle magasin), entreprise, magasins et magasin affiché. */
export async function getShop(locale: Locale): Promise<Shop> {
  const user = await requireUser(locale, ["magasin"]);
  const business = await one<Business>(`SELECT id, name, sales_mode FROM businesses WHERE owner_id = $1 ORDER BY created_at LIMIT 1`, [user.id]);
  if (!business) redirect(`/${locale}/espace`);
  const stores = await query<Store>(`SELECT id, code, name, wilaya, commune, phone FROM stores WHERE business_id = $1 ORDER BY code`, [business.id]);
  if (!stores.length) redirect(`/${locale}/espace`);
  const wanted = (await cookies()).get(STORE_COOKIE)?.value;
  const store = stores.find((s) => s.id === wanted) ?? stores[0];
  return { user, business, stores, store };
}

export async function setCurrentStore(id: string) {
  (await cookies()).set(STORE_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: 365 * 86400 });
}

export { levelOf, type Level } from "./levels";

export interface Vehicle { make: string | null; model: string | null; engine: string | null; year_from: number | null; year_to: number | null }
export const vehicleText = (v: Vehicle) =>
  [v.make, v.model, v.engine].filter(Boolean).join(" ") + (v.year_from ? ` (${v.year_from}${v.year_to ? "–" + v.year_to : "+"})` : "");

export interface PartRow {
  id: string; ref: string; name: string; category: string | null; brand: string | null; mfr_ref: string | null;
  buy_price: number | null; b2b_price: number | null; b2c_price: number | null; min_qty: number; location: string | null;
  supplier_id: string | null; qty: number; total_qty: number; vehicles: string;
}

/** Catalogue avec le stock du magasin affiché, le stock total et les véhicules en texte. */
export async function listParts(businessId: string, storeId: string): Promise<PartRow[]> {
  const rows = await query<PartRow & { veh: Vehicle[] | null }>(
    `SELECT p.id, p.ref, p.name, p.category, p.brand, p.mfr_ref, p.buy_price, p.b2b_price, p.b2c_price, p.min_qty, p.location, p.supplier_id,
            COALESCE((SELECT qty FROM stock s WHERE s.part_id = p.id AND s.store_id = $2), 0)::int AS qty,
            COALESCE((SELECT sum(qty) FROM stock s WHERE s.part_id = p.id), 0)::int AS total_qty,
            (SELECT json_agg(json_build_object('make', v.make, 'model', v.model, 'engine', v.engine, 'year_from', v.year_from, 'year_to', v.year_to))
               FROM part_vehicles v WHERE v.part_id = p.id) AS veh
       FROM parts p WHERE p.business_id = $1 ORDER BY p.ref`,
    [businessId, storeId],
  );
  return rows.map(({ veh, ...r }) => ({ ...r, vehicles: (veh ?? []).map(vehicleText).join(" · ") }));
}

export const matches = (p: PartRow, q: string) => {
  const hay = [p.ref, p.name, p.brand, p.mfr_ref, p.category, p.vehicles, p.location].join(" ").toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
};
