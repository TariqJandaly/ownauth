import { getPool } from "@/lib/db";

/**
 * Aggregate counts for whatever monitoring the operator already runs.
 *
 * Deliberately no personal data: totals, statuses and latencies. A dashboard
 * that needs an email address is a database client, not a metrics endpoint.
 */
export interface MetricsSnapshot {
	generatedAt: string;
	users: { total: number; verified: number; banned: number; admins: number };
	sessions: { total: number; active: number };
	organizations: { total: number; members: number; invitationsPending: number };
	apiKeys: { enabled: number };
	webhooks: {
		endpoints: number;
		activeEndpoints: number;
		delivered24h: number;
		failed24h: number;
		pending: number;
	};
	audit: { events24h: number };
	database: { latencyMs: number };
}

type Counts = Record<string, string>;

export async function metrics(): Promise<MetricsSnapshot> {
	const pool = getPool();
	const started = Date.now();

	const { rows } = await pool.query<Counts>(`
    SELECT
      (SELECT count(*) FROM "user") AS users_total,
      (SELECT count(*) FROM "user" WHERE "emailVerified" = true) AS users_verified,
      (SELECT count(*) FROM "user" WHERE banned = true) AS users_banned,
      (SELECT count(*) FROM "user" WHERE role = 'admin') AS users_admins,
      (SELECT count(*) FROM "session") AS sessions_total,
      (SELECT count(*) FROM "session" WHERE "expiresAt" > now()) AS sessions_active,
      (SELECT count(*) FROM "organization") AS orgs_total,
      (SELECT count(*) FROM "member") AS org_members,
      (SELECT count(*) FROM "invitation" WHERE status = 'pending') AS invites_pending,
      (SELECT count(*) FROM "apikey" WHERE enabled = true) AS keys_enabled,
      (SELECT count(*) FROM ownauth.webhook_endpoint) AS hooks_total,
      (SELECT count(*) FROM ownauth.webhook_endpoint WHERE active = true) AS hooks_active,
      (SELECT count(*) FROM ownauth.webhook_delivery WHERE status = 'delivered' AND created_at > now() - interval '24 hours') AS hooks_delivered,
      (SELECT count(*) FROM ownauth.webhook_delivery WHERE status = 'failed' AND created_at > now() - interval '24 hours') AS hooks_failed,
      (SELECT count(*) FROM ownauth.webhook_delivery WHERE status = 'pending') AS hooks_pending,
      (SELECT count(*) FROM ownauth.audit_event WHERE created_at > now() - interval '24 hours') AS audit_24h
  `);

	const counts = rows[0] ?? ({} as Counts);
	const value = (key: string) => Number(counts[key] ?? 0);

	return {
		generatedAt: new Date().toISOString(),
		users: {
			total: value("users_total"),
			verified: value("users_verified"),
			banned: value("users_banned"),
			admins: value("users_admins"),
		},
		sessions: {
			total: value("sessions_total"),
			active: value("sessions_active"),
		},
		organizations: {
			total: value("orgs_total"),
			members: value("org_members"),
			invitationsPending: value("invites_pending"),
		},
		apiKeys: { enabled: value("keys_enabled") },
		webhooks: {
			endpoints: value("hooks_total"),
			activeEndpoints: value("hooks_active"),
			delivered24h: value("hooks_delivered"),
			failed24h: value("hooks_failed"),
			pending: value("hooks_pending"),
		},
		audit: { events24h: value("audit_24h") },
		database: { latencyMs: Date.now() - started },
	};
}

/** Prometheus text exposition, for scrapers that do not want to parse JSON. */
export function toPrometheus(snapshot: MetricsSnapshot): string {
	const lines: string[] = [];
	const add = (name: string, help: string, value: number) => {
		lines.push(
			`# HELP ownauth_${name} ${help}`,
			`# TYPE ownauth_${name} gauge`,
			`ownauth_${name} ${value}`,
		);
	};

	add("users_total", "Accounts in this instance", snapshot.users.total);
	add(
		"users_verified",
		"Accounts with a verified address",
		snapshot.users.verified,
	);
	add("users_banned", "Banned accounts", snapshot.users.banned);
	add("users_admins", "Accounts with the admin role", snapshot.users.admins);
	add("sessions_total", "Sessions in the table", snapshot.sessions.total);
	add("sessions_active", "Unexpired sessions", snapshot.sessions.active);
	add("organizations_total", "Organizations", snapshot.organizations.total);
	add(
		"organization_members_total",
		"Memberships",
		snapshot.organizations.members,
	);
	add(
		"invitations_pending",
		"Invitations awaiting acceptance",
		snapshot.organizations.invitationsPending,
	);
	add("api_keys_enabled", "Enabled API keys", snapshot.apiKeys.enabled);
	add(
		"webhook_endpoints_total",
		"Webhook endpoints",
		snapshot.webhooks.endpoints,
	);
	add(
		"webhook_endpoints_active",
		"Active webhook endpoints",
		snapshot.webhooks.activeEndpoints,
	);
	add(
		"webhook_delivered_24h",
		"Deliveries in the last 24 hours",
		snapshot.webhooks.delivered24h,
	);
	add(
		"webhook_failed_24h",
		"Permanent failures in the last 24 hours",
		snapshot.webhooks.failed24h,
	);
	add(
		"webhook_pending",
		"Deliveries waiting to be sent",
		snapshot.webhooks.pending,
	);
	add(
		"audit_events_24h",
		"Audit rows in the last 24 hours",
		snapshot.audit.events24h,
	);
	add(
		"database_latency_ms",
		"Time taken to run the metrics query",
		snapshot.database.latencyMs,
	);

	return `${lines.join("\n")}\n`;
}
