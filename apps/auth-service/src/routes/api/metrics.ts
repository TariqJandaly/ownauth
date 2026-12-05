import { createFileRoute } from "@tanstack/react-router";
import { adminFromHeaders } from "@/lib/admin-session";
import { ensureReady } from "@/lib/bootstrap";
import { metrics, toPrometheus } from "@/lib/metrics";

/**
 * Aggregate counts for scrapers and dashboards.
 *
 * Allowed when the caller presents METRICS_TOKEN, or when an administrator is
 * signed in. With neither, the endpoint answers 401 rather than leaking the
 * size of the installation.
 */
async function authorized(request: Request): Promise<boolean> {
	const token = process.env.METRICS_TOKEN;
	const header = request.headers.get("authorization") ?? "";

	if (token && header.startsWith("Bearer ") && header.slice(7) === token)
		return true;
	if (await adminFromHeaders(request.headers)) return true;

	return false;
}

export const Route = createFileRoute("/api/metrics")({
	server: {
		handlers: {
			GET: async ({ request }: { request: Request }) => {
				await ensureReady();

				if (!(await authorized(request))) {
					return Response.json(
						{
							error: "metrics require METRICS_TOKEN or an admin session",
						},
						{ status: 401 },
					);
				}

				const snapshot = await metrics();
				const format = new URL(request.url).searchParams.get("format");

				if (format === "prometheus" || format === "text") {
					return new Response(toPrometheus(snapshot), {
						headers: {
							"content-type": "text/plain; version=0.0.4; charset=utf-8",
							"cache-control": "no-store",
						},
					});
				}

				return Response.json(snapshot, {
					headers: { "cache-control": "no-store" },
				});
			},
		},
	},
});
