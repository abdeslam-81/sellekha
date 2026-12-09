"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { one, query, tx } from "@/lib/db";
import { prepareUpload } from "@/lib/files";
import { isLocale, type Locale } from "@/lib/i18n";
import { CAR_BRANDS, LANGS, MAX_PHOTOS, SPECIALTIES, VEHICLES } from "@/lib/profile";
import { WILAYAS } from "@/lib/wilayas";

const loc = (f: FormData): Locale => { const l = f.get("locale"); return isLocale(l) ? l : "fr"; };
const s = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const int = (f: FormData, k: string) => { const v = String(f.get(k) ?? "").trim(); return v === "" ? null : Number.parseInt(v, 10); };
const pick = <T extends string>(f: FormData, k: string, allowed: readonly T[]) => [...new Set(f.getAll(k).map(String))].filter((x): x is T => (allowed as readonly string[]).includes(x));
const isUuid = (v: unknown) => z.uuid().safeParse(v).success;

const PROFILE_ROLES = ["pro", "livreur"] as const;
const back = (locale: Locale, q: string, hash = "") => `/${locale}/profil?${q}${hash}`;
const done = (locale: Locale, q: string, hash = ""): never => {
  revalidatePath(`/${locale}`, "layout");
  redirect(back(locale, q, hash));
};

const Base = z.object({
  full_name: z.string().min(2).max(80),
  phone: z.string().regex(/^[0-9+ ]{6,20}$/).nullable(),
  wilaya: z.string().nullable(),
  commune: z.string().max(80).nullable(),
  birth_year: z.number().int().min(1940).max(2015).nullable(),
  experience_years: z.number().int().min(0).max(60).nullable(),
  headline: z.string().max(90).nullable(),
  bio: z.string().max(1500).nullable(),
});

/** Enregistre les informations du profil (mécanicien ou livreur). */
export async function saveProfile(f: FormData) {
  const locale = loc(f);
  const user = await requireUser(locale, [...PROFILE_ROLES]);
  const parsed = Base.safeParse({
    full_name: s(f, "full_name", 80) ?? "", phone: s(f, "phone", 20), wilaya: s(f, "wilaya", 60), commune: s(f, "commune", 80),
    birth_year: int(f, "birth_year"), experience_years: int(f, "experience_years"), headline: s(f, "headline", 90), bio: s(f, "bio", 1500),
  });
  if (!parsed.success || (parsed.data.wilaya && !WILAYAS.includes(parsed.data.wilaya))) done(locale, "err=invalid");
  const d = parsed.data!;
  const languages = pick(f, "languages", LANGS);

  if (user.role === "livreur") {
    const v = z.object({
      vehicle_type: z.enum(VEHICLES).nullable(),
      vehicle_brand: z.string().max(40).nullable(), vehicle_model: z.string().max(40).nullable(),
      vehicle_year: z.number().int().min(1970).max(2030).nullable(), capacity_kg: z.number().int().min(0).max(40000).nullable(),
      license: z.string().max(20).nullable(), availability: z.string().max(120).nullable(),
    }).safeParse({
      vehicle_type: s(f, "vehicle_type", 20), vehicle_brand: s(f, "vehicle_brand", 40), vehicle_model: s(f, "vehicle_model", 40),
      vehicle_year: int(f, "vehicle_year"), capacity_kg: int(f, "capacity_kg"), license: s(f, "license", 20), availability: s(f, "availability", 120),
    });
    if (!v.success) done(locale, "err=invalid");
    const zones = pick(f, "zones", WILAYAS).slice(0, 20);
    await tx(async (q) => {
      await q.query(`UPDATE users SET full_name = $2, phone = $3, wilaya = $4 WHERE id = $1`, [user.id, d.full_name, d.phone, d.wilaya]);
      await q.query(
        `INSERT INTO profiles (user_id, headline, bio, birth_year, commune, languages, experience_years,
                               vehicle_type, vehicle_brand, vehicle_model, vehicle_year, capacity_kg, license, zones, availability, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, now())
         ON CONFLICT (user_id) DO UPDATE SET headline=$2, bio=$3, birth_year=$4, commune=$5, languages=$6, experience_years=$7,
           vehicle_type=$8, vehicle_brand=$9, vehicle_model=$10, vehicle_year=$11, capacity_kg=$12, license=$13, zones=$14, availability=$15, updated_at=now()`,
        [user.id, d.headline, d.bio, d.birth_year, d.commune, languages, d.experience_years,
          v.data!.vehicle_type, v.data!.vehicle_brand, v.data!.vehicle_model, v.data!.vehicle_year, v.data!.capacity_kg, v.data!.license, zones, v.data!.availability]);
    });
  } else {
    const m = z.object({
      workshop_name: z.string().max(80).nullable(), workshop_address: z.string().max(200).nullable(), hours: z.string().max(120).nullable(),
    }).safeParse({ workshop_name: s(f, "workshop_name", 80), workshop_address: s(f, "workshop_address", 200), hours: s(f, "hours", 120) });
    if (!m.success) done(locale, "err=invalid");
    const specialties = pick(f, "specialties", SPECIALTIES);
    const brands = pick(f, "car_brands", CAR_BRANDS);
    await tx(async (q) => {
      // Le nom de l'atelier sert aussi de nom d'acheteur côté magasin.
      await q.query(`UPDATE users SET full_name = $2, phone = $3, wilaya = $4, company = $5 WHERE id = $1`, [user.id, d.full_name, d.phone, d.wilaya, m.data!.workshop_name]);
      await q.query(
        `INSERT INTO profiles (user_id, headline, bio, birth_year, commune, languages, experience_years,
                               specialties, car_brands, workshop_name, workshop_address, hours, mobile, towing, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, now())
         ON CONFLICT (user_id) DO UPDATE SET headline=$2, bio=$3, birth_year=$4, commune=$5, languages=$6, experience_years=$7,
           specialties=$8, car_brands=$9, workshop_name=$10, workshop_address=$11, hours=$12, mobile=$13, towing=$14, updated_at=now()`,
        [user.id, d.headline, d.bio, d.birth_year, d.commune, languages, d.experience_years,
          specialties, brands, m.data!.workshop_name, m.data!.workshop_address, m.data!.hours, f.get("mobile") === "on", f.get("towing") === "on"]);
    });
  }
  done(locale, "ok=saved");
}

/** Photo de profil : remplace l'ancienne. */
export async function uploadAvatar(f: FormData) {
  const locale = loc(f);
  const user = await requireUser(locale, [...PROFILE_ROLES]);
  const up = await prepareUpload(f.get("file"), "avatar");
  if (!up) done(locale, "err=file");
  await tx(async (q) => {
    const old = (await q.query<{ avatar_id: string | null }>(`SELECT avatar_id FROM profiles WHERE user_id = $1`, [user.id])).rows[0]?.avatar_id;
    const id = (await q.query<{ id: string }>(`INSERT INTO files (user_id, kind, mime, size, data) VALUES ($1,'avatar',$2,$3,$4) RETURNING id`, [user.id, up!.mime, up!.data.length, up!.data])).rows[0]!.id;
    await q.query(`INSERT INTO profiles (user_id, avatar_id) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET avatar_id = $2, updated_at = now()`, [user.id, id]);
    if (old) await q.query(`DELETE FROM files WHERE id = $1 AND user_id = $2`, [old, user.id]);
  });
  done(locale, "ok=saved");
}

/** Photos d'atelier (mécanicien) ou du véhicule (livreur), 8 maximum. */
export async function addPhoto(f: FormData) {
  const locale = loc(f);
  const user = await requireUser(locale, [...PROFILE_ROLES]);
  const kind = user.role === "livreur" ? "vehicle" : "photo";
  const n = await one<{ n: number }>(`SELECT count(*)::int AS n FROM files WHERE user_id = $1 AND kind = $2`, [user.id, kind]);
  if ((n?.n ?? 0) >= MAX_PHOTOS) done(locale, "err=many", "#photos");
  const up = await prepareUpload(f.get("file"), kind);
  if (!up) done(locale, "err=file", "#photos");
  await query(`INSERT INTO files (user_id, kind, mime, size, data) VALUES ($1,$2,$3,$4,$5)`, [user.id, kind, up!.mime, up!.data.length, up!.data]);
  done(locale, "ok=saved", "#photos");
}

export async function deletePhoto(f: FormData) {
  const locale = loc(f);
  const user = await requireUser(locale, [...PROFILE_ROLES]);
  const id = f.get("id");
  if (isUuid(id)) await query(`DELETE FROM files WHERE id = $1 AND user_id = $2 AND kind IN ('photo','vehicle')`, [id, user.id]);
  done(locale, "ok=deleted", "#photos");
}

/** Diplôme, stage ("chez qui") ou expérience, avec justificatif facultatif. */
export async function addTraining(f: FormData) {
  const locale = loc(f);
  const user = await requireUser(locale, [...PROFILE_ROLES]);
  const t = z.object({
    kind: z.enum(["diploma", "internship", "job"]),
    title: z.string().min(2).max(120), org: z.string().max(120).nullable(), city: z.string().max(80).nullable(),
    start_year: z.number().int().min(1950).max(2035).nullable(), end_year: z.number().int().min(1950).max(2035).nullable(),
  }).safeParse({ kind: s(f, "kind", 20), title: s(f, "title", 120) ?? "", org: s(f, "org", 120), city: s(f, "city", 80), start_year: int(f, "start_year"), end_year: int(f, "end_year") });
  if (!t.success) done(locale, "err=title", "#training");
  const n = await one<{ n: number }>(`SELECT count(*)::int AS n FROM trainings WHERE user_id = $1`, [user.id]);
  if ((n?.n ?? 0) >= 30) done(locale, "err=invalid", "#training");
  const raw = f.get("file");
  const hasFile = raw && typeof raw !== "string" && raw.size > 0;
  const up = hasFile ? await prepareUpload(raw, "diploma") : null;
  if (hasFile && !up) done(locale, "err=file", "#training");
  await tx(async (q) => {
    const fileId = up ? (await q.query<{ id: string }>(`INSERT INTO files (user_id, kind, mime, size, data) VALUES ($1,'diploma',$2,$3,$4) RETURNING id`, [user.id, up.mime, up.data.length, up.data])).rows[0]!.id : null;
    const d = t.data!;
    await q.query(`INSERT INTO trainings (user_id, kind, title, org, city, start_year, end_year, file_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [user.id, d.kind, d.title, d.org, d.city, d.start_year, d.end_year, fileId]);
  });
  done(locale, "ok=saved", "#training");
}

export async function deleteTraining(f: FormData) {
  const locale = loc(f);
  const user = await requireUser(locale, [...PROFILE_ROLES]);
  const id = f.get("id");
  if (isUuid(id)) {
    await tx(async (q) => {
      const r = (await q.query<{ file_id: string | null }>(`DELETE FROM trainings WHERE id = $1 AND user_id = $2 RETURNING file_id`, [id, user.id])).rows[0];
      if (r?.file_id) await q.query(`DELETE FROM files WHERE id = $1 AND user_id = $2`, [r.file_id, user.id]);
    });
  }
  done(locale, "ok=deleted", "#training");
}

const Stars = z.number().int().min(1).max(5);

/**
 * Avis après une commande livrée : l'acheteur note le magasin et, s'il y en a un, le livreur.
 * Un seul avis par commande et par cible ; le renvoyer le met à jour.
 */
export async function reviewOrder(f: FormData) {
  const locale = loc(f);
  const user = await requireUser(locale, ["pro", "client"]);
  const backTo = `/${locale}/pieces/commandes`;
  const id = f.get("order_id");
  const store = int(f, "store_rating");
  const courier = int(f, "courier_rating");
  const mech = int(f, "mechanic_rating");
  const comment = s(f, "comment", 600);
  if (!isUuid(id) || (store == null && courier == null) || (store != null && !Stars.safeParse(store).success) || (courier != null && !Stars.safeParse(courier).success) || (mech != null && !Stars.safeParse(mech).success)) {
    redirect(`${backTo}?err=rating#o-${String(id).slice(0, 36)}`);
  }
  const o = await one<{ store_id: string; courier_id: string | null; mechanic_id: string | null; mechanic_status: string | null }>(
    `SELECT store_id, courier_id, mechanic_id, mechanic_status FROM orders WHERE id = $1 AND buyer_id = $2 AND status = 'delivered'`, [id, user.id]);
  if (!o) redirect(`${backTo}?err=rating`);
  await tx(async (q) => {
    if (store != null) {
      await q.query(
        `INSERT INTO reviews (author_id, order_id, store_id, rating, comment) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (author_id, order_id, store_id) WHERE order_id IS NOT NULL AND store_id IS NOT NULL DO UPDATE SET rating = $4, comment = $5, created_at = now()`,
        [user.id, id, o!.store_id, store, comment]);
    }
    if (courier != null && o!.courier_id) {
      await q.query(
        `INSERT INTO reviews (author_id, order_id, user_id, rating, comment) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (author_id, order_id, user_id) WHERE order_id IS NOT NULL AND user_id IS NOT NULL DO UPDATE SET rating = $4, comment = $5, created_at = now()`,
        [user.id, id, o!.courier_id, courier, comment]);
    }
    if (mech != null && o!.mechanic_id && o!.mechanic_status === "done") {
      await q.query(
        `INSERT INTO reviews (author_id, order_id, user_id, rating, comment) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (author_id, order_id, user_id) WHERE order_id IS NOT NULL AND user_id IS NOT NULL DO UPDATE SET rating = $4, comment = $5, created_at = now()`,
        [user.id, id, o!.mechanic_id, mech, comment]);
    }
  });
  revalidatePath(`/${locale}`, "layout");
  redirect(`${backTo}?rated=1`);
}

/** Avis direct sur un mécanicien, depuis son profil public (un par personne, modifiable). */
export async function reviewMechanic(f: FormData) {
  const locale = loc(f);
  const user = await requireUser(locale, ["client", "pro", "magasin"]);
  const id = f.get("user_id");
  const rating = int(f, "rating");
  const comment = s(f, "comment", 600);
  if (!isUuid(id)) redirect(`/${locale}/pieces/mecaniciens`);
  const target = `/${locale}/p/${id}`;
  if (id === user.id || !Stars.safeParse(rating).success) redirect(`${target}?err=rating#avis`);
  const m = await one<{ id: string }>(`SELECT id FROM users WHERE id = $1 AND role = 'pro'`, [id]);
  if (!m) redirect(`/${locale}/pieces/mecaniciens`);
  await query(
    `INSERT INTO reviews (author_id, user_id, rating, comment) VALUES ($1,$2,$3,$4)
     ON CONFLICT (author_id, user_id) WHERE order_id IS NULL DO UPDATE SET rating = $3, comment = $4, created_at = now()`,
    [user.id, id, rating, comment]);
  revalidatePath(`/${locale}`, "layout");
  redirect(`${target}?ok=1#avis`);
}
