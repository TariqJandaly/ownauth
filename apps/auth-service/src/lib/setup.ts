import { getConfig } from "@/lib/config";
import { getPool } from "@/lib/db";
import { internalOrigin, publicOrigin } from "@/lib/internal";

/**
 * First-run setup. An instance with zero users cannot be administered, so it
 * exposes exactly one unauthenticated action: create the first administrator.
 * The moment a single user exists this closes permanently.
 */
function authSchema(): string {
	const { config } = getConfig();
	return config.database.mode === "schema"
		? `"${config.database.schema}"`
		: "public";
}

export async function userCount(): Promise<number> {
	const { rows } = await getPool().query<{ n: number }>(
		`SELECT count(*)::int AS n FROM ${authSchema()}."user"`,
	);
	return rows[0]?.n ?? 0;
}

export async function needsSetup(): Promise<boolean> {
	return (await userCount()) === 0;
}

export interface SetupInput {
	name?: string;
	email: string;
	password: string;
}

/**
 * Creates the first account and gives it the admin role the console trusts.
 * Returns the upstream response so the caller can forward the session cookie.
 */
export async function createFirstAdmin(input: SetupInput): Promise<Response> {
	if (!(await needsSetup())) {
		return Response.json(
			{ error: "this instance already has users" },
			{ status: 409 },
		);
	}

	const response = await fetch(`${internalOrigin()}/api/auth/sign-up/email`, {
		method: "POST",
		// The Origin header is what Better Auth trusts; the connection is local.
		headers: { "content-type": "application/json", origin: publicOrigin() },
		body: JSON.stringify({
			name: input.name?.trim() || "Administrator",
			email: input.email.trim(),
			password: input.password,
		}),
	});

	if (!response.ok) {
		return new Response(await response.text(), {
			status: response.status,
			headers: { "content-type": "application/json" },
		});
	}

	const body = (await response.clone().json()) as { user?: { id?: string } };
	const userId = body.user?.id;
	if (!userId) {
		return Response.json(
			{ error: "sign-up succeeded but returned no user" },
			{ status: 500 },
		);
	}

	const client = await getPool().connect();
	try {
		const schema = authSchema();
		const roles = getConfig().config.plugins.admin?.adminRoles ?? ["admin"];
		await client.query(
			`UPDATE ${schema}."user" SET role = $2 WHERE id = $1 AND role IS DISTINCT FROM $2`,
			[userId, roles[0] ?? "admin"],
		);
		await client.query(
			`INSERT INTO ownauth.bootstrap (id, admin_email, admin_user_id) VALUES (1, $1, $2)
			 ON CONFLICT (id) DO NOTHING`,
			[input.email.trim(), userId],
		);
		await client.query(
			`INSERT INTO ownauth.audit_event (actor_id, action, target_type, target_id, metadata)
			 VALUES ($1, 'instance.setup', 'user', $1, $2::jsonb)`,
			[userId, JSON.stringify({ ok: true, actorEmail: input.email.trim() })],
		);
	} finally {
		client.release();
	}

	// Forward the Set-Cookie so the browser is signed in straight away.
	const headers = new Headers({ "content-type": "application/json" });
	const cookie = response.headers.get("set-cookie");
	if (cookie) headers.set("set-cookie", cookie);
	return new Response(JSON.stringify({ ok: true, userId }), {
		status: 200,
		headers,
	});
}
