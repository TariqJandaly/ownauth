import { createFileRoute } from "@tanstack/react-router";
import {
	banUser,
	impersonate,
	removeUser,
	revokeSessions,
	setRole,
	unbanUser,
} from "@/lib/admin-actions";
import {
	getOverview,
	getUserDetail,
	listAudit,
	listUsers,
} from "@/lib/admin-data";
import {
	adminEnabled,
	adminFromHeaders,
	adminRoles,
} from "@/lib/admin-session";
import { ensureReady } from "@/lib/bootstrap";
import { trustReport } from "@/lib/trust";

/**
 * Admin API. Every path re-checks the session and role; the console's route
 * guard is a convenience, not the control.
 */
function json(body: unknown, status = 200): Response {
	return Response.json(body, {
		status,
		headers: { "cache-control": "no-store" },
	});
}

async function readJson<T>(request: Request): Promise<T> {
	try {
		return (await request.json()) as T;
	} catch {
		return {} as T;
	}
}

export const Route = createFileRoute("/api/admin/$")({
	server: {
		handlers: {
			GET: async ({
				request,
				params,
			}: {
				request: Request;
				params: { _splat?: string };
			}) => {
				await ensureReady();
				if (!adminEnabled())
					return json({ error: "admin plugin is not enabled" }, 404);

				const actor = await adminFromHeaders(request.headers);
				if (!actor) return json({ error: "admin role required" }, 403);

				const parts = (params._splat ?? "").split("/").filter(Boolean);
				const url = new URL(request.url);

				try {
					if (parts.length === 0) return json(await getOverview());
					if (parts[0] === "events")
						return json(await listAudit({ limit: 100 }));
					if (parts[0] === "trust") return json(await trustReport());
					if (parts[0] === "roles") return json({ roles: adminRoles() });
					if (parts[0] === "users" && parts.length === 1) {
						return json(
							await listUsers({
								q: url.searchParams.get("q") ?? "",
								page: Number(url.searchParams.get("page") ?? "1"),
							}),
						);
					}
					if (parts[0] === "users" && parts[1]) {
						const detail = await getUserDetail(parts[1]);
						return detail
							? json(detail)
							: json({ error: "user not found" }, 404);
					}
					return json({ error: "not found" }, 404);
				} catch (error) {
					return json(
						{ error: error instanceof Error ? error.message : String(error) },
						500,
					);
				}
			},

			POST: async ({
				request,
				params,
			}: {
				request: Request;
				params: { _splat?: string };
			}) => {
				await ensureReady();
				if (!adminEnabled())
					return json({ error: "admin plugin is not enabled" }, 404);

				const actor = await adminFromHeaders(request.headers);
				if (!actor) return json({ error: "admin role required" }, 403);

				const parts = (params._splat ?? "").split("/").filter(Boolean);
				const [scope, userId, action] = parts;

				if (scope !== "users" || !userId || !action) {
					return json({ error: "not found" }, 404);
				}
				if (userId === actor.id && action !== "sessions") {
					// Locking yourself out of the console is never the intended action.
					return json({ error: "refusing to modify your own account" }, 400);
				}

				try {
					switch (action) {
						case "ban": {
							const body = await readJson<{ reason?: string; days?: number }>(
								request,
							);
							await banUser(request.headers, actor, userId, body);
							return json({ ok: true });
						}
						case "unban":
							await unbanUser(request.headers, actor, userId);
							return json({ ok: true });
						case "revoke-sessions":
							await revokeSessions(request.headers, actor, userId);
							return json({ ok: true });
						case "role": {
							const body = await readJson<{ role?: string }>(request);
							if (!body.role) return json({ error: "role is required" }, 400);
							await setRole(request.headers, actor, userId, body.role);
							return json({ ok: true });
						}
						case "delete":
							await removeUser(request.headers, actor, userId);
							return json({ ok: true });
						case "impersonate": {
							const result = await impersonate(request.headers, actor, userId);
							const headers = new Headers({ "cache-control": "no-store" });
							const cookie = result.headers.get("set-cookie");
							if (cookie) headers.set("set-cookie", cookie);
							return new Response(JSON.stringify({ ok: true }), {
								status: 200,
								headers,
							});
						}
						default:
							return json({ error: "not found" }, 404);
					}
				} catch (error) {
					return json(
						{ error: error instanceof Error ? error.message : String(error) },
						400,
					);
				}
			},
		},
	},
});
