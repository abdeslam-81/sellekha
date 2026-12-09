import "server-only";
import { PGlite } from "@electric-sql/pglite";
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Accès à la base PostgreSQL.
 * En local : PGlite (vrai PostgreSQL en WebAssembly, données dans ./data/pglite, rien à installer).
 * En ligne : on remplacera ce module par un pool `pg` branché sur Supabase (DATABASE_URL) ;
 * le reste du code n'utilise que `query()` et `tx()`, avec du SQL PostgreSQL standard.
 */

export type Row = Record<string, unknown>;
export interface Queryable {
  query<T = Row>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

type G = typeof globalThis & { __sellekhaDb?: Promise<PGlite> };
const g = globalThis as G;

async function open(): Promise<PGlite> {
  const dir = process.env.PGLITE_DIR || path.join(process.cwd(), "data", "pglite");
  await mkdir(dir, { recursive: true });
  const pg = await PGlite.create(dir);
  await migrate(pg);
  const { seedDemoIfEmpty } = await import("./seed");
  await seedDemoIfEmpty(pg);
  return pg;
}

async function migrate(pg: PGlite) {
  await pg.exec(`CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const dir = path.join(process.cwd(), "db", "migrations");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const done = new Set((await pg.query<{ name: string }>(`SELECT name FROM _migrations`)).rows.map((r) => r.name));
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = await readFile(path.join(dir, f), "utf8");
    await pg.transaction(async (t) => {
      await t.exec(sql);
      await t.query(`INSERT INTO _migrations (name) VALUES ($1)`, [f]);
    });
  }
}

export function getDb(): Promise<PGlite> {
  if (!g.__sellekhaDb) g.__sellekhaDb = open().catch((e) => { g.__sellekhaDb = undefined; throw e; });
  return g.__sellekhaDb;
}

export async function query<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const pg = await getDb();
  return (await pg.query<T>(sql, params)).rows;
}

export async function one<T = Row>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await query<T>(sql, params))[0];
}

export async function tx<R>(fn: (q: Queryable) => Promise<R>): Promise<R> {
  const pg = await getDb();
  return pg.transaction(async (t) => fn(t as unknown as Queryable));
}
