"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getBuyer, priceSql } from "@/lib/buyer";
import { tx } from "@/lib/db";
import { isLocale, type Locale } from "@/lib/i18n";
import { getShop } from "@/lib/shop";

const loc = (f: FormData): Locale => { const l = f.get("locale"); return isLocale(l) ? l : "fr"; };
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

export interface OrderState { error?: string; ref?: string; number?: string; storeId?: string }

const OrderSchema = z.object({
  store_id: z.uuid(),
  delivery: z.enum(["pickup", "delivery"]),
  address: z.string().trim().max(300),
  phone: z.string().trim().max(30),
  note: z.string().trim().max(300),
  service: z.enum(["none", "install_home", "install_workshop"]),
  mechanic_id: z.union([z.uuid(), z.literal("")]),
  appointment: z.string().max(20),
  lines: z.array(z.object({ part_id: z.uuid(), qty: z.number().int().positive().max(1000) })).min(1).max(50),
});

/** Le mécanicien / client envoie une commande à UN magasin. Les prix sont relus en base (jamais ceux du navigateur). */
export async function placeOrder(_: OrderState, f: FormData): Promise<OrderState> {
  const locale = loc(f);
  const buyer = await getBuyer(locale);
  if (!buyer.canOrder) return { error: "errExpired" };
  let d: z.infer<typeof OrderSchema>;
  try {
    d = OrderSchema.parse({ store_id: str(f, "store_id", 60), delivery: str(f, "delivery"), address: str(f, "address", 300), phone: str(f, "phone", 30), note: str(f, "note", 300), service: str(f, "service", 20) || "none", mechanic_id: str(f, "mechanic_id", 60), appointment: str(f, "appointment", 20), lines: JSON.parse(String(f.get("lines") || "[]")) });
  } catch { return { error: "invalid", storeId: str(f, "store_id", 60) }; }
  if (!/^[0-9+ ]{6,30}$/.test(d.phone)) return { error: "errPhone", storeId: d.store_id };
  // Montage : réservé aux clients particuliers, avec un mécanicien choisi et une date de rendez-vous dans le futur.
  let appointment: Date | null = null;
  if (d.service !== "none") {
    appointment = new Date(d.appointment);
    if (buyer.user.role !== "client" || !d.mechanic_id || Number.isNaN(appointment.getTime()) || appointment.getTime() < Date.now() || d.delivery !== "delivery") {
      return { error: "errMech", storeId: d.store_id };
    }
  }
  if (d.delivery === "delivery" && d.service !== "install_workshop" && d.address.length < 5) return { error: "errAddress", storeId: d.store_id };

  return tx(async (q): Promise<OrderState> => {
    let address = d.delivery === "delivery" ? d.address : null;
    if (d.service !== "none") {
      const m = (await q.query<{ workshop_address: string | null; workshop_name: string | null; mobile: boolean; full_name: string }>(
        `SELECT p.workshop_address, p.workshop_name, COALESCE(p.mobile, false) AS mobile, u.full_name
           FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = $1 AND u.role = 'pro'`, [d.mechanic_id])).rows[0];
      if (!m || (d.service === "install_home" && !m.mobile)) return { error: "errMech", storeId: d.store_id };
      // Montage à l'atelier : la pièce est livrée directement chez le mécanicien.
      if (d.service === "install_workshop") address = [m.workshop_name ?? m.full_name, m.workshop_address].filter(Boolean).join(" · ");
    }
    const lines: { part_id: string; ref: string; name: string; qty: number; price: number; business_id: string }[] = [];
    for (const l of d.lines) {
      const p = (await q.query<{ ref: string; name: string; price: number | null; qty: number; business_id: string }>(
        `SELECT p.ref, p.name, (${priceSql(buyer.kind)}) AS price, s.qty, p.business_id
           FROM stock s JOIN parts p ON p.id = s.part_id JOIN businesses b ON b.id = p.business_id
          WHERE s.part_id = $1 AND s.store_id = $2`, [l.part_id, d.store_id])).rows[0];
      if (!p || !p.price) return { error: "errGone", storeId: d.store_id };
      if (p.qty < l.qty) return { error: "errStock", ref: p.ref, storeId: d.store_id };
      lines.push({ part_id: l.part_id, ref: p.ref, name: p.name, qty: l.qty, price: p.price, business_id: p.business_id });
    }
    const total = lines.reduce((a, l) => a + l.qty * l.price, 0);
    const now = new Date();
    const number = `C-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const o = (await q.query<{ id: string }>(
      `INSERT INTO orders (number, buyer_id, business_id, store_id, kind, delivery, address, phone, note, total, service, mechanic_id, mechanic_status, appointment_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
      [number, buyer.user.id, lines[0].business_id, d.store_id, buyer.kind, d.delivery, address, d.phone, d.note || null, total,
        d.service, d.service !== "none" ? d.mechanic_id : null, d.service !== "none" ? "requested" : null, appointment])).rows[0];
    for (const l of lines) {
      await q.query(`INSERT INTO order_lines (order_id, part_id, ref, name, qty, unit_price) VALUES ($1,$2,$3,$4,$5,$6)`, [o.id, l.part_id, l.ref, l.name, l.qty, l.price]);
    }
    revalidatePath(`/${locale}`, "layout");
    return { number, storeId: d.store_id };
  });
}

export async function cancelOrder(f: FormData) {
  const locale = loc(f);
  const { user } = await getBuyer(locale);
  const id = str(f, "id", 60);
  if (z.uuid().safeParse(id).success) {
    await tx((q) => q.query(`UPDATE orders SET status = 'cancelled', updated_at = now() WHERE id = $1 AND buyer_id = $2 AND status = 'pending'`, [id, user.id]));
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/pieces/commandes`);
}

const NEXT: Record<string, { from: string[]; to: string }> = {
  accept: { from: ["pending"], to: "accepted" },
  refuse: { from: ["pending"], to: "refused" },
  ready: { from: ["accepted"], to: "ready" },
  delivered: { from: ["accepted", "ready"], to: "delivered" },
};

/** Côté magasin : accepter (retire le stock et crée la vente), refuser, marquer prête ou livrée. */
export async function updateOrder(f: FormData) {
  const locale = loc(f);
  const { business, user } = await getShop(locale);
  const back = `/${locale}/magasin/commandes`;
  const id = str(f, "id", 60);
  const act = NEXT[str(f, "act", 20)];
  if (!act || !z.uuid().safeParse(id).success) redirect(`${back}?err=invalid`);

  const res = await tx(async (q) => {
    const o = (await q.query<{ id: string; status: string; store_id: string; kind: string; number: string; phone: string; total: number; buyer: string; courier_id: string | null }>(
      `SELECT o.id, o.status, o.courier_id, o.store_id, o.kind, o.number, o.phone, o.total, COALESCE(u.company, u.full_name) AS buyer
         FROM orders o JOIN users u ON u.id = o.buyer_id WHERE o.id = $1 AND o.business_id = $2`, [id, business.id])).rows[0];
    if (!o || !act.from.includes(o.status)) return "invalid";
    if (act.to === "delivered" && o.courier_id) return "invalid"; // c'est le livreur qui confirme la livraison
    if (act.to === "accepted") {
      const lines = (await q.query<{ part_id: string | null; ref: string; name: string; qty: number; unit_price: number }>(
        `SELECT part_id, ref, name, qty, unit_price FROM order_lines WHERE order_id = $1`, [o.id])).rows;
      let margin = 0;
      const buys: number[] = [];
      for (const l of lines) {
        const s = l.part_id ? (await q.query<{ qty: number; buy: number | null }>(
          `SELECT s.qty, p.buy_price AS buy FROM stock s JOIN parts p ON p.id = s.part_id WHERE s.part_id = $1 AND s.store_id = $2`, [l.part_id, o.store_id])).rows[0] : undefined;
        if (!s || s.qty < l.qty) return `errStock&ref=${encodeURIComponent(l.ref)}`;
        buys.push(s.buy ?? 0);
        margin += l.qty * (l.unit_price - (s.buy ?? 0));
      }
      const sale = (await q.query<{ id: string }>(
        `INSERT INTO sales (business_id, store_id, number, kind, payment, customer, phone, total, margin, user_id, order_id) VALUES ($1,$2,$3,$4,'cash',$5,$6,$7,$8,$9,$10) RETURNING id`,
        [business.id, o.store_id, o.number, o.kind, o.buyer, o.phone, o.total, margin, user.id, o.id])).rows[0];
      for (const [i, l] of lines.entries()) {
        await q.query(`INSERT INTO sale_lines (sale_id, part_id, ref, name, qty, unit_price, buy_price) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [sale.id, l.part_id, l.ref, l.name, l.qty, l.unit_price, buys[i]]);
        await q.query(`UPDATE stock SET qty = qty - $1 WHERE part_id = $2 AND store_id = $3`, [l.qty, l.part_id, o.store_id]);
        await q.query(`INSERT INTO movements (business_id, part_id, store_id, kind, qty, unit_price, note, user_id) VALUES ($1,$2,$3,'sale',$4,$5,$6,$7)`,
          [business.id, l.part_id, o.store_id, -l.qty, l.unit_price, o.number, user.id]);
      }
      await q.query(`UPDATE orders SET status = 'accepted', sale_id = $1, updated_at = now() WHERE id = $2`, [sale.id, o.id]);
    } else {
      await q.query(`UPDATE orders SET status = $1, store_note = COALESCE(NULLIF($2, ''), store_note), updated_at = now() WHERE id = $3`, [act.to, str(f, "store_note", 200), o.id]);
    }
    return null;
  });
  revalidatePath(`/${locale}`, "layout");
  redirect(res ? `${back}?err=${res}` : `${back}?ok=saved`);
}

/** Mécanicien : accepter, refuser ou terminer une demande de montage. */
export async function mechanicAction(f: FormData) {
  const locale = loc(f);
  const { user } = await getBuyer(locale);
  const back = `/${locale}/pieces/montages`;
  const id = str(f, "id", 60), act = str(f, "act", 20);
  const MOVES: Record<string, { from: string; to: string }> = { accept: { from: "requested", to: "accepted" }, decline: { from: "requested", to: "declined" }, done: { from: "accepted", to: "done" } };
  const m = MOVES[act];
  if (user.role !== "pro" || !m || !z.uuid().safeParse(id).success) redirect(`${back}?err=1`);
  const ok = await tx(async (q) => (await q.query(
    `UPDATE orders SET mechanic_status = $3, updated_at = now() WHERE id = $1 AND mechanic_id = $2 AND mechanic_status = $4 RETURNING id`,
    [id, user.id, m!.to, m!.from])).rows.length > 0);
  revalidatePath(`/${locale}`, "layout");
  redirect(ok ? `${back}?ok=1` : `${back}?err=1`);
}