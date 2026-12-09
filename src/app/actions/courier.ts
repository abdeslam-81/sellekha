"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { spaceAccess } from "@/lib/buyer";
import { tx } from "@/lib/db";
import { isLocale, type Locale } from "@/lib/i18n";

const loc = (f: FormData): Locale => { const l = f.get("locale"); return isLocale(l) ? l : "fr"; };

/** Livreur : prendre une course, signaler la récupération au magasin, puis la livraison. */
export async function courierAction(f: FormData) {
  const locale = loc(f);
  const user = await requireUser(locale, ["livreur"]);
  const back = `/${locale}/livraisons`;
  const id = String(f.get("id") ?? "");
  const act = String(f.get("act") ?? "");
  if (!z.uuid().safeParse(id).success || !["take", "pickup", "deliver"].includes(act)) redirect(`${back}?err=invalid`);
  if (!(await spaceAccess(user)).active) redirect(`${back}?err=expired`);

  const ok = await tx(async (q) => {
    if (act === "take") {
      // Une seule personne peut prendre la course : la condition courier_id IS NULL évite les doublons.
      const r = await q.query(
        `UPDATE orders SET courier_id = $1, courier_status = 'assigned', updated_at = now()
          WHERE id = $2 AND delivery = 'delivery' AND status IN ('accepted','ready') AND courier_id IS NULL RETURNING id`, [user.id, id]);
      return r.rows.length > 0;
    }
    if (act === "pickup") {
      const r = await q.query(
        `UPDATE orders SET courier_status = 'picked_up', picked_up_at = now(), updated_at = now()
          WHERE id = $1 AND courier_id = $2 AND courier_status = 'assigned' AND status IN ('accepted','ready') RETURNING id`, [id, user.id]);
      return r.rows.length > 0;
    }
    const r = await q.query(
      `UPDATE orders SET courier_status = 'delivered', status = 'delivered', delivered_at = now(), updated_at = now()
        WHERE id = $1 AND courier_id = $2 AND courier_status = 'picked_up' RETURNING id`, [id, user.id]);
    return r.rows.length > 0;
  });
  revalidatePath(`/${locale}`, "layout");
  redirect(ok ? `${back}?ok=1` : `${back}?err=${act === "take" ? "taken" : "invalid"}`);
}
