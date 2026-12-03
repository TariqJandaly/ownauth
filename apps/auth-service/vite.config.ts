import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

const config = defineConfig({
	resolve: { tsconfigPaths: true },
	plugins: [
		nitro({
			rollupConfig: { external: [/^@sentry\//] },
			// Baseline hardening. HSTS and a full CSP belong at the TLS terminator,
			// where the deployment knows its own hostnames.
			routeRules: {
				"/**": {
					headers: {
						"x-content-type-options": "nosniff",
						"x-frame-options": "DENY",
						"referrer-policy": "strict-origin-when-cross-origin",
						"permissions-policy": "camera=(), microphone=(), geolocation=()",
					},
				},
			},
		}),
		tailwindcss(),
		tanstackStart(),
		viteReact(),
	],
});

export default config;
