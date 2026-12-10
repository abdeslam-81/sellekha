import "server-only";
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Accès à la base PostgreSQL, avec deux moteurs et le même SQL :
 * - En local (pas de DATABASE_URL) : PGlite, vrai PostgreSQL en WebAssembly, données dans ./data/pglite.
 * - En ligne (DATABASE_URL défini, ex. Supabase) : un pool `pg`.
 * Le reste du code n'utilise que `query()`, `one()` et `tx()`.
 */

export type Row = Record<string, unknown>;
export interface Queryable {
  query<T = Row>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
export interface Db extends Queryable {
  exec(sql: string): Promise<unknown>;
  transaction<R>(fn: (t: Queryable & { exec(sql: string): Promise<unknown> }) => Promise<R>): Promise<R>;
}

type G = typeof globalThis & { __sellekhaDb?: Promise<Db> };
const g = globalThis as G;

async function openPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || path.join(process.cwd(), "data", "pglite");
  await mkdir(dir, { recursive: true });
  return (await PGlite.create(dir)) as unknown as Db;
}

async function openPg(url: string): Promise<Db> {
  const { Pool, types } = await import("pg");
  // Comme PGlite : count()/sum() (bigint) et numeric reviennent en nombres JS, pas en texte.
  types.setTypeParser(20, (v) => Number(v));
  types.setTypeParser(1700, (v) => Number(v));
  // Serverless : peu de connexions par instance ; Supabase exige SSL.
  const pool = new Pool({ connectionString: url, max: 3, ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: false } });
  const wrap = (c: { query: (s: string, p?: unknown[]) => Promise<{ rows: unknown[] }> }) => ({
    query: async <T,>(sql: string, params: unknown[] = []) => ({ rows: (await c.query(sql, params)).rows as T[] }),
    exec: (sql: string) => c.query(sql),
  });
  return {
    ...wrap(pool),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const r = await fn(wrap(client) as never);
        await client.query("COMMIT");
        return r;
      } catch (e) {
        await client.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  } as Db;
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  const db = url ? await openPg(url) : await openPglite();
  await migrate(db);
  const { seedDemoIfEmpty } = await import("./seed");
  await seedDemoIfEmpty(db);
  return db;
}

async function migrate(db: Db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const dir = path.join(process.cwd(), "db", "migrations");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const done = new Set((await db.query<{ name: string }>(`SELECT name FROM _migrations`)).rows.map((r) => r.name));
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = await readFile(path.join(dir, f), "utf8");
    await db.transaction(async (t) => {
      await t.exec(sql);
      await t.query(`INSERT INTO _migrations (name) VALUES ($1) ON CONFLICT DO NOTHING`, [f]);
    });
  }
}

export function getDb(): Promise<Db> {
  if (!g.__sellekhaDb) g.__sellekhaDb = open().catch((e) => { g.__sellekhaDb = undefined; throw e; });
  return g.__sellekhaDb;
}

export async function query<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const db = await getDb();
  return (await db.query<T>(sql, params)).rows;
}

export async function one<T = Row>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await query<T>(sql, params))[0];
}

export async function tx<R>(fn: (q: Queryable) => Promise<R>): Promise<R> {
  const db = await getDb();
  return db.transaction(async (t) => fn(t));
}
