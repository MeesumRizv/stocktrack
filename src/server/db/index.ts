import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Database connection.
 *
 * - `DATABASE_URL` set (production, e.g. Neon or Supabase): connects with node-postgres.
 *   `POSTGRES_URL` is accepted too, since some Vercel storage integrations only set that.
 * - Not set (local development): runs PGlite, a real Postgres compiled to WebAssembly,
 *   storing data in `.data/pglite` (or PGLITE_DATA_DIR). No install or account needed.
 *
 * Either way the SQL migrations in ./drizzle are applied on first use, so a fresh
 * database is ready without a separate migrate step.
 */

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * Name of the env var holding the hosted Postgres connection string, if any.
 * DATABASE_URL first, then POSTGRES_URL, then any `<PREFIX>_DATABASE_URL` / `<PREFIX>_POSTGRES_URL`
 * / `<PREFIX>_URL` holding a postgres:// URL (Vercel's storage dialog can add a custom prefix).
 * Direct (unpooled) connections are skipped: serverless functions should use the pooler.
 */
export function databaseUrlVar(): string | undefined {
  for (const name of ["DATABASE_URL", "POSTGRES_URL"]) if (process.env[name]) return name;
  return Object.keys(process.env)
    .filter((name) => /_URL$/.test(name) && !/UNPOOLED|NON_POOLING|DIRECT/.test(name))
    .filter((name) => /^postgres(ql)?:\/\//.test(process.env[name] ?? ""))
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))[0];
}

function rank(name: string): number {
  if (name.endsWith("_DATABASE_URL")) return 0;
  if (name.endsWith("_POSTGRES_URL")) return 1;
  return 2;
}

/** The hosted Postgres connection string, if one is configured. */
export function databaseUrl(): string | undefined {
  const name = databaseUrlVar();
  return name ? process.env[name] : undefined;
}

/** Names (never values) of env vars that look database-related, for diagnosing setup problems. */
export function databaseEnvNames(): string[] {
  return Object.keys(process.env)
    .filter((name) => /DATABASE|POSTGRES|^PG|NEON|STORAGE/.test(name))
    .sort();
}

const MIGRATIONS = path.join(process.cwd(), "drizzle");

async function connect(): Promise<Db> {
  const url = databaseUrl();

  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    // Small pool: serverless functions each hold their own.
    const pool = new Pool({ connectionString: url, max: 3 });
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS });
    return db as unknown as Db;
  }

  if (process.env.VERCEL) {
    // Serverless hosts have a read-only, throwaway filesystem: an embedded database would lose everything.
    throw new Error("DATABASE_URL is not set. Add a hosted Postgres connection string in the Vercel project settings.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = process.env.PGLITE_DATA_DIR || path.join(process.cwd(), ".data", "pglite");
  mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return db as unknown as Db;
}

// One connection per server process. Kept on globalThis so dev hot-reloads reuse it
// (two PGlite instances on the same folder would corrupt it).
const globalForDb = globalThis as unknown as { stockTrackDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!globalForDb.stockTrackDb) {
    globalForDb.stockTrackDb = connect().catch((err) => {
      globalForDb.stockTrackDb = undefined; // allow a retry on the next request
      throw err;
    });
  }
  return globalForDb.stockTrackDb;
}

export { schema };
