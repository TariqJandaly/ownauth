import { getConfig } from "@/lib/config";
import { getPool } from "@/lib/db";

/**
 * Read models for the admin console. Plain SQL against the auth schema: the
 * console is the one place that is allowed to look at the tables directly, and
 * it needs joins (sessions, memberships) that the auth API does not expose.
 */
function authSchema(): string {
	const { config } = getConfig();
	return config.database.mode === "schema"
		? `"${config.database.schema}"`
		: "public";
}

export interface AdminUserRow {
	id: string;
	name: string | null;
	email: string;
	emailVerified: boolean;
	role: string | null;
	banned: boolean;
	banReason: string | null;
	banExpires: string | null;
	createdAt: string;
	activeSessions: number;
	orgCount: number;
}

export interface AdminUserPage {
	users: AdminUserRow[];
	total: number;
	page: number;
	perPage: number;
	pages: number;
}

const PER_PAGE = 20;

export async function listUsers(query: {
	q?: string;
	page?: number;
}): Promise<AdminUserPage> {
	const schema = authSchema();
	const q = (query.q ?? "").trim();
	const page = Math.max(1, Math.floor(query.page ?? 1));
	const like = `%${q}%`;

	const [rows, total] = await Promise.all([
		getPool().query<AdminUserRow>(
			`SELECT u.id,
			        u.name,
			        u.email,
			        u."emailVerified",
			        u.role,
			        COALESCE(u.banned, false) AS banned,
			        u."banReason",
			        u."banExpires"::text AS "banExpires",
			        u."createdAt"::text AS "createdAt",
			        (SELECT count(*)::int FROM ${schema}.session s
			           WHERE s."userId" = u.id AND s."expiresAt" > now()) AS "activeSessions",
			        (SELECT count(*)::int FROM ${schema}."member" m
			           WHERE m."userId" = u.id) AS "orgCount"
			   FROM ${schema}."user" u
			  WHERE $1 = '' OR u.email ILIKE $2 OR COALESCE(u.name, '') ILIKE $2
			  ORDER BY u."createdAt" DESC
			  LIMIT $3 OFFSET $4`,
			[q, like, PER_PAGE, (page - 1) * PER_PAGE],
		),
		getPool().query<{ n: number }>(
			`SELECT count(*)::int AS n FROM ${schema}."user" u
			  WHERE $1 = '' OR u.email ILIKE $2 OR COALESCE(u.name, '') ILIKE $2`,
			[q, like],
		),
	]);

	const totalCount = total.rows[0]?.n ?? 0;
	return {
		users: rows.rows,
		total: totalCount,
		page,
		perPage: PER_PAGE,
		pages: Math.max(1, Math.ceil(totalCount / PER_PAGE)),
	};
}

export interface AdminSessionRow {
	id: string;
	createdAt: string;
	expiresAt: string;
	ipAddress: string | null;
	userAgent: string | null;
	impersonatedBy: string | null;
	active: boolean;
}

export interface AdminUserDetail {
	user: AdminUserRow;
	sessions: AdminSessionRow[];
	accounts: { id: string; providerId: string; createdAt: string }[];
	organizations: {
		id: string;
		name: string;
		slug: string | null;
		role: string;
	}[];
	audit: AdminAuditRow[];
}

export async function getUserDetail(
	id: string,
): Promise<AdminUserDetail | null> {
	const schema = authSchema();
	const pool = getPool();

	const user = await pool.query<AdminUserRow>(
		`SELECT u.id, u.name, u.email, u."emailVerified", u.role,
		        COALESCE(u.banned, false) AS banned, u."banReason",
		        u."banExpires"::text AS "banExpires", u."createdAt"::text AS "createdAt",
		        (SELECT count(*)::int FROM ${schema}.session s
		           WHERE s."userId" = u.id AND s."expiresAt" > now()) AS "activeSessions",
		        (SELECT count(*)::int FROM ${schema}."member" m
		           WHERE m."userId" = u.id) AS "orgCount"
		   FROM ${schema}."user" u WHERE u.id = $1`,
		[id],
	);
	if (!user.rows[0]) return null;

	const [sessions, accounts, orgs, audit] = await Promise.all([
		pool.query<AdminSessionRow>(
			`SELECT s.id, s."createdAt"::text AS "createdAt", s."expiresAt"::text AS "expiresAt",
			        s."ipAddress", s."userAgent", s."impersonatedBy",
			        (s."expiresAt" > now()) AS active
			   FROM ${schema}.session s WHERE s."userId" = $1
			  ORDER BY s."createdAt" DESC LIMIT 25`,
			[id],
		),
		pool.query(
			`SELECT id, "providerId", "createdAt"::text AS "createdAt"
			   FROM ${schema}.account WHERE "userId" = $1 ORDER BY "createdAt"`,
			[id],
		),
		pool.query(
			`SELECT o.id, o.name, o.slug, m.role
			   FROM ${schema}."member" m JOIN ${schema}.organization o ON o.id = m."organizationId"
			  WHERE m."userId" = $1 ORDER BY o.name`,
			[id],
		),
		listAudit({ targetId: id, limit: 10 }),
	]);

	return {
		user: user.rows[0],
		sessions: sessions.rows,
		accounts: accounts.rows,
		organizations: orgs.rows as AdminUserDetail["organizations"],
		audit,
	};
}

export interface AdminAuditRow {
	id: string;
	actorId: string | null;
	actorEmail: string | null;
	action: string;
	targetType: string | null;
	targetId: string | null;
	metadata: Record<string, unknown>;
	createdAt: string;
}

export async function listAudit(
	options: { targetId?: string; limit?: number } = {},
): Promise<AdminAuditRow[]> {
	const schema = authSchema();
	const limit = Math.min(200, Math.max(1, options.limit ?? 50));
	const { rows } = await getPool().query<AdminAuditRow>(
		`SELECT e.id::text, e.actor_id AS "actorId", u.email AS "actorEmail", e.action,
		        e.target_type AS "targetType", e.target_id AS "targetId", e.metadata,
		        e.created_at::text AS "createdAt"
		   FROM ownauth.audit_event e
		   LEFT JOIN ${schema}."user" u ON u.id = e.actor_id
		  WHERE ($1::text IS NULL OR e.target_id = $1)
		  ORDER BY e.created_at DESC, e.id DESC
		  LIMIT $2`,
		[options.targetId ?? null, limit],
	);
	return rows;
}

export interface AdminOverview {
	users: number;
	banned: number;
	verified: number;
	activeSessions: number;
	organizations: number;
	signups7d: number;
	events24h: number;
	recent: AdminAuditRow[];
}

export async function getOverview(): Promise<AdminOverview> {
	const schema = authSchema();
	const pool = getPool();

	const { rows } = await pool.query<Record<string, number>>(
		`SELECT
		   (SELECT count(*)::int FROM ${schema}."user") AS users,
		   (SELECT count(*)::int FROM ${schema}."user" WHERE COALESCE(banned, false)) AS banned,
		   (SELECT count(*)::int FROM ${schema}."user" WHERE "emailVerified") AS verified,
		   (SELECT count(*)::int FROM ${schema}.session WHERE "expiresAt" > now()) AS "activeSessions",
		   (SELECT count(*)::int FROM ${schema}.organization) AS organizations,
		   (SELECT count(*)::int FROM ${schema}."user" WHERE "createdAt" > now() - interval '7 days') AS "signups7d",
		   (SELECT count(*)::int FROM ownauth.audit_event WHERE created_at > now() - interval '24 hours') AS "events24h"`,
	);

	const recent = await listAudit({ limit: 8 });
	const row = rows[0] ?? {};
	return {
		users: row.users ?? 0,
		banned: row.banned ?? 0,
		verified: row.verified ?? 0,
		activeSessions: row.activeSessions ?? 0,
		organizations: row.organizations ?? 0,
		signups7d: row.signups7d ?? 0,
		events24h: row.events24h ?? 0,
		recent,
	};
}

export interface AuditExportRow {
	id: string;
	createdAt: string;
	actorEmail: string | null;
	actorId: string | null;
	action: string;
	targetType: string | null;
	targetId: string | null;
	ok: boolean;
	metadata: unknown;
}

/** Rows for the CSV export: same table, higher ceiling, optional filters. */
export async function exportAudit(
	options: {
		action?: string | null;
		since?: string | null;
		limit?: number;
	} = {},
): Promise<AuditExportRow[]> {
	const schema = authSchema();
	const limit = Math.min(10000, Math.max(1, options.limit ?? 5000));
	const { rows } = await getPool().query<AuditExportRow>(
		`SELECT e.id::text, e.created_at::text AS "createdAt", u.email AS "actorEmail",
		        e.actor_id AS "actorId", e.action, e.target_type AS "targetType",
		        e.target_id AS "targetId", e.metadata
		   FROM ownauth.audit_event e
		   LEFT JOIN ${schema}."user" u ON u.id = e.actor_id
		  WHERE ($1::text IS NULL OR e.action = $1)
		    AND ($2::timestamptz IS NULL OR e.created_at >= $2::timestamptz)
		  ORDER BY e.created_at DESC, e.id DESC
		  LIMIT $3`,
		[options.action ?? null, options.since ?? null, limit],
	);
	return rows as AuditExportRow[];
}

const csvCell = (value: unknown): string => {
	if (value === null || value === undefined) return "";
	const text =
		typeof value === "object" ? JSON.stringify(value) : String(value);
	return `"${text.replace(/"/g, '""')}"`;
};

/** RFC 4180 enough: quote everything, double the quotes, one row per line. */
export function toCsv(rows: AuditExportRow[]): string {
	const header = [
		"id",
		"created_at",
		"actor_email",
		"actor_id",
		"action",
		"target_type",
		"target_id",
		"metadata",
	];
	const lines = rows.map((row) =>
		[
			row.id,
			row.createdAt,
			row.actorEmail,
			row.actorId,
			row.action,
			row.targetType,
			row.targetId,
			row.metadata,
		]
			.map(csvCell)
			.join(","),
	);
	return `${[header.join(","), ...lines].join("\n")}\n`;
}
