import type { AdminIdentity } from "@/lib/admin-session";
import { getPool } from "@/lib/db";

/**
 * Every mutation is (a) performed through Better Auth's own admin endpoints so
 * its invariants hold, and (b) written to ownauth.audit_event with the acting
 * admin — including failures, because a rejected ban is exactly what an
 * operator needs to see afterwards.
 *
 * The endpoints are called over HTTP rather than through `auth.api`: the type
 * of `auth.api` is inferred from the options object we pass at construction,
 * and plugin endpoints are not part of that inference. Calling the same public
 * surface a client would call avoids casting the API to `any` and keeps one
 * code path.
 */
export interface AuditContext {
	actor: AdminIdentity;
	action: string;
	targetType: string;
	targetId: string;
	metadata?: Record<string, unknown>;
}

export async function recordAudit(
	entry: AuditContext & { ok: boolean },
): Promise<void> {
	await getPool().query(
		`INSERT INTO ownauth.audit_event (actor_id, action, target_type, target_id, metadata)
		 VALUES ($1, $2, $3, $4, $5::jsonb)`,
		[
			entry.actor.id,
			entry.action,
			entry.targetType,
			entry.targetId,
			JSON.stringify({
				...entry.metadata,
				ok: entry.ok,
				actorEmail: entry.actor.email,
			}),
		],
	);
}

function baseUrl(): string {
	const url = process.env.BASE_URL;
	if (!url) throw new Error("BASE_URL is required");
	return url.replace(/\/$/, "");
}

async function callAuth(
	path: string,
	headers: Headers,
	body?: unknown,
): Promise<Response> {
	const base = baseUrl();
	const response = await fetch(`${base}/api/auth${path}`, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			cookie: headers.get("cookie") ?? "",
			origin: base,
		},
		body: body === undefined ? undefined : JSON.stringify(body),
		redirect: "manual",
	});

	if (!response.ok) {
		let message = `auth rejected the request (${response.status})`;
		try {
			const payload = (await response.json()) as {
				message?: string;
				code?: string;
			};
			if (payload?.message) message = payload.message;
		} catch {
			// Non-JSON error body: keep the status.
		}
		throw new Error(message);
	}
	return response;
}

async function audited<T>(
	context: AuditContext,
	run: () => Promise<T>,
): Promise<T> {
	try {
		const result = await run();
		await recordAudit({ ...context, ok: true });
		return result;
	} catch (error) {
		await recordAudit({
			...context,
			ok: false,
			metadata: {
				...context.metadata,
				error: error instanceof Error ? error.message : String(error),
			},
		}).catch(() => {});
		throw error;
	}
}

export function banUser(
	headers: Headers,
	actor: AdminIdentity,
	userId: string,
	body: { reason?: string; days?: number },
) {
	return audited(
		{
			actor,
			action: "user.ban",
			targetType: "user",
			targetId: userId,
			metadata: body,
		},
		async () => {
			await callAuth("/admin/ban-user", headers, {
				userId,
				...(body.reason ? { banReason: body.reason } : {}),
				...(body.days ? { banExpiresIn: body.days * 86_400 } : {}),
			});
		},
	);
}

export function unbanUser(
	headers: Headers,
	actor: AdminIdentity,
	userId: string,
) {
	return audited(
		{ actor, action: "user.unban", targetType: "user", targetId: userId },
		async () => {
			await callAuth("/admin/unban-user", headers, { userId });
		},
	);
}

export function revokeSessions(
	headers: Headers,
	actor: AdminIdentity,
	userId: string,
) {
	return audited(
		{
			actor,
			action: "user.sessions.revoke",
			targetType: "user",
			targetId: userId,
		},
		async () => {
			await callAuth("/admin/revoke-user-sessions", headers, { userId });
		},
	);
}

export function setRole(
	headers: Headers,
	actor: AdminIdentity,
	userId: string,
	role: string,
) {
	return audited(
		{
			actor,
			action: "user.role.set",
			targetType: "user",
			targetId: userId,
			metadata: { role },
		},
		async () => {
			await callAuth("/admin/set-role", headers, { userId, role });
		},
	);
}

export function removeUser(
	headers: Headers,
	actor: AdminIdentity,
	userId: string,
) {
	return audited(
		{ actor, action: "user.delete", targetType: "user", targetId: userId },
		async () => {
			await callAuth("/admin/remove-user", headers, { userId });
		},
	);
}

/**
 * The only action whose response carries a Set-Cookie for a new session, so the
 * raw response is returned and its headers forwarded verbatim.
 */
export async function impersonate(
	headers: Headers,
	actor: AdminIdentity,
	userId: string,
): Promise<Response> {
	return audited(
		{ actor, action: "user.impersonate", targetType: "user", targetId: userId },
		() => callAuth("/admin/impersonate-user", headers, { userId }),
	);
}
