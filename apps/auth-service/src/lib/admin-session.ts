import { getAuth } from "@/lib/auth";
import { getConfig } from "@/lib/config";

/**
 * Server-only admin identity checks. Kept apart from the server function that
 * route guards import: anything reachable from a component ends up in the
 * client bundle, and `getAuth` pulls in `pg`, which needs `Buffer`. That leak
 * fails at hydration with "Buffer is not defined" and no other symptom.
 */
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

export async function adminFromHeaders(
	headers: Headers,
): Promise<AdminIdentity | null> {
	const session = await getAuth().api.getSession({ headers });
	if (!session) return null;
	const role = (session.user as { role?: string | null }).role ?? "";
	if (!adminRoles().includes(role)) return null;
	return { id: session.user.id, email: session.user.email, role };
}
