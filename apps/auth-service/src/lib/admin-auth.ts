import { createServerFn } from "@tanstack/react-start";
import type { AdminIdentity } from "@/lib/admin-session";

/**
 * Route guard for the console. Everything it needs is imported inside the
 * handler so this module stays importable from components: a static import of
 * the auth instance would drag `pg` into the browser bundle and break
 * hydration on every page that touches the console.
 */
export const readAdmin = createServerFn({ method: "GET" }).handler(
	async (): Promise<AdminIdentity | null> => {
		const [{ getRequestHeaders }, { ensureReady }, { adminFromHeaders }] =
			await Promise.all([
				import("@tanstack/react-start/server"),
				import("@/lib/bootstrap"),
				import("@/lib/admin-session"),
			]);
		await ensureReady();
		return adminFromHeaders(getRequestHeaders());
	},
);
