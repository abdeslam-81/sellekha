import type { PGlite } from "@electric-sql/pglite";
import bcrypt from "bcryptjs";

/**
 * Données de démonstration (reprises du prototype) : créées une seule fois, si la base est vide
 * et si DEMO_EMAIL / DEMO_PASSWORD sont définis dans .env.local.
 */
type P = [ref: string, cat: string, name: string, brand: string | null, mfr: string | null, buy: number | null, b2b: number | null, b2c: number | null, min: number, s1: number, s2: number, sup: "DOR" | "OK", cond: string, veh: string[][]];

const PARTS: P[] = [
  ["CLIM-0001", "Compresseur clim", "Compresseur clim Renault Clio 2", null, null, 30600, 38250, 45000, 2, 6, 0, "OK", "unknown", [["Renault", "Clio 2"]]],
  ["CLIM-0002", "Compresseur clim", "Compresseur clim Renault Clio 4", null, null, 10200, 12750, 15000, 2, 8, 4, "OK", "unknown", [["Renault", "Clio 4"]]],
  ["CLIM-0003", "Compresseur clim", "Compresseur clim Chery Yoki", null, null, 27200, 34000, 40000, 2, 0, 0, "OK", "unknown", [["Chery", "Yoki"]]],
  ["CLIM-0004", "Compresseur clim", "Compresseur clim Hyundai Tucson", null, null, 17000, 21250, 25000, 2, 1, 1, "OK", "unknown", [["Hyundai", "Tucson"]]],
  ["CLIM-0005", "Compresseur clim", "Compresseur clim Toyota Yaris", null, null, 34000, 42500, 50000, 2, 0, 3, "OK", "unknown", [["Toyota", "Yaris"]]],
  ["CLIM-0008", "Embrayage compresseur", "Embrayage magnétique compresseur clim VW", null, null, 9500, 11900, 14000, 2, 8, 0, "OK", "unknown", [["Volkswagen", ""]]],
  ["CLIM-0009", "Condenseur clim", "Condenseur climatisation NISSENS 94917", "NISSENS", "94917", 12600, 15700, 18500, 2, 4, 0, "DOR", "new", [["Mercedes-Benz", "Sprinter 3,5 t (906)", "2.1 CDI / 3.0", "2006"], ["Volkswagen", "Crafter", "2.0 TDI / 2.5 TDI", "2006", "2016"]]],
  ["CLIM-0010", "Condenseur clim", "Condenseur climatisation NRF 35849", "NRF", "35849", 11200, 14000, 16500, 2, 1, 0, "DOR", "new", [["Mercedes-Benz", "Sprinter 3,5 t (906)", "2.1 CDI / 3.0", "2006"], ["Volkswagen", "Crafter", "2.0 TDI / 2.5 TDI", "2006", "2016"]]],
  ["REF-0001", "Radiateur moteur", "Radiateur refroidissement moteur VAN WEZEL 58002230", "VAN WEZEL", "58002230", 9850, 12300, 14500, 2, 8, 0, "DOR", "new", []],
  ["REF-0002", "Radiateur moteur", "Radiateur refroidissement moteur PRASCO DA226R002", "PRASCO", "DA226R002", 6450, 8100, 9500, 4, 1, 0, "DOR", "new", []],
  ["REF-0003", "Radiateur moteur", "Radiateur refroidissement moteur NRF 54203", "NRF", "54203", 12250, 15300, 18000, 2, 0, 3, "DOR", "new", []],
  ["REF-0004", "Pompe à eau", "Pompe à eau MANDO MWP1065", "MANDO", "MWP1065", 3550, 4400, 5200, 4, 8, 0, "DOR", "new", []],
  ["REF-0005", "Pompe à eau", "Pompe à eau MANDO MWP1009", "MANDO", "MWP1009", 2400, 3000, 3500, 4, 3, 0, "DOR", "new", []],
  ["REF-0007", "Pompe à eau", "Pompe à eau GRAF PA731", "GRAF", "PA731", 2850, 3550, 4200, 4, 8, 0, "DOR", "new", []],
  ["FIL-0001", "Filtre habitacle", "Filtre air habitacle MANDO MCF041", "MANDO", "MCF041", 600, 750, 900, 4, 1, 3, "DOR", "new", []],
  ["FIL-0002", "Filtre habitacle", "Filtre air habitacle MANDO MCF034", "MANDO", "MCF034", 400, 500, 600, 4, 5, 3, "DOR", "new", []],
  ["FIL-0003", "Filtre habitacle", "Filtre air habitacle MECAFILTER ELR7228", "MECAFILTER", "ELR7228", 1000, 1250, 1450, 4, 2, 0, "DOR", "new", []],
  ["FIL-0004", "Filtre habitacle", "Filtre air habitacle MANN-FILTER CUK 30 012", "MANN-FILTER", "CUK 30 012", 3050, 3800, 4500, 4, 3, 1, "DOR", "new", []],
  ["FIL-0005", "Filtre habitacle", "Filtre air habitacle FILTRON K 1378A", "FILTRON", "K 1378A", 2600, 3250, 3800, 4, 1, 3, "DOR", "new", []],
];

// [jours avant aujourd'hui, heure, magasin 1|2, type, paiement, client, lignes [ref, qté, prix]]
type S = [number, string, 1 | 2, "B2C" | "B2B", string, string, [string, number, number][]];
const SALES: S[] = [
  [6, "09:40", 1, "B2C", "cash", "Client comptoir", [["FIL-0002", 2, 600], ["REF-0005", 1, 3500]]],
  [6, "16:10", 1, "B2B", "credit", "Garage démo Ihaddaden", [["REF-0004", 2, 4400], ["FIL-0004", 2, 3800]]],
  [5, "11:05", 2, "B2C", "cash", "Client comptoir", [["CLIM-0002", 1, 15000]]],
  [4, "10:20", 1, "B2C", "slickpay", "Client comptoir", [["CLIM-0009", 1, 18500]]],
  [3, "14:45", 1, "B2B", "cash", "Garage démo Ihaddaden", [["REF-0001", 1, 12300], ["REF-0007", 2, 3550]]],
  [2, "09:15", 1, "B2C", "cash", "Client comptoir", [["FIL-0003", 2, 1450], ["FIL-0001", 1, 900]]],
  [2, "17:30", 2, "B2B", "slickpay", "Atelier démo El Kseur", [["REF-0003", 1, 15300]]],
  [1, "12:00", 1, "B2C", "slickpay", "Client comptoir", [["CLIM-0001", 1, 45000]]],
  [0, "10:10", 1, "B2B", "cash", "Garage démo Ihaddaden", [["REF-0004", 1, 4400], ["FIL-0005", 2, 3250]]],
  [0, "08:25", 1, "B2C", "cash", "Client comptoir", [["CLIM-0008", 1, 14000]]],
];

export async function seedDemoIfEmpty(pg: PGlite) {
  const email = process.env.DEMO_EMAIL?.trim().toLowerCase();
  const pw = process.env.DEMO_PASSWORD;
  if (!email || !pw || pw.length < 8) return;
  const { rows } = await pg.query<{ n: number }>(`SELECT count(*)::int AS n FROM users`);
  if (rows[0].n > 0) return;

  await pg.transaction(async (t) => {
    const hash = await bcrypt.hash(pw, 12);
    const u = (await t.query<{ id: string }>(
      `INSERT INTO users (email, full_name, password_hash, role) VALUES ($1, 'Magasin démo', $2, 'magasin') RETURNING id`, [email, hash])).rows[0];
    await t.query(`INSERT INTO subscriptions (user_id, space, status) VALUES ($1, 'magasin', 'free')`, [u.id]);
    const b = (await t.query<{ id: string }>(
      `INSERT INTO businesses (owner_id, name, sales_mode, wilaya) VALUES ($1, 'Pièces Auto démo', 'both', 'Béjaïa') RETURNING id`, [u.id])).rows[0];
    const st1 = (await t.query<{ id: string }>(`INSERT INTO stores (business_id, code, name, wilaya) VALUES ($1, 'MAG-01', 'Magasin démo Béjaïa', 'Béjaïa') RETURNING id`, [b.id])).rows[0].id;
    const st2 = (await t.query<{ id: string }>(`INSERT INTO stores (business_id, code, name, wilaya) VALUES ($1, 'MAG-02', 'Magasin démo Sétif', 'Sétif') RETURNING id`, [b.id])).rows[0].id;
    const dor = (await t.query<{ id: string }>(`INSERT INTO suppliers (business_id, name, kind, website, lead_days) VALUES ($1, 'D''Origine', 'Distributeur en ligne', 'https://dorigine.dz', 3) RETURNING id`, [b.id])).rows[0].id;
    const ok = (await t.query<{ id: string }>(`INSERT INTO suppliers (business_id, name, kind, website, lead_days) VALUES ($1, 'Vendeurs Ouedkniss (divers)', 'Marketplace', 'https://www.ouedkniss.com', 2) RETURNING id`, [b.id])).rows[0].id;

    const ids: Record<string, { id: string; buy: number; name: string }> = {};
    for (const [ref, cat, name, brand, mfr, buy, b2b, b2c, min, s1, s2, sup, cond, veh] of PARTS) {
      const id = (await t.query<{ id: string }>(
        `INSERT INTO parts (business_id, ref, name, category, brand, mfr_ref, buy_price, b2b_price, b2c_price, min_qty, supplier_id, condition)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [b.id, ref, name, cat, brand, mfr, buy, b2b, b2c, min, sup === "DOR" ? dor : ok, cond])).rows[0].id;
      ids[ref] = { id, buy: buy ?? 0, name };
      await t.query(`INSERT INTO stock (part_id, store_id, qty) VALUES ($1,$2,$3), ($1,$4,$5)`, [id, st1, s1, st2, s2]);
      for (const [make, model, engine, from, to] of veh) {
        await t.query(`INSERT INTO part_vehicles (part_id, make, model, engine, year_from, year_to) VALUES ($1,$2,$3,$4,$5,$6)`,
          [id, make || null, model || null, engine || null, from ? Number(from) : null, to ? Number(to) : null]);
      }
    }

    let n = 0;
    for (const [ago, hm, st, kind, pay, cust, lines] of SALES) {
      const d = new Date(); d.setDate(d.getDate() - ago);
      const [h, m] = hm.split(":").map(Number); d.setHours(h, m, 0, 0);
      const store = st === 1 ? st1 : st2;
      const total = lines.reduce((a, [, q, pu]) => a + q * pu, 0);
      const margin = lines.reduce((a, [r, q, pu]) => a + q * (pu - ids[r].buy), 0);
      n++;
      const num = `V-${d.toISOString().slice(2, 10).replace(/-/g, "")}-${String(n).padStart(3, "0")}`;
      const sid = (await t.query<{ id: string }>(
        `INSERT INTO sales (business_id, store_id, number, kind, payment, customer, total, margin, user_id, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [b.id, store, num, kind, pay, cust, total, margin, u.id, d])).rows[0].id;
      for (const [r, q, pu] of lines) {
        await t.query(`INSERT INTO sale_lines (sale_id, part_id, ref, name, qty, unit_price, buy_price) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [sid, ids[r].id, r, ids[r].name, q, pu, ids[r].buy]);
        await t.query(`INSERT INTO movements (business_id, part_id, store_id, kind, qty, unit_price, note, user_id, created_at) VALUES ($1,$2,$3,'sale',$4,$5,$6,$7,$8)`,
          [b.id, ids[r].id, store, -q, pu, num, u.id, d]);
      }
    }
  });
}
