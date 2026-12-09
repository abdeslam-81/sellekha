"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { homePath, clearAttempts, createSession, destroySession, hashPassword, tooManyAttempts, verifyPassword } from "@/lib/auth";
import { one, tx } from "@/lib/db";
import { getDict, isLocale, type Locale } from "@/lib/i18n";

export interface FormState { error?: string; fields?: Record<string, string> }

const loc = (f: FormData): Locale => { const l = f.get("locale"); return isLocale(l) ? l : "fr"; };
// Hash factice pour que la durée de réponse soit la même, que l'e-mail existe ou non.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("sellekha-dummy-password"));

const homeFor = homePath;

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const locale = loc(f);
  const t = getDict(locale).auth;
  const email = String(f.get("email") || "").trim().toLowerCase().slice(0, 200);
  const password = String(f.get("password") || "").slice(0, 200);
  if (await tooManyAttempts(email)) return { error: t.errTooMany, fields: { email } };
  const u = await one<{ id: string; password_hash: string; role: string }>(`SELECT id, password_hash, role FROM users WHERE email = $1`, [email]);
  const ok = await verifyPassword(password, u?.password_hash ?? (await getDummyHash()));
  if (!u || !ok) return { error: t.errInvalid, fields: { email } };
  await clearAttempts(email);
  await createSession(u.id);
  redirect(homeFor(locale, u.role));
}

const RegisterSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().pipe(z.email()).refine((e) => e.length <= 200),
  phone: z.string().trim().max(30).regex(/^[0-9+ ]*$/).optional().or(z.literal("")),
  password: z.string().min(8).max(200),
  role: z.enum(["client", "magasin", "livreur", "pro"]),
  business_name: z.string().trim().max(120).optional(),
  sales_mode: z.enum(["b2c", "b2b", "both"]).optional(),
  wilaya: z.string().trim().max(60).optional(),
  company: z.string().trim().max(120).optional(),
});

export async function register(_: FormState, f: FormData): Promise<FormState> {
  const locale = loc(f);
  const t = getDict(locale);
  const raw = Object.fromEntries(["full_name", "email", "phone", "password", "role", "business_name", "sales_mode", "wilaya", "company"].map((k) => [k, String(f.get(k) ?? "")]));
  const fields = { ...raw, password: "" };
  const parsed = RegisterSchema.safeParse({ ...raw, sales_mode: raw.sales_mode || undefined });
  if (!parsed.success) return { error: t.common.invalid, fields };
  const d = parsed.data;
  if (d.role === "magasin" && !d.business_name) return { error: t.auth.errBusiness, fields };
  if (await one(`SELECT 1 FROM users WHERE email = $1`, [d.email])) return { error: t.auth.errTaken, fields };

  const hash = await hashPassword(d.password);
  const userId = await tx(async (q) => {
    const u = (await q.query<{ id: string }>(
      `INSERT INTO users (email, phone, full_name, password_hash, role, locale, company, wilaya) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [d.email, d.phone || null, d.full_name, hash, d.role, locale, d.role === "pro" ? d.company || null : null, d.wilaya || null])).rows[0];
    if (d.role === "magasin") {
      // Gestion de magasin : gratuite, sans limite de durée.
      await q.query(`INSERT INTO subscriptions (user_id, space, status) VALUES ($1, 'magasin', 'free')`, [u.id]);
      const b = (await q.query<{ id: string }>(
        `INSERT INTO businesses (owner_id, name, sales_mode, wilaya) VALUES ($1,$2,$3,$4) RETURNING id`,
        [u.id, d.business_name, d.sales_mode ?? "both", d.wilaya || null])).rows[0];
      await q.query(`INSERT INTO stores (business_id, code, name, wilaya) VALUES ($1, 'MAG-01', $2, $3)`, [b.id, d.business_name, d.wilaya || null]);
    } else {
      // Autres espaces : 3 mois d'essai gratuit, puis abonnement mensuel (Slick Pay, phase suivante).
      await q.query(`INSERT INTO subscriptions (user_id, space, status, trial_ends_at) VALUES ($1, $2, 'trial', now() + interval '3 months')`, [u.id, d.role]);
    }
    return u.id;
  });
  await createSession(userId);
  // Mécanicien et livreur : on les invite tout de suite à remplir leur profil.
  redirect(d.role === "pro" || d.role === "livreur" ? `/${locale}/profil?welcome=1` : homeFor(locale, d.role));
}

export async function logout(f: FormData) {
  await destroySession();
  redirect(`/${loc(f)}`);
}
