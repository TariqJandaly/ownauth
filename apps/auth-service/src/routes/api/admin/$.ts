import { createFileRoute } from "@tanstack/react-router";
import {
	banUser,
	impersonate,
	recordAudit,
	removeUser,
	revokeSessions,
	setRole,
	unbanUser,
} from "@/lib/admin-actions";
import {
	configView,
	getOrganization,
	listApiKeys,
	listOrganizations,
	listSessions,
	listUsersFiltered,
} from "@/lib/admin-console";
import { exportAudit, getUserDetail, listAudit, toCsv } from "@/lib/admin-data";
import { consoleOverview } from "@/lib/admin-overview";
import {
	adminEnabled,
	adminFromHeaders,
	adminRoles,
} from "@/lib/admin-session";
import { ensureReady } from "@/lib/bootstrap";
import { internalOrigin, publicOrigin } from "@/lib/internal";
import {
	type EditableSettings,
	readSettings,
	saveSettings,
} from "@/lib/settings";
import { trustReport } from "@/lib/trust";
import {
	createEndpoint,
	deleteEndpoint,
	listDeliveries,
	listEndpoints,
	replayDelivery,
	sendTestEvent,
	setEndpointActive,
	WEBHOOK_EVENTS,
} from "@/lib/webhooks";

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
					if (parts.length === 0) return json(await consoleOverview());
					if (parts[0] === "webhooks" && parts.length === 1) {
						return json({
							endpoints: await listEndpoints(),
							deliveries: await listDeliveries(100),
							events: WEBHOOK_EVENTS,
						});
					}
					if (parts[0] === "events" && parts[1] === "export") {
						const rows = await exportAudit({
							action: url.searchParams.get("action"),
							since: url.searchParams.get("since"),
							limit: Number(url.searchParams.get("limit") ?? "5000"),
						});
						await recordAudit({
							actor,
							action: "audit.export",
							targetType: "instance",
							targetId: "audit",
							metadata: { rows: rows.length },
							ok: true,
						});
						return new Response(toCsv(rows), {
							headers: {
								"content-type": "text/csv; charset=utf-8",
								"content-disposition": `attachment; filename="ownauth-audit-${new Date().toISOString().slice(0, 10)}.csv"`,
								"cache-control": "no-store",
							},
						});
					}
					if (parts[0] === "events")
						return json(await listAudit({ limit: 200 }));
					if (parts[0] === "trust") return json(await trustReport());
					if (parts[0] === "configuration") return json(configView());
					if (parts[0] === "settings") return json(await readSettings());
					if (parts[0] === "roles") return json({ roles: adminRoles() });
					if (parts[0] === "sessions") return json(await listSessions(200));
					if (parts[0] === "api-keys") return json(await listApiKeys());

					if (parts[0] === "organizations" && parts.length === 1) {
						return json(await listOrganizations());
					}
					if (parts[0] === "organizations" && parts[1]) {
						const detail = await getOrganization(parts[1]);
						return detail
							? json(detail)
							: json({ error: "organization not found" }, 404);
					}

					if (parts[0] === "users" && parts.length === 1) {
						const state = (url.searchParams.get("state") ?? "all") as
							| "all"
							| "verified"
							| "unverified"
							| "banned"
							| "admin";
						const sort = (url.searchParams.get("sort") ?? "newest") as
							| "newest"
							| "oldest"
							| "email";
						return json(
							await listUsersFiltered({
								q: url.searchParams.get("q") ?? "",
								page: Number(url.searchParams.get("page") ?? "1"),
								state,
								sort,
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
				const [scope, id, action] = parts;

				try {
					// Bulk ban: one request, one audit row per user.
					if (scope === "users" && id === "bulk" && action === "ban") {
						const body = await readJson<{ ids?: string[]; reason?: string }>(
							request,
						);
						const ids = (body.ids ?? []).filter(
							(candidate) => candidate !== actor.id,
						);
						if (ids.length === 0)
							return json({ error: "no users selected" }, 400);
						let affected = 0;
						for (const userId of ids) {
							await banUser(request.headers, actor, userId, {
								reason: body.reason,
							});
							affected += 1;
						}
						return json({ ok: true, affected });
					}

					if (scope === "webhooks" && !id) {
						const body = await readJson<{
							url?: string;
							events?: string[];
							description?: string;
						}>(request);
						try {
							const endpoint = await createEndpoint({
								url: body.url ?? "",
								events: body.events ?? [],
								description: body.description,
							});
							await recordAudit({
								actor,
								action: "webhook.create",
								targetType: "webhook",
								targetId: endpoint.id,
								metadata: { url: endpoint.url, events: endpoint.events },
								ok: true,
							});
							return json(endpoint, 201);
						} catch (error) {
							return json(
								{
									error:
										error instanceof Error ? error.message : "invalid endpoint",
								},
								400,
							);
						}
					}

					if (scope === "webhooks" && id && action === "test") {
						const sent = await sendTestEvent(id);
						return sent
							? json({ ok: true })
							: json({ error: "endpoint not found" }, 404);
					}

					if (
						scope === "webhooks" &&
						id &&
						(action === "enable" || action === "disable")
					) {
						const changed = await setEndpointActive(id, action === "enable");
						if (!changed) return json({ error: "endpoint not found" }, 404);
						await recordAudit({
							actor,
							action: `webhook.${action}`,
							targetType: "webhook",
							targetId: id,
							ok: true,
						});
						return json({ ok: true });
					}

					if (scope === "webhooks" && id && action === "delete") {
						const removed = await deleteEndpoint(id);
						if (!removed) return json({ error: "endpoint not found" }, 404);
						await recordAudit({
							actor,
							action: "webhook.delete",
							targetType: "webhook",
							targetId: id,
							ok: true,
						});
						return json({ ok: true });
					}

					if (scope === "deliveries" && id && action === "replay") {
						const replayed = await replayDelivery(id);
						return replayed
							? json({ ok: true })
							: json({ error: "delivery not found" }, 404);
					}

					if (scope === "settings" && !id) {
						const body = await readJson<{ patch?: Partial<EditableSettings> }>(
							request,
						);
						const result = await saveSettings(body.patch ?? {});
						await recordAudit({
							actor,
							action: "settings.update",
							targetType: "instance",
							targetId: "config",
							metadata: { keys: Object.keys(body.patch ?? {}) },
							ok: true,
						});
						return json(result);
					}

					if (scope === "api-keys" && id === "create") {
						const body = await readJson<{ name?: string }>(request);
						const response = await fetch(
							`${internalOrigin()}/api/auth/api-key/create`,
							{
								method: "POST",
								headers: {
									"content-type": "application/json",
									cookie: request.headers.get("cookie") ?? "",
									origin: publicOrigin(),
								},
								body: JSON.stringify({ name: body.name ?? "key" }),
							},
						);
						const payload = await response.text();
						return new Response(payload, {
							status: response.status,
							headers: {
								"content-type": "application/json",
								"cache-control": "no-store",
							},
						});
					}

					if (scope === "api-keys" && id === "revoke" && action) {
						const response = await fetch(
							`${internalOrigin()}/api/auth/api-key/delete`,
							{
								method: "POST",
								headers: {
									"content-type": "application/json",
									cookie: request.headers.get("cookie") ?? "",
									origin: publicOrigin(),
								},
								body: JSON.stringify({ keyId: action }),
							},
						);
						return json({ ok: response.ok }, response.ok ? 200 : 400);
					}

					if (scope !== "users" || !id || !action)
						return json({ error: "not found" }, 404);
					if (id === actor.id && action !== "sessions") {
						return json({ error: "refusing to modify your own account" }, 400);
					}

					switch (action) {
						case "ban": {
							const body = await readJson<{ reason?: string; days?: number }>(
								request,
							);
							await banUser(request.headers, actor, id, body);
							return json({ ok: true });
						}
						case "unban":
							await unbanUser(request.headers, actor, id);
							return json({ ok: true });
						case "revoke-sessions":
							await revokeSessions(request.headers, actor, id);
							return json({ ok: true });
						case "role": {
							const body = await readJson<{ role?: string }>(request);
							if (!body.role) return json({ error: "role is required" }, 400);
							await setRole(request.headers, actor, id, body.role);
							return json({ ok: true });
						}
						case "delete":
							await removeUser(request.headers, actor, id);
							return json({ ok: true });
						case "impersonate": {
							const result = await impersonate(request.headers, actor, id);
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
