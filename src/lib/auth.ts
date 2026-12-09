import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { query, one } from "./db";
import type { Locale } from "./i18n";

export const ROLES = ["client", "magasin", "livreur", "pro"] as const;
export type Role = (typeof ROLES)[number] | "admin";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  locale: Locale;
}

const COOKIE = "sk_session";
const SESSION_DAYS = 30;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await query(`INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, $3)`, [sha256(token), userId, expires]);
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query(`DELETE FROM sessions WHERE id = $1`, [sha256(token)]);
  jar.delete(COOKIE);
}

export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const u = await one<User>(
    `SELECT u.id, u.email, u.full_name, u.role, u.locale
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return u ?? null;
}

/** Page d'accueil de chaque rôle après connexion. */
export const homePath = (locale: Locale, role: string) =>
  role === "magasin" || role === "admin" ? `/${locale}/magasin` : role === "pro" || role === "client" ? `/${locale}/pieces` : role === "livreur" ? `/${locale}/livraisons` : `/${locale}/espace`;

/** Bloque l'accès si l'utilisateur n'est pas connecté ou n'a pas le bon rôle. */
export async function requireUser(locale: Locale, roles?: Role[]): Promise<User> {
  const u = await getUser();
  if (!u) redirect(`/${locale}/connexion`);
  if (roles && !roles.includes(u.role) && u.role !== "admin") redirect(homePath(locale, u.role));
  return u;
}

/** Limite les tentatives de connexion : 5 essais par 15 minutes, par e-mail et par adresse IP. */
export async function tooManyAttempts(email: string): Promise<boolean> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
  const keys = [`e:${email}`, `i:${ip}`];
  let blocked = false;
  for (const key of keys) {
    const r = await one<{ count: number }>(
      `INSERT INTO login_attempts (key, count, window_start) VALUES ($1, 1, now())
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN login_attempts.window_start < now() - interval '15 minutes' THEN 1 ELSE login_attempts.count + 1 END,
         window_start = CASE WHEN login_attempts.window_start < now() - interval '15 minutes' THEN now() ELSE login_attempts.window_start END
       RETURNING count`,
      [key],
    );
    if (r && r.count > (key.startsWith("i:") ? 20 : 5)) blocked = true;
  }
  return blocked;
}

export async function clearAttempts(email: string) {
  await query(`DELETE FROM login_attempts WHERE key = $1`, [`e:${email}`]);
}
