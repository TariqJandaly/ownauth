import { randomBytes } from "node:crypto";
import { getMigrations } from "better-auth/db/migration";
import type { PoolClient } from "pg";
import { getAuth } from "./auth";
import { getConfig } from "./config";
import { createAdminPool } from "./db";

/** Arbitrary constant: every replica must agree on it. */
const LOCK_KEY = 0x6f776e61;

/** Our tables always live here, never mixed with auth or app tables. */
export const OPS_SCHEMA = "ownauth";

export interface MigrationReport {
  schema: string;
  authTables: number;
  bootstrapCreated: boolean;
  adminEmail: string | null;
}

async function applyOpsSchema(client: PoolClient): Promise<void> {
  await client.query(`CREATE SCHEMA IF NOT EXISTS ${OPS_SCHEMA}`);
  await client.query(`
    CREATE TABLE IF NOT EXISTS ${OPS_SCHEMA}._migrations (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
  await client.query(`
    CREATE TABLE IF NOT EXISTS ${OPS_SCHEMA}.bootstrap (
      id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      admin_email text NOT NULL,
      admin_user_id text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
  await client.query(`
    CREATE TABLE IF NOT EXISTS ${OPS_SCHEMA}.audit_event (
      id bigserial PRIMARY KEY,
      actor_id text,
      action text NOT NULL,
      target_type text,
      target_id text,
      metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
  await client.query(
    `INSERT INTO ${OPS_SCHEMA}._migrations (id) VALUES ($1) ON CONFLICT DO NOTHING`,
    ["0001_ops_schema"],
  );
}

async function bootstrapAdmin(): Promise<{ created: boolean; email: string | null }> {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
  if (!email) return { created: false, email: null };

  const auth = getAuth();
  const existing = await createAdminPool().query(
    `SELECT admin_user_id FROM ${OPS_SCHEMA}.bootstrap WHERE id = 1`,
  );
  if (existing.rowCount && existing.rowCount > 0) return { created: false, email };

  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? randomBytes(18).toString("base64url");
  const result = await auth.api.signUpEmail({
    body: { email, password, name: "Administrator" },
  });

  await createAdminPool().query(
    `INSERT INTO ${OPS_SCHEMA}.bootstrap (id, admin_email, admin_user_id) VALUES (1, $1, $2)
     ON CONFLICT (id) DO NOTHING`,
    [email, result.user.id],
  );

  if (!process.env.BOOTSTRAP_ADMIN_PASSWORD) {
    // Printed once. Set BOOTSTRAP_ADMIN_PASSWORD to avoid this.
    console.info(`[ownauth] bootstrap admin created: ${email} / ${password}`);
  }
  return { created: true, email };
}

/**
 * Ordered boot sequence under a single advisory lock:
 *   schema -> better-auth tables -> ops tables -> bootstrap admin
 * Order matters: ops tables reference user ids.
 */
export async function migrate(): Promise<MigrationReport> {
  const { config } = getConfig();
  const admin = createAdminPool();
  const client = await admin.connect();

  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);

    if (config.database.mode === "schema") {
      await client.query(`CREATE SCHEMA IF NOT EXISTS ${config.database.schema}`);
    }

    // Better Auth's own migrator (core + enabled plugin tables).
    const auth = getAuth();
    const { runMigrations, toBeCreated } = await getMigrations(auth.options);
    await runMigrations();

    await applyOpsSchema(client);
    const bootstrap = await bootstrapAdmin();

    return {
      schema: config.database.mode === "schema" ? config.database.schema : "public",
      authTables: Array.isArray(toBeCreated) ? toBeCreated.length : 0,
      bootstrapCreated: bootstrap.created,
      adminEmail: bootstrap.email,
    };
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => {});
    client.release();
    await admin.end();
  }
}
