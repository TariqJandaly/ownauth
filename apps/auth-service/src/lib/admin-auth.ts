import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { getAuth } from "@/lib/auth";
import { ensureReady } from "@/lib/bootstrap";
import { getConfig } from "@/lib/config";

export interface AdminIdentity {
	id: string;
	email: string;
	role: string;
}

export function adminRoles(): string[] {
	const { config } = getConfig();
	return config.plugins.admin?.adminRoles ?? ["admin"];
}

export function adminEnabled(): boolean {
	return Boolean(getConfig().config.plugins.admin);
}

/**
 * One definition of "may open the console", used by the route guard and by
 * every admin API call. The role comes from the session row, never from a
 * header or a query parameter.
 */
export async function adminFromHeaders(
	headers: Headers,
): Promise<AdminIdentity | null> {
	const session = await getAuth().api.getSession({ headers });
	if (!session) return null;
	const role = (session.user as { role?: string | null }).role ?? "";
	if (!adminRoles().includes(role)) return null;
	return { id: session.user.id, email: session.user.email, role };
}

/**
 * Server-side route guard. No arguments, because the request headers are
 * ambient on the server — and that is the only shape of server function whose
 * signature this framework version does not leave to guesswork.
 */
export const readAdmin = createServerFn({ method: "GET" }).handler(async () => {
	await ensureReady();
	return adminFromHeaders(getRequestHeaders());
});
