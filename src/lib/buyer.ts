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
}

export async function searchOffers(q: string, wilaya: string, kind: "B2B" | "B2C"): Promise<Offer[]> {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return [];
  const params: unknown[] = [];
  const conds = words.map((w) => {
    params.push(`%${w.replace(/[\\%_]/g, (c) => "\\" + c)}%`);
    return `hay ILIKE $${params.length}`;
  });
  params.push(wilaya);
  const wi = params.length;
  return query<Offer>(
    `SELECT * FROM (
       SELECT p.id AS part_id, st.id AS store_id, p.ref, p.name, p.brand, p.mfr_ref, p.category,
              (${priceSql(kind)}) AS price, s.qty, st.name AS store_name, st.wilaya,
              (SELECT string_agg(concat_ws(' ', v.make, v.model, v.engine, v.year_from::text), ' · ') FROM part_vehicles v WHERE v.part_id = p.id) AS vehicles,
              concat_ws(' ', p.ref, p.name, p.brand, p.mfr_ref, p.category,
                (SELECT string_agg(concat_ws(' ', v.make, v.model, v.engine), ' ') FROM part_vehicles v WHERE v.part_id = p.id)) AS hay
         FROM stock s JOIN parts p ON p.id = s.part_id JOIN stores st ON st.id = s.store_id JOIN businesses b ON b.id = p.business_id
        WHERE s.qty > 0 AND ($${wi} = '' OR st.wilaya = $${wi})
     ) x
     WHERE price IS NOT NULL AND price > 0 AND ${conds.join(" AND ")}
     ORDER BY price ASC LIMIT 60`,
    params,
  );
}
