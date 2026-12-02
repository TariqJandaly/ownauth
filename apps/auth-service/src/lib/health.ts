import { getConfig } from "./config";
import { getPool } from "./db";

export interface HealthReport {
	status: "ok" | "degraded";
	version: string;
	uptimeSeconds: number;
	database: {
		ok: boolean;
		latencyMs: number | null;
		/** What Postgres reports for this connection, not what the config claims. */
		schema?: string;
		searchPath?: string;
		error?: string;
	};
	config: {
		source: string;
		mode: "dedicated" | "schema";
		schema: string;
		branding: string;
		plugins: string[];
		emailProvider: string;
	};
}

export async function health(): Promise<HealthReport> {
	const { config, source, enabledPlugins } = getConfig();
	const started = Date.now();
	let database: HealthReport["database"] = { ok: false, latencyMs: null };

	try {
		const probe = await getPool().query<{ schema: string; path: string }>(
			"SELECT current_schema() AS schema, current_setting('search_path') AS path",
		);
		database = {
			ok: true,
			latencyMs: Date.now() - started,
			schema: probe.rows[0]?.schema,
			searchPath: probe.rows[0]?.path,
		};
	} catch (error) {
		database = {
			ok: false,
			latencyMs: null,
			error: error instanceof Error ? error.message : String(error),
		};
	}

	return {
		status: database.ok ? "ok" : "degraded",
		version: process.env.APP_VERSION ?? "dev",
		uptimeSeconds: Math.round(process.uptime()),
		database,
		config: {
			source,
			mode: config.database.mode,
			schema: config.database.schema,
			branding: config.branding.name,
			plugins: enabledPlugins,
			emailProvider: config.email.provider,
		},
	};
}
