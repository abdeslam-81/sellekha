import "server-only";
import { requireUser, type User } from "./auth";
import { one, query } from "./db";
import type { Locale } from "./i18n";

export interface Buyer { user: User; kind: "B2B" | "B2C"; canOrder: boolean; expired: boolean; daysLeft: number | null }

/** Acheteur : mécanicien (prix pro B2B) ou client (prix public B2C). Essai de 3 mois puis abonnement. */
export async function getBuyer(locale: Locale): Promise<Buyer> {
  const user = await requireUser(locale, ["pro", "client"]);
  const a = await spaceAccess(user);
  return { user, kind: user.role === "client" ? "B2C" : "B2B", canOrder: a.active, expired: a.expired, daysLeft: a.daysLeft };
}

/**
 * Tant que le paiement Slick Pay n'est pas branché, la fin de l'essai n'est pas bloquante :
 * on affiche seulement un bandeau. Passer à true quand l'abonnement pourra être payé en ligne.
 */
const PAYMENT_ENFORCED = false;

/** Accès à un espace payant : essai de 3 mois, abonnement payé, ou gratuit. */
export async function spaceAccess(user: User): Promise<{ active: boolean; expired: boolean; daysLeft: number | null }> {
  const sub = await one<{ status: string; trial_ends_at: string | null; paid_until: string | null }>(
    `SELECT status, trial_ends_at, paid_until FROM subscriptions WHERE user_id = $1 AND space = $2`, [user.id, user.role]);
  const now = Date.now();
  const paid = !!sub?.paid_until && new Date(sub.paid_until).getTime() > now;
  const trialEnd = sub?.trial_ends_at ? new Date(sub.trial_ends_at).getTime() : null;
  const inTrial = sub?.status === "trial" && trialEnd != null && trialEnd > now;
  const ok = user.role === "admin" || paid || inTrial || sub?.status === "free";
  return {
    active: ok || !PAYMENT_ENFORCED,
    expired: !ok,
    daysLeft: inTrial && !paid ? Math.ceil((trialEnd! - now) / 86400_000) : null,
  };
}

/** Prix visible pour l'acheteur, selon ce que le magasin accepte de vendre (B2C, B2B ou les deux). */
export const priceSql = (kind: "B2B" | "B2C") =>
  kind === "B2B"
    ? `CASE WHEN b.sales_mode IN ('b2b','both') THEN p.b2b_price END`
    : `CASE WHEN b.sales_mode IN ('b2c','both') THEN p.b2c_price END`;

export interface Offer {
  part_id: string; store_id: string; ref: string; name: string; brand: string | null; mfr_ref: string | null; category: string | null;
  price: number; qty: number; store_name: string; wilaya: string | null; vehicles: string | null;
  rating: number | null; reviews: number; sponsored: boolean;
}

export interface SearchFilters {
  q?: string;                       // texte libre : pièce, référence, n° de série fabricant
  make?: string; model?: string; engine?: string; year?: number | null;  // recherche par véhicule
  wilaya: string;
  kind: "B2B" | "B2C";
}

const like = (w: string) => `%${w.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

/**
 * Recherche dans le stock de tous les magasins.
 * Classement : d'abord la note du magasin (avis clients), puis les magasins sponsorisés, puis le prix.
 */
export async function searchOffers(f: SearchFilters): Promise<Offer[]> {
  const words = (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  const veh = !!(f.make || f.model || f.engine || f.year);
  if (!words.length && !veh) return [];
  const params: unknown[] = [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  const conds = words.map((w) => `hay ILIKE ${p(like(w))}`);
  if (veh) {
    const v: string[] = [];
    if (f.make) v.push(`v.make ILIKE ${p(like(f.make))}`);
    if (f.model) v.push(`v.model ILIKE ${p(like(f.model))}`);
    if (f.engine) v.push(`v.engine ILIKE ${p(like(f.engine))}`);
    if (f.year) { const y = p(f.year); v.push(`(v.year_from IS NULL OR v.year_from <= ${y}) AND (v.year_to IS NULL OR v.year_to >= ${y})`); }
    conds.push(`EXISTS (SELECT 1 FROM part_vehicles v WHERE v.part_id = x.part_id AND ${v.join(" AND ")})`);
  }
  const wi = p(f.wilaya);
  return query<Offer>(
    `SELECT x.*, r.avg::float AS rating, COALESCE(r.n, 0)::int AS reviews FROM (
       SELECT p.id AS part_id, st.id AS store_id, p.ref, p.name, p.brand, p.mfr_ref, p.category,
              (${priceSql(f.kind)}) AS price, s.qty, st.name AS store_name, st.wilaya,
              COALESCE(st.sponsored_until > now(), false) AS sponsored,
              (SELECT string_agg(concat_ws(' ', v.make, v.model, v.engine,
                        CASE WHEN v.year_from IS NOT NULL THEN concat(v.year_from, '–', COALESCE(v.year_to::text, '')) END), ' · ')
                 FROM part_vehicles v WHERE v.part_id = p.id) AS vehicles,
              concat_ws(' ', p.ref, p.name, p.brand, p.mfr_ref, p.category,
                (SELECT string_agg(concat_ws(' ', v.make, v.model, v.engine), ' ') FROM part_vehicles v WHERE v.part_id = p.id)) AS hay
         FROM stock s JOIN parts p ON p.id = s.part_id JOIN stores st ON st.id = s.store_id JOIN businesses b ON b.id = p.business_id
        WHERE s.qty > 0 AND (${wi} = '' OR st.wilaya = ${wi})
     ) x
     LEFT JOIN (SELECT store_id, avg(rating)::numeric(3,2) AS avg, count(*) AS n FROM reviews WHERE store_id IS NOT NULL GROUP BY store_id) r ON r.store_id = x.store_id
     WHERE x.price IS NOT NULL AND x.price > 0 ${conds.length ? "AND " + conds.join(" AND ") : ""}
     ORDER BY r.avg DESC NULLS LAST, x.sponsored DESC, x.price ASC LIMIT 80`,
    params,
  );
}

/** Marques et modèles connus (pour aider la saisie de la recherche par véhicule). */
export const vehicleCatalog = () =>
  query<{ make: string; models: string[] }>(
    `SELECT make, array_agg(DISTINCT model ORDER BY model) FILTER (WHERE model IS NOT NULL) AS models
       FROM part_vehicles WHERE make IS NOT NULL GROUP BY make ORDER BY make`);
