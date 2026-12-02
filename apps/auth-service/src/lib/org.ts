/** Shared helpers for the organization components. */

export function slugify(value: string): string {
	return value
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9\s-]/g, "")
		.replace(/\s+/g, "-")
		.replace(/-+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 48);
}

const ROLE_STYLES: Record<string, string> = {
	owner: "border-transparent bg-primary text-primary-foreground",
	admin: "border-transparent bg-secondary text-secondary-foreground",
	member: "border-border bg-transparent",
};

export function roleBadgeClass(role: string): string {
	return ROLE_STYLES[role] ?? "border-border bg-muted text-muted-foreground";
}

/** Roles that own the organization and cannot be removed by an admin. */
export function isProtectedRole(role: string): boolean {
	return role === "owner";
}

export function initials(
	name: string | null | undefined,
	email?: string,
): string {
	const source = (name ?? email ?? "?").trim();
	const parts = source.split(/\s+/).filter(Boolean);
	if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
	return source.slice(0, 2).toUpperCase();
}

/**
 * Runtime role names for an organization. Fetched through the public API rather
 * than the typed client, because the client only knows the roles that existed
 * when its types were generated.
 */
export async function fetchRoleNames(
	organizationId: string,
): Promise<string[]> {
	try {
		const response = await fetch(
			`/api/auth/organization/list-roles?organizationId=${encodeURIComponent(organizationId)}`,
			{ credentials: "include", headers: { accept: "application/json" } },
		);
		if (!response.ok) return [];
		const body = (await response.json()) as Array<{ role?: string }>;
		return Array.isArray(body)
			? body.map((row) => row.role).filter((r): r is string => Boolean(r))
			: [];
	} catch {
		return [];
	}
}
