"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { one, query, tx, type Queryable } from "@/lib/db";
import { isLocale, type Locale } from "@/lib/i18n";
import { getShop, setCurrentStore } from "@/lib/shop";

/* Toutes les actions vérifient la session et le rôle (getShop), puis limitent chaque requête
   à l'entreprise de l'utilisateur : un magasin ne peut jamais lire ou modifier les données d'un autre. */

const loc = (f: FormData): Locale => { const l = f.get("locale"); return isLocale(l) ? l : "fr"; };
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const int = (v: string) => { if (!v) return null; const n = Math.round(Number(v.replace(/\s/g, "").replace(",", "."))); return Number.isFinite(n) && n >= 0 ? n : NaN; };
const uuid = z.uuid();
const back = (url: string, k: "ok" | "err", v: string) => redirect(`${url}${url.includes("?") ? "&" : "?"}${k}=${v}`);

export async function switchStore(f: FormData) {
  const locale = loc(f);
  const { stores } = await getShop(locale);
  const id = str(f, "store", 60);
  if (stores.some((s) => s.id === id)) await setCurrentStore(id);
  revalidatePath(`/${locale}/magasin`, "layout");
}

/* ---------- Pièces ---------- */
export async function savePart(f: FormData) {
  const locale = loc(f);
  const { business } = await getShop(locale);
  const id = str(f, "id", 60);
  const base = `/${locale}/magasin/stock/${id || "nouveau"}`;
  const ref = str(f, "ref", 40).toUpperCase().replace(/[^A-Z0-9._-]+/g, "-");
  const name = str(f, "name", 200);
  const prices = { buy: int(str(f, "buy_price")), b2b: int(str(f, "b2b_price")), b2c: int(str(f, "b2c_price")), min: int(str(f, "min_qty")) };
  if (!id && !ref) back(base, "err", "errRef");
  if (!name) back(base, "err", "errName");
  if (Object.values(prices).some((v) => Number.isNaN(v))) back(base, "err", "invalid");
  const supplier = str(f, "supplier_id", 60);
  if (supplier && !(await one(`SELECT 1 FROM suppliers WHERE id = $1 AND business_id = $2`, [supplier, business.id]))) back(base, "err", "invalid");
  const condition = ["new", "used", "refurb", "unknown"].includes(str(f, "condition")) ? str(f, "condition") : "unknown";
  const vehicles = str(f, "vehicles", 4000).split(/\r?\n/).map((l) => l.split(";").map((x) => x.trim())).filter((p) => p.some(Boolean)).slice(0, 50)
    .map(([make, model, engine, years]) => {
      const [a, b] = (years || "").split(/[-–\/ ]+/).map((y) => parseInt(y, 10));
      return { make: make || null, model: model || null, engine: engine || null, from: a > 1900 && a < 2100 ? a : null, to: b > 1900 && b < 2100 ? b : null };
    });
  const vals = [name, str(f, "category", 80) || null, str(f, "brand", 80) || null, str(f, "mfr_ref", 80) || null, prices.buy, prices.b2b, prices.b2c, prices.min ?? 0, supplier || null, condition, str(f, "location", 40) || null];

  let partId = id;
  if (id) {
    if (!uuid.safeParse(id).success) back(`/${locale}/magasin/stock`, "err", "invalid");
    const r = await tx(async (q) => {
      const u = await q.query(`UPDATE parts SET name=$1, category=$2, brand=$3, mfr_ref=$4, buy_price=$5, b2b_price=$6, b2c_price=$7, min_qty=$8, supplier_id=$9, condition=$10, location=$11, updated_at=now()
                               WHERE id=$12 AND business_id=$13 RETURNING id`, [...vals, id, business.id]);
      if (!u.rows.length) return false;
      await writeVehicles(q, id, vehicles);
      return true;
    });
    if (!r) back(`/${locale}/magasin/stock`, "err", "invalid");
  } else {
    if (await one(`SELECT 1 FROM parts WHERE business_id=$1 AND ref=$2`, [business.id, ref])) back(base, "err", "errRefTaken");
    partId = await tx(async (q) => {
      const p = (await q.query<{ id: string }>(`INSERT INTO parts (name, category, brand, mfr_ref, buy_price, b2b_price, b2c_price, min_qty, supplier_id, condition, location, business_id, ref)
                                              VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`, [...vals, business.id, ref])).rows[0];
      await writeVehicles(q, p.id, vehicles);
      return p.id;
    });
  }
  revalidatePath(`/${locale}/magasin`, "layout");
  redirect(`/${locale}/magasin/stock/${partId}?ok=saved`);
}

async function writeVehicles(q: Queryable, partId: string, vs: { make: string | null; model: string | null; engine: string | null; from: number | null; to: number | null }[]) {
  await q.query(`DELETE FROM part_vehicles WHERE part_id = $1`, [partId]);
  for (const v of vs) await q.query(`INSERT INTO part_vehicles (part_id, make, model, engine, year_from, year_to) VALUES ($1,$2,$3,$4,$5,$6)`, [partId, v.make, v.model, v.engine, v.from, v.to]);
}

export async function deletePart(f: FormData) {
  const locale = loc(f);
  const { business } = await getShop(locale);
  const id = str(f, "id", 60);
  if (f.get("confirm") !== "on") back(`/${locale}/magasin/stock/${id}`, "err", "confirm");
  if (uuid.safeParse(id).success) await query(`DELETE FROM parts WHERE id = $1 AND business_id = $2`, [id, business.id]);
  revalidatePath(`/${locale}/magasin`, "layout");
  redirect(`/${locale}/magasin/stock?ok=deleted`);
}

/* ---------- Mouvements ---------- */
export async function addMovement(f: FormData) {
  const locale = loc(f);
  const { business, store, stores, user } = await getShop(locale);
  const ret = str(f, "return", 200).startsWith(`/${locale}/magasin`) ? str(f, "return", 200) : `/${locale}/magasin/mouvements`;
  const kind = str(f, "kind");
  const partId = str(f, "part_id", 60);
  const qty = int(str(f, "qty"));
  const price = int(str(f, "unit_price"));
  const to = str(f, "to_store", 60);
  if (!["in", "out", "transfer", "count"].includes(kind)) back(ret, "err", "invalid");
  if (!uuid.safeParse(partId).success) back(ret, "err", "errPart");
  if (qty == null || Number.isNaN(qty) || (qty === 0 && kind !== "count") || qty > 100000) back(ret, "err", "errQty");
  if (Number.isNaN(price)) back(ret, "err", "invalid");
  if (kind === "transfer" && (!stores.some((s) => s.id === to) || to === store.id)) back(ret, "err", "errStore");

  const res = await tx(async (q) => {
    const p = (await q.query<{ id: string }>(`SELECT id FROM parts WHERE id = $1 AND business_id = $2`, [partId, business.id])).rows[0];
    if (!p) return { err: "errPart" };
    const have = (await q.query<{ qty: number }>(`SELECT qty FROM stock WHERE part_id = $1 AND store_id = $2`, [partId, store.id])).rows[0]?.qty ?? 0;
    const delta = kind === "in" ? qty! : kind === "count" ? qty! - have : -qty!;
    if (have + delta < 0) return { err: "errStock", n: have };
    await q.query(`INSERT INTO stock (part_id, store_id, qty) VALUES ($1,$2,$3) ON CONFLICT (part_id, store_id) DO UPDATE SET qty = $3`, [partId, store.id, have + delta]);
    if (kind === "transfer") await q.query(`INSERT INTO stock (part_id, store_id, qty) VALUES ($1,$2,$3) ON CONFLICT (part_id, store_id) DO UPDATE SET qty = stock.qty + $3`, [partId, to, qty]);
    if (kind === "in" && price) await q.query(`UPDATE parts SET buy_price = $1, updated_at = now() WHERE id = $2`, [price, partId]);
    await q.query(`INSERT INTO movements (business_id, part_id, store_id, kind, qty, to_store_id, unit_price, note, user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [business.id, partId, store.id, kind, delta, kind === "transfer" ? to : null, kind === "in" ? price : null, str(f, "note", 200) || null, user.id]);
    return { err: null as string | null, n: 0 };
  });
  if (res.err) back(ret, "err", res.err === "errStock" ? `errStock&n=${res.n}` : res.err);
  revalidatePath(`/${locale}/magasin`, "layout");
  back(ret, "ok", "moved");
}

/* ---------- Caisse ---------- */
export interface SaleState { error?: string; ref?: string; sale?: { number: string; total: number; customer: string; kind: string; payment: string; date: string; lines: { ref: string; name: string; qty: number; unit_price: number }[] } }

const SaleSchema = z.object({
  kind: z.enum(["B2C", "B2B"]),
  payment: z.enum(["cash", "slickpay", "transfer", "credit"]),
  customer: z.string().trim().max(120),
  phone: z.string().trim().max(30),
  lines: z.array(z.object({ part_id: z.uuid(), qty: z.number().int().positive().max(10000), unit_price: z.number().int().min(0).max(100_000_000) })).max(100),
});

export async function recordSale(_: SaleState, f: FormData): Promise<SaleState> {
  const locale = loc(f);
  const { business, store, user } = await getShop(locale);
  let data: z.infer<typeof SaleSchema>;
  try {
    data = SaleSchema.parse({ kind: str(f, "kind"), payment: str(f, "payment"), customer: str(f, "customer", 120), phone: str(f, "phone", 30), lines: JSON.parse(String(f.get("lines") || "[]")) });
  } catch { return { error: "invalid" }; }
  if (!data.lines.length) return { error: "errEmpty" };
  if (data.lines.some((l) => !l.unit_price)) return { error: "errPrice" };

  return tx(async (q): Promise<SaleState> => {
    const lines: { part_id: string; ref: string; name: string; qty: number; unit_price: number; buy: number }[] = [];
    for (const l of data.lines) {
      const p = (await q.query<{ ref: string; name: string; buy_price: number | null; qty: number | null }>(
        `SELECT p.ref, p.name, p.buy_price, s.qty FROM parts p LEFT JOIN stock s ON s.part_id = p.id AND s.store_id = $3 WHERE p.id = $1 AND p.business_id = $2`,
        [l.part_id, business.id, store.id])).rows[0];
      if (!p) return { error: "invalid" };
      const already = lines.filter((x) => x.part_id === l.part_id).reduce((a, x) => a + x.qty, 0);
      if ((p.qty ?? 0) < l.qty + already) return { error: "errStock", ref: p.ref };
      lines.push({ part_id: l.part_id, ref: p.ref, name: p.name, qty: l.qty, unit_price: l.unit_price, buy: p.buy_price ?? 0 });
    }
    const total = lines.reduce((a, l) => a + l.qty * l.unit_price, 0);
    const margin = lines.reduce((a, l) => a + l.qty * (l.unit_price - l.buy), 0);
    const now = new Date();
    const day = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const n = (await q.query<{ n: number }>(`SELECT COALESCE(max(substring(number from '[0-9]+$')::int), 0)::int AS n FROM sales WHERE business_id = $1 AND number LIKE $2`, [business.id, `V-${day}-%`])).rows[0].n + 1;
    const number = `V-${day}-${String(n).padStart(3, "0")}`;
    const customer = data.customer || (data.kind === "B2B" ? "Client pro" : "Client comptoir");
    const sale = (await q.query<{ id: string; created_at: string }>(
      `INSERT INTO sales (business_id, store_id, number, kind, payment, customer, phone, total, margin, user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, created_at`,
      [business.id, store.id, number, data.kind, data.payment, customer, data.phone || null, total, margin, user.id])).rows[0];
    for (const l of lines) {
      await q.query(`INSERT INTO sale_lines (sale_id, part_id, ref, name, qty, unit_price, buy_price) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [sale.id, l.part_id, l.ref, l.name, l.qty, l.unit_price, l.buy]);
      await q.query(`UPDATE stock SET qty = qty - $1 WHERE part_id = $2 AND store_id = $3`, [l.qty, l.part_id, store.id]);
      await q.query(`INSERT INTO movements (business_id, part_id, store_id, kind, qty, unit_price, note, user_id) VALUES ($1,$2,$3,'sale',$4,$5,$6,$7)`,
        [business.id, l.part_id, store.id, -l.qty, l.unit_price, number, user.id]);
    }
    revalidatePath(`/${locale}/magasin`, "layout");
    return { sale: { number, total, customer, kind: data.kind, payment: data.payment, date: new Date(sale.created_at).toISOString(), lines: lines.map(({ ref, name, qty, unit_price }) => ({ ref, name, qty, unit_price })) } };
  });
}

/* ---------- Fournisseurs ---------- */
export async function saveSupplier(f: FormData) {
  const locale = loc(f);
  const { business } = await getShop(locale);
  const ret = `/${locale}/magasin/fournisseurs`;
  const id = str(f, "id", 60);
  const name = str(f, "name", 120);
  if (!name) back(ret, "err", "errName");
  const site = str(f, "website", 200);
  const lead = int(str(f, "lead_days"));
  if (Number.isNaN(lead) || (site && !/^https:\/\/[^\s]+$/.test(site))) back(ret, "err", "invalid");
  const vals = [name, str(f, "kind", 60) || null, str(f, "city", 60) || null, str(f, "phone", 30) || null, site || null, lead];
  if (id) {
    if (!uuid.safeParse(id).success) back(ret, "err", "invalid");
    await query(`UPDATE suppliers SET name=$1, kind=$2, city=$3, phone=$4, website=$5, lead_days=$6 WHERE id=$7 AND business_id=$8`, [...vals, id, business.id]);
  } else {
    await query(`INSERT INTO suppliers (name, kind, city, phone, website, lead_days, business_id) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [...vals, business.id]);
  }
  revalidatePath(`/${locale}/magasin`, "layout");
  back(ret, "ok", "saved");
}

/* ---------- Magasins ---------- */
export async function saveStore(f: FormData) {
  const locale = loc(f);
  const { business, stores } = await getShop(locale);
  const ret = `/${locale}/magasin/magasins`;
  const id = str(f, "id", 60);
  const name = str(f, "name", 120);
  if (!name) back(ret, "err", "errName");
  const vals = [name, str(f, "wilaya", 60) || null, str(f, "commune", 60) || null, str(f, "phone", 30) || null];
  if (id) {
    if (!uuid.safeParse(id).success) back(ret, "err", "invalid");
    await query(`UPDATE stores SET name=$1, wilaya=$2, commune=$3, phone=$4 WHERE id=$5 AND business_id=$6`, [...vals, id, business.id]);
  } else {
    if (stores.length >= 50) back(ret, "err", "invalid");
    let i = stores.length + 1;
    const codes = new Set(stores.map((s) => s.code));
    while (codes.has(`MAG-${String(i).padStart(2, "0")}`)) i++;
    await query(`INSERT INTO stores (name, wilaya, commune, phone, business_id, code) VALUES ($1,$2,$3,$4,$5,$6)`, [...vals, business.id, `MAG-${String(i).padStart(2, "0")}`]);
  }
  revalidatePath(`/${locale}/magasin`, "layout");
  back(ret, "ok", "saved");
}

export async function selectStore(f: FormData) {
  await switchStore(f);
  redirect(`/${loc(f)}/magasin`);
}
