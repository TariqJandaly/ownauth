import { getConfig } from "./config";
import { getPool } from "./db";

export interface HealthReport {
  status: "ok" | "degraded";
  version: string;
  uptimeSeconds: number;
  database: { ok: boolean; latencyMs: number | null; error?: string };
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
    await getPool().query("SELECT 1");
    database = { ok: true, latencyMs: Date.now() - started };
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
