import { Pool } from "pg";
import { getConfig } from "./config";
import { state } from "./state";

/**
 * Every connection states its schema. Leaving `dedicated` to the server default
 * let the auth tables be created in one schema and read from another — a
 * split brain whose only symptom was "column \"role\" does not exist" at boot.
 */
export function withSearchPath(
	url: string,
	mode: "dedicated" | "schema",
	schema: string,
): string {
	const target = mode === "schema" ? schema : "public";
	const parsed = new URL(url);
	parsed.searchParams.set("options", `-c search_path=${target}`);
	return parsed.toString();
}

export function getPool(): Pool {
	const shared = state();
	const existing = shared.pool as Pool | undefined;
	if (existing) return existing;

	const url = process.env.DATABASE_URL;
	if (!url) {
		throw new Error(
			"DATABASE_URL is required (postgresql://user:pass@host:5432/db)",
		);
	}
	const { config } = getConfig();
	const pool = new Pool({
		connectionString: withSearchPath(
			url,
			config.database.mode,
			config.database.schema,
		),
		max: Number(process.env.DATABASE_POOL_MAX ?? 10),
		connectionTimeoutMillis: 10_000,
	});
	shared.pool = pool;
	return pool;
}

/**
 * Schema creation and advisory locks always name their tables, but the pool
 * still resolves the auth schema: a migrator on a different search_path than
 * the app writes the columns in the wrong place.
 */
export function createAdminPool(): Pool {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error("DATABASE_URL is required");
	const { config } = getConfig();
	return new Pool({
		connectionString: withSearchPath(
			url,
			config.database.mode,
			config.database.schema,
		),
		max: 1,
		connectionTimeoutMillis: 10_000,
	});
}
