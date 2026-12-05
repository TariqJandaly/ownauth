import { createHash, randomBytes } from "node:crypto";
import { ConfigError } from "@ownauth/config";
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
	opsMigrations: string[];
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

/**
 * Forward-only ops migrations, applied in order and recorded in _migrations so a
 * restart is a no-op. Each entry must be safe to run once on a database that
 * already has data from an earlier release.
 */
const OPS_MIGRATIONS: Array<{ id: string; sql: string }> = [
	{
		id: "0003_webhooks",
		sql: `
      CREATE TABLE IF NOT EXISTS ${OPS_SCHEMA}.webhook_endpoint (
        id text PRIMARY KEY,
        url text NOT NULL,
        secret text NOT NULL,
        events text[] NOT NULL DEFAULT '{}',
        description text,
        active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        last_status integer,
        last_attempt_at timestamptz
      );
      CREATE TABLE IF NOT EXISTS ${OPS_SCHEMA}.webhook_delivery (
        id bigserial PRIMARY KEY,
        endpoint_id text NOT NULL REFERENCES ${OPS_SCHEMA}.webhook_endpoint(id) ON DELETE CASCADE,
        event text NOT NULL,
        payload jsonb NOT NULL,
        status text NOT NULL DEFAULT 'pending',
        attempts integer NOT NULL DEFAULT 0,
        response_status integer,
        error text,
        created_at timestamptz NOT NULL DEFAULT now(),
        next_attempt_at timestamptz NOT NULL DEFAULT now(),
        delivered_at timestamptz
      );
      CREATE INDEX IF NOT EXISTS webhook_delivery_due_idx
        ON ${OPS_SCHEMA}.webhook_delivery (status, next_attempt_at);
      CREATE INDEX IF NOT EXISTS webhook_delivery_created_idx
        ON ${OPS_SCHEMA}.webhook_delivery (created_at DESC);
    `,
	},
	{
		id: "0002_audit_event_created_at_idx",
		sql: `CREATE INDEX IF NOT EXISTS audit_event_created_at_idx ON ${OPS_SCHEMA}.audit_event (created_at DESC)`,
	},
];

async function applyOpsMigrations(client: PoolClient): Promise<string[]> {
	const applied: string[] = [];
	for (const migration of OPS_MIGRATIONS) {
		const existing = await client.query(
			`SELECT 1 FROM ${OPS_SCHEMA}._migrations WHERE id = $1`,
			[migration.id],
		);
		if (existing.rowCount) continue;
		await client.query(migration.sql);
		await client.query(
			`INSERT INTO ${OPS_SCHEMA}._migrations (id) VALUES ($1)`,
			[migration.id],
		);
		applied.push(migration.id);
	}
	return applied;
}

/**
 * JWKS private keys are encrypted with BETTER_AUTH_SECRET. Rotate the secret and
 * every existing key becomes unreadable, which surfaces as a 500 on the first
 * session check, an error nobody can diagnose from the message. Fail at boot
 * instead, with instructions.
 */
async function guardSecret(client: PoolClient): Promise<"new" | "unchanged"> {
	const secret = process.env.BETTER_AUTH_SECRET ?? "";
	if (!secret) {
		throw new ConfigError("BETTER_AUTH_SECRET is required", [
			"generate one with: openssl rand -base64 32",
		]);
	}

	const fingerprint = createHash("sha256").update(secret).digest("hex");

	await client.query(`
    CREATE TABLE IF NOT EXISTS ${OPS_SCHEMA}.instance (
      id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      secret_fingerprint text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);

	const existing = await client.query(
		`SELECT secret_fingerprint FROM ${OPS_SCHEMA}.instance WHERE id = 1`,
	);

	if (existing.rowCount === 0) {
		const { config } = getConfig();
		const authSchema =
			config.database.mode === "schema" ? config.database.schema : "public";
		const jwks = await client.query<{ n: number }>(
			`SELECT count(*)::int AS n FROM ${authSchema}.jwks`,
		);
		const keyCount = jwks.rows[0]?.n ?? 0;
		if (keyCount > 0) {
			// Keys exist but this instance has no recorded fingerprint: we cannot prove
			// the secret is the one that encrypted them. Say so instead of guessing.
			console.warn(
				`[ownauth] ${keyCount} existing JWKS key(s) found and no secret fingerprint recorded. ` +
					'If session checks fail with "Failed to decrypt private key", you are using a different ' +
					"BETTER_AUTH_SECRET than the one that created this database.",
			);
		}
		await client.query(
			`INSERT INTO ${OPS_SCHEMA}.instance (id, secret_fingerprint) VALUES (1, $1)
       ON CONFLICT (id) DO NOTHING`,
			[fingerprint],
		);
		return "new";
	}

	if (existing.rows[0]?.secret_fingerprint === fingerprint) return "unchanged";

	const { config } = getConfig();
	const authSchema =
		config.database.mode === "schema" ? config.database.schema : "public";
	const jwks = await client.query<{ n: number }>(
		`SELECT count(*)::int AS n FROM ${authSchema}.jwks`,
	);
	const keyCount = jwks.rows[0]?.n ?? 0;

	throw new ConfigError("BETTER_AUTH_SECRET does not match this instance", [
		`this database was initialised with a different secret (${keyCount} JWKS key(s) are encrypted with it)`,
		"restore the previous BETTER_AUTH_SECRET, sessions and JWTs depend on it",
		"to rotate deliberately: truncate the jwks table, then start with the new secret (all sessions and issued tokens become invalid)",
	]);
}

/**
 * Takes the already-locked client instead of opening its own pool. Creating a
 * second Pool here leaked a connection on every boot (and on every retry of a
 * failed boot, since `ready` is cleared on error).
 */
async function bootstrapAdmin(
	client: PoolClient,
): Promise<{ created: boolean; email: string | null }> {
	const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
	if (!email) return { created: false, email: null };

	const auth = getAuth();
	const existing = await client.query(
		`SELECT admin_user_id FROM ${OPS_SCHEMA}.bootstrap WHERE id = 1`,
	);
	if (existing.rowCount && existing.rowCount > 0) {
		await promoteToAdmin(client, existing.rows[0].admin_user_id);
		return { created: false, email };
	}

	const password =
		process.env.BOOTSTRAP_ADMIN_PASSWORD ??
		randomBytes(18).toString("base64url");
	const result = await auth.api.signUpEmail({
		body: { email, password, name: "Administrator" },
	});

	await client.query(
		`INSERT INTO ${OPS_SCHEMA}.bootstrap (id, admin_email, admin_user_id) VALUES (1, $1, $2)
     ON CONFLICT (id) DO NOTHING`,
		[email, result.user.id],
	);
	await promoteToAdmin(client, result.user.id);

	if (!process.env.BOOTSTRAP_ADMIN_PASSWORD) {
		// Printed once. Set BOOTSTRAP_ADMIN_PASSWORD to avoid this.
		console.info(`[ownauth] bootstrap admin created: ${email} / ${password}`);
	}
	return { created: true, email };
}

/**
 * The bootstrap account must hold the role the admin plugin trusts, otherwise
 * the first login cannot open the console it was created for. Idempotent, and a
 * no-op when the plugin is disabled (the column does not exist then).
 */
async function promoteToAdmin(
	client: { query: (sql: string, values?: unknown[]) => Promise<unknown> },
	userId: string | null,
): Promise<void> {
	if (!userId) return;
	const { config } = getConfig();
	if (!config.plugins.admin) return;
	const schemaRef =
		config.database.mode === "schema"
			? `"${config.database.schema}"`
			: "public";
	await client.query(
		`UPDATE ${schemaRef}."user" SET role = 'admin' WHERE id = $1 AND role IS DISTINCT FROM 'admin'`,
		[userId],
	);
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
			await client.query(
				`CREATE SCHEMA IF NOT EXISTS ${config.database.schema}`,
			);
		}

		// Better Auth's own migrator (core + enabled plugin tables).
		const auth = getAuth();
		const { runMigrations, toBeCreated } = await getMigrations(auth.options);
		await runMigrations();

		await applyOpsSchema(client);
		const opsMigrations = await applyOpsMigrations(client);
		await guardSecret(client);
		const bootstrap = await bootstrapAdmin(client);

		return {
			schema:
				config.database.mode === "schema" ? config.database.schema : "public",
			authTables: Array.isArray(toBeCreated) ? toBeCreated.length : 0,
			bootstrapCreated: bootstrap.created,
			adminEmail: bootstrap.email,
			opsMigrations,
		};
	} finally {
		await client
			.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY])
			.catch(() => {});
		client.release();
		await admin.end();
	}
}
