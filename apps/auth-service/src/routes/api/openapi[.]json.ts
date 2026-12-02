import { createFileRoute } from "@tanstack/react-router";
import { ensureReady } from "@/lib/bootstrap";
import { getConfig } from "@/lib/config";

/**
 * The spec at a path we own, not at the plugin's internal route. Documented
 * paths are an API commitment; the plugin's location is an implementation
 * detail that can move between versions.
 */
export const Route = createFileRoute("/api/openapi.json")({
	server: {
		handlers: {
			GET: async () => {
				const { config } = getConfig();
				if (!config.plugins.openAPI) {
					return Response.json(
						{ error: "the openAPI plugin is not enabled in config" },
						{ status: 404 },
					);
				}

				await ensureReady();
				const base = (process.env.BASE_URL ?? "").replace(/\/$/, "");
				const upstream = await fetch(
					`${base}/api/auth/open-api/generate-schema`,
					{
						headers: { accept: "application/json" },
					},
				);
				const body = await upstream.text();
				return new Response(body, {
					status: upstream.status,
					headers: {
						"content-type": "application/json",
						"cache-control": "public, max-age=300",
					},
				});
			},
		},
	},
});
