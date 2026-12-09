import "server-only";
import { one, query } from "./db";

export const SPECIALTIES = ["mechanic", "electric", "diagnostic", "ac", "injection", "gearbox", "brakes", "suspension", "bodywork", "paint", "tires", "hybrid"] as const;
export const LANGS = ["ar", "kab", "fr", "en"] as const;
export const VEHICLES = ["moto", "voiture", "fourgon", "camion"] as const;
export const CAR_BRANDS = ["Renault", "Peugeot", "Dacia", "Hyundai", "Kia", "Toyota", "Volkswagen", "Seat", "Skoda", "Citroën", "Fiat", "Chery", "Geely", "Suzuki", "Nissan", "Mercedes", "BMW", "Ford"] as const;
export const MAX_PHOTOS = 8;

export type Specialty = (typeof SPECIALTIES)[number];
export type Vehicle = (typeof VEHICLES)[number];

export interface Profile {
  user_id: string; full_name: string; role: string; phone: string | null; wilaya: string | null; company: string | null; created_at: string;
  avatar_id: string | null; headline: string | null; bio: string | null; birth_year: number | null; commune: string | null;
  languages: string[]; experience_years: number | null; specialties: string[]; car_brands: string[];
  workshop_name: string | null; workshop_address: string | null; hours: string | null; mobile: boolean; towing: boolean;
  vehicle_type: Vehicle | null; vehicle_brand: string | null; vehicle_model: string | null; vehicle_year: number | null;
  capacity_kg: number | null; license: string | null; zones: string[]; availability: string | null;
}
export interface Training { id: string; kind: "diploma" | "internship" | "job"; title: string; org: string | null; city: string | null; start_year: number | null; end_year: number | null; file_id: string | null; file_mime: string | null }
export interface Review { id: string; rating: number; comment: string | null; created_at: string; author: string; author_role: string }
export interface Rating { avg: number; n: number }

/** Profil complet (les colonnes du profil sont vides tant que l'utilisateur ne l'a pas rempli). */
export async function getProfile(userId: string): Promise<Profile | null> {
  return (await one<Profile>(
    `SELECT u.id AS user_id, u.full_name, u.role, u.phone, u.wilaya, u.company, u.created_at,
            p.avatar_id, p.headline, p.bio, p.birth_year, p.commune, COALESCE(p.languages, '{}') AS languages, p.experience_years,
            COALESCE(p.specialties, '{}') AS specialties, COALESCE(p.car_brands, '{}') AS car_brands,
            p.workshop_name, p.workshop_address, p.hours, COALESCE(p.mobile, false) AS mobile, COALESCE(p.towing, false) AS towing,
            p.vehicle_type, p.vehicle_brand, p.vehicle_model, p.vehicle_year, p.capacity_kg, p.license, COALESCE(p.zones, '{}') AS zones, p.availability
       FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = $1`, [userId])) ?? null;
}

export const getTrainings = (userId: string) =>
  query<Training>(
    `SELECT t.id, t.kind, t.title, t.org, t.city, t.start_year, t.end_year, t.file_id, f.mime AS file_mime
       FROM trainings t LEFT JOIN files f ON f.id = t.file_id WHERE t.user_id = $1
      ORDER BY COALESCE(t.end_year, t.start_year, 9999) DESC, t.created_at DESC`, [userId]);

export const getPhotos = (userId: string, kind: "photo" | "vehicle" = "photo") =>
  query<{ id: string }>(`SELECT id FROM files WHERE user_id = $1 AND kind = $2 ORDER BY created_at`, [userId, kind]);

export async function userRating(userId: string): Promise<Rating> {
  const r = await one<{ avg: string | null; n: number }>(`SELECT avg(rating)::numeric(3,2)::text AS avg, count(*)::int AS n FROM reviews WHERE user_id = $1`, [userId]);
  return { avg: r?.avg ? Number(r.avg) : 0, n: r?.n ?? 0 };
}

export const userReviews = (userId: string, limit = 20) =>
  query<Review>(
    `SELECT r.id, r.rating, r.comment, r.created_at, COALESCE(a.company, a.full_name) AS author, a.role AS author_role
       FROM reviews r JOIN users a ON a.id = r.author_id WHERE r.user_id = $1 ORDER BY r.created_at DESC LIMIT $2`, [userId, limit]);

/** Pourcentage de profil rempli, pour encourager à compléter. */
export function completeness(p: Profile, trainings: number, photos: number): number {
  const common = [p.avatar_id, p.phone, p.wilaya, p.headline, p.bio, p.experience_years != null, p.languages.length];
  const extra = p.role === "livreur"
    ? [p.vehicle_type, p.vehicle_brand, p.vehicle_model, p.capacity_kg != null, p.license, p.zones.length, p.availability, photos > 0]
    : [p.specialties.length, p.car_brands.length, p.workshop_name, p.workshop_address, p.hours, trainings > 0, photos > 0];
  const all = [...common, ...extra];
  return Math.round((all.filter(Boolean).length / all.length) * 100);
}
