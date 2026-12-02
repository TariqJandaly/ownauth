import { passkeyClient } from "@better-auth/passkey/client";
import { adminClient, organizationClient } from "better-auth/client/plugins";
import { twoFactorClient } from "better-auth/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Points at the ownauth instance. In a customer's app this is NOT the app's own
 * origin — the components run on their site and talk to your auth service.
 *
 * Resolution order:
 *   1. `createOwnAuthClient(url)` — explicit, when you import the factory
 *   2. `globalThis.__OWNAUTH_URL__` — set once in the host app's HTML
 *   3. `import.meta.env.VITE_OWNAUTH_URL` — Vite/Astro/Nuxt/SvelteKit
 *   4. the current origin — correct only when the service serves its own preview UI
 */
declare global {
	// biome-ignore lint/style/useNamingConvention: global set by the host app
	var __OWNAUTH_URL__: string | undefined;
}

export function resolveOwnAuthUrl(explicit?: string): string | undefined {
	if (explicit) return explicit;
	if (typeof globalThis !== "undefined" && globalThis.__OWNAUTH_URL__) {
		return globalThis.__OWNAUTH_URL__;
	}
	const fromEnv = (import.meta as { env?: Record<string, string | undefined> })
		.env?.VITE_OWNAUTH_URL;
	if (fromEnv) return fromEnv;
	return typeof window !== "undefined" ? window.location.origin : undefined;
}

export function createOwnAuthClient(baseURL?: string) {
	return createAuthClient({
		baseURL: resolveOwnAuthUrl(baseURL),
		// Cross-origin: the session cookie only travels if credentials are included.
		fetchOptions: { credentials: "include" },
		plugins: [
			twoFactorClient(),
			passkeyClient(),
			adminClient(),
			organizationClient(),
		],
	});
}

export const authClient = createOwnAuthClient();
export type AuthClient = typeof authClient;
