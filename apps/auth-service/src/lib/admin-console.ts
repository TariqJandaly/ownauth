import { getConfig } from "@/lib/config";
import { getPool } from "@/lib/db";

/**
 * Read models the console needs beyond the users list: organizations, every
 * session, the resolved configuration, and the API keys the apiKey plugin is
 * already issuing but nothing showed.
 */
function authSchema(): string {
	const { config } = getConfig();
	return config.database.mode === "schema"
		? `"${config.database.schema}"`
		: "public";
}

export interface AdminOrganizationRow {
	id: string;
	name: string;
	slug: string | null;
	createdAt: string;
	members: number;
	roleCount: number;
	ownerEmail: string | null;
}

export async function listOrganizations(): Promise<AdminOrganizationRow[]> {
	const schema = authSchema();
	const { rows } = await getPool().query<AdminOrganizationRow>(
		`SELECT o.id, o.name, o.slug, o."createdAt"::text AS "createdAt",
		        (SELECT count(*)::int FROM ${schema}."member" m WHERE m."organizationId" = o.id) AS members,
		        (SELECT count(*)::int FROM ${schema}."organizationRole" r WHERE r."organizationId" = o.id) AS "roleCount",
		        (SELECT u.email FROM ${schema}."member" m
		           JOIN ${schema}."user" u ON u.id = m."userId"
		          WHERE m."organizationId" = o.id AND m.role = 'owner' LIMIT 1) AS "ownerEmail"
		   FROM ${schema}.organization o
		  ORDER BY o."createdAt" DESC`,
	);
	return rows;
}

export interface AdminOrganizationDetail {
	organization: AdminOrganizationRow;
	members: Array<{
		id: string;
		email: string;
		name: string | null;
		role: string;
		joinedAt: string;
	}>;
	invitations: Array<{
		id: string;
		email: string;
		role: string;
		status: string;
		expiresAt: string;
	}>;
	roles: Array<{
		role: string;
		permission: Record<string, string[]>;
		custom: boolean;
	}>;
}

export async function getOrganization(
	id: string,
): Promise<AdminOrganizationDetail | null> {
	const schema = authSchema();
	const pool = getPool();

	const org = await pool.query<AdminOrganizationRow>(
		`SELECT o.id, o.name, o.slug, o."createdAt"::text AS "createdAt",
		        (SELECT count(*)::int FROM ${schema}."member" m WHERE m."organizationId" = o.id) AS members,
		        (SELECT count(*)::int FROM ${schema}."organizationRole" r WHERE r."organizationId" = o.id) AS "roleCount",
		        (SELECT u.email FROM ${schema}."member" m JOIN ${schema}."user" u ON u.id = m."userId"
		          WHERE m."organizationId" = o.id AND m.role = 'owner' LIMIT 1) AS "ownerEmail"
		   FROM ${schema}.organization o WHERE o.id = $1`,
		[id],
	);
	if (!org.rows[0]) return null;

	const [members, invitations, roles] = await Promise.all([
		pool.query(
			`SELECT m.id, u.email, u.name, m.role, m."createdAt"::text AS "joinedAt"
			   FROM ${schema}."member" m JOIN ${schema}."user" u ON u.id = m."userId"
			  WHERE m."organizationId" = $1 ORDER BY m."createdAt"`,
			[id],
		),
		pool.query(
			`SELECT id, email, role, status, "expiresAt"::text AS "expiresAt"
			   FROM ${schema}.invitation WHERE "organizationId" = $1 ORDER BY "expiresAt" DESC`,
			[id],
		),
		pool.query(
			`SELECT role, permission FROM ${schema}."organizationRole" WHERE "organizationId" = $1 ORDER BY role`,
			[id],
		),
	]);

	return {
		organization: org.rows[0],
		members: members.rows as AdminOrganizationDetail["members"],
		invitations: invitations.rows as AdminOrganizationDetail["invitations"],
		roles: [
			...(["owner", "admin", "member"] as const).map((role) => ({
				role,
				permission: {} as Record<string, string[]>,
				custom: false,
			})),
			...roles.rows.map(
				(row: { role: string; permission: Record<string, string[]> }) => ({
					role: row.role,
					permission: row.permission ?? {},
					custom: true,
				}),
			),
		],
	};
}

export interface AdminSessionListRow {
	id: string;
	userId: string;
	email: string;
	createdAt: string;
	expiresAt: string;
	ipAddress: string | null;
	userAgent: string | null;
	impersonatedBy: string | null;
	active: boolean;
}

export async function listSessions(
	limit = 100,
): Promise<AdminSessionListRow[]> {
	const schema = authSchema();
	const { rows } = await getPool().query<AdminSessionListRow>(
		`SELECT s.id, s."userId", u.email, s."createdAt"::text AS "createdAt",
		        s."expiresAt"::text AS "expiresAt", s."ipAddress", s."userAgent",
		        s."impersonatedBy", (s."expiresAt" > now()) AS active
		   FROM ${schema}.session s JOIN ${schema}."user" u ON u.id = s."userId"
		  ORDER BY s."createdAt" DESC LIMIT $1`,
		[Math.min(500, Math.max(1, limit))],
	);
	return rows;
}

export interface AdminConfigView {
	branding: { name: string; accent: string; accentDark: string | null };
	auth: {
		emailPassword: { enabled: boolean; requireEmailVerification: boolean };
		session: { expiresIn: number; updateAge: number };
		social: string[];
	};
	email: { provider: string; from: string | null; host: string | null };
	database: { mode: string; schema: string };
	plugins: string[];
	organization: {
		dynamicAccessControl: boolean;
		accessControl: Record<string, string[]>;
	};
	source: string;
}

/**
 * The resolved configuration, as the process sees it. Secrets are never part of
 * this view: it answers "what is this instance doing", not "give me the keys".
 */
export function configView(): AdminConfigView {
	const { config, source, enabledPlugins } = getConfig();
	const organization = config.plugins.organization ?? {};
	return {
		branding: {
			name: config.branding.name,
			accent: config.branding.accent,
			accentDark: config.branding.accentDark ?? null,
		},
		auth: {
			emailPassword: {
				enabled: config.auth.emailPassword.enabled,
				requireEmailVerification:
					config.auth.emailPassword.requireEmailVerification,
			},
			session: {
				expiresIn: config.auth.session.expiresIn,
				updateAge: config.auth.session.updateAge,
			},
			social: Object.keys(config.auth.social ?? {}),
		},
		email: {
			provider: config.email.provider,
			from: config.email.from ?? null,
			host: config.email.host ?? null,
		},
		database: { mode: config.database.mode, schema: config.database.schema },
		plugins: enabledPlugins,
		organization: {
			dynamicAccessControl: Boolean(organization.dynamicAccessControl),
			accessControl: (organization.accessControl ?? {}) as Record<
				string,
				string[]
			>,
		},
		source,
	};
}

export interface AdminApiKeyRow {
	id: string;
	name: string | null;
	start: string | null;
	prefix: string | null;
	enabled: boolean;
	createdAt: string;
	expiresAt: string | null;
	lastRequest: string | null;
	referenceId: string | null;
}

export async function listApiKeys(): Promise<AdminApiKeyRow[]> {
	const schema = authSchema();
	const { rows } = await getPool()
		.query<AdminApiKeyRow>(
			`SELECT id, name, start, prefix, COALESCE(enabled, true) AS enabled,
		        "createdAt"::text AS "createdAt", "expiresAt"::text AS "expiresAt",
		        "lastRequest"::text AS "lastRequest", "referenceId"
		   FROM ${schema}.apikey ORDER BY "createdAt" DESC`,
		)
		.catch(() => ({ rows: [] as AdminApiKeyRow[] }));
	return rows;
}

export interface UserFilters {
	q?: string;
	page?: number;
	perPage?: number;
	state?: "all" | "verified" | "unverified" | "banned" | "admin";
	sort?: "newest" | "oldest" | "email";
}

export interface UserPageResult {
	users: Array<{
		id: string;
		name: string | null;
		email: string;
		emailVerified: boolean;
		role: string | null;
		banned: boolean;
		createdAt: string;
		activeSessions: number;
		orgCount: number;
	}>;
	total: number;
	page: number;
	pages: number;
	perPage: number;
}

/**
 * The users table's read model: filters and ordering are server-side so a page
 * of 20 is a page of 20, not the first 20 of everything.
 */
export async function listUsersFiltered(
	filters: UserFilters,
): Promise<UserPageResult> {
	const schema = authSchema();
	const perPage = Math.min(100, Math.max(1, filters.perPage ?? 25));
	const page = Math.max(1, Math.floor(filters.page ?? 1));
	const q = (filters.q ?? "").trim();
	const like = `%${q}%`;

	const state = filters.state ?? "all";
	const conditions = [
		"($1 = '' OR u.email ILIKE $2 OR COALESCE(u.name, '') ILIKE $2)",
	];
	if (state === "verified") conditions.push('u."emailVerified"');
	if (state === "unverified") conditions.push('NOT u."emailVerified"');
	if (state === "banned") conditions.push("COALESCE(u.banned, false)");
	if (state === "admin")
		conditions.push("u.role IS NOT NULL AND u.role <> 'user'");
	const where = conditions.join(" AND ");

	const order =
		filters.sort === "oldest"
			? 'u."createdAt" ASC'
			: filters.sort === "email"
				? "u.email ASC"
				: 'u."createdAt" DESC';

	const pool = getPool();
	const [rows, total] = await Promise.all([
		pool.query(
			`SELECT u.id, u.name, u.email, u."emailVerified", u.role,
			        COALESCE(u.banned, false) AS banned, u."createdAt"::text AS "createdAt",
			        (SELECT count(*)::int FROM ${schema}.session s
			           WHERE s."userId" = u.id AND s."expiresAt" > now()) AS "activeSessions",
			        (SELECT count(*)::int FROM ${schema}."member" m WHERE m."userId" = u.id) AS "orgCount"
			   FROM ${schema}."user" u
			  WHERE ${where}
			  ORDER BY ${order}
			  LIMIT $3 OFFSET $4`,
			[q, like, perPage, (page - 1) * perPage],
		),
		pool.query<{ n: number }>(
			`SELECT count(*)::int AS n FROM ${schema}."user" u WHERE ${where}`,
			[q, like],
		),
	]);

	const totalCount = total.rows[0]?.n ?? 0;
	return {
		users: rows.rows as UserPageResult["users"],
		total: totalCount,
		page,
		pages: Math.max(1, Math.ceil(totalCount / perPage)),
		perPage,
	};
}
