import { Pool } from "pg";
import { getConfig } from "./config";

let pool: Pool | undefined;

/** Attach a search_path so auth tables land in their own schema in shared-DB mode. */
export function withSearchPath(url: string, mode: "dedicated" | "schema", schema: string): string {
  if (mode !== "schema") return url;
  const parsed = new URL(url);
  parsed.searchParams.set("options", `-c search_path=${schema}`);
  return parsed.toString();
}

export function getPool(): Pool {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is required (postgresql://user:pass@host:5432/db)");
  }
  const { config } = getConfig();
  pool = new Pool({
    connectionString: withSearchPath(url, config.database.mode, config.database.schema),
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    connectionTimeoutMillis: 10_000,
  });
  return pool;
}

/** Used for schema creation and advisory locks: must not depend on search_path. */
export function createAdminPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  return new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 10_000 });
}

export async function closePool(): Promise<void> {
  await pool?.end();
  pool = undefined;
}
