import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { getPool } from "@/lib/db";

export const WEBHOOK_EVENTS = [
	"user.created",
	"user.deleted",
	"user.banned",
	"user.unbanned",
	"user.password_changed",
	"session.revoked",
	"session.revoked_all",
	"organization.created",
	"organization.invitation_created",
	"organization.member_added",
	"organization.member_removed",
	"organization.member_role_changed",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number] | (string & {});

export interface WebhookEndpoint {
	id: string;
	url: string;
	secret: string;
	events: string[];
	description: string | null;
	active: boolean;
	created_at: string;
	last_status: number | null;
	last_attempt_at: string | null;
}

export interface WebhookDelivery {
	id: string;
	endpoint_id: string;
	url: string;
	event: string;
	status: "pending" | "delivered" | "failed";
	attempts: number;
	response_status: number | null;
	error: string | null;
	created_at: string;
	next_attempt_at: string;
	delivered_at: string | null;
}

/** Retry schedule, in seconds. Anything after the last entry is a permanent failure. */
const BACKOFF = [60, 300, 1800, 7200, 21600];
const MAX_ATTEMPTS = BACKOFF.length + 1;
const TIMEOUT_MS = 10_000;

const SELECT_ENDPOINT = `SELECT id, url, secret, events, description, active, created_at, last_status, last_attempt_at
	FROM ownauth.webhook_endpoint`;

export async function listEndpoints(): Promise<WebhookEndpoint[]> {
	const { rows } = await getPool().query<WebhookEndpoint>(
		`${SELECT_ENDPOINT} ORDER BY created_at DESC`,
	);
	return rows;
}

export async function createEndpoint(input: {
	url: string;
	events: string[];
	description?: string;
}): Promise<WebhookEndpoint> {
	const url = input.url.trim();
	if (!/^https?:\/\//.test(url)) {
		throw new Error("endpoint url must start with http:// or https://");
	}

	const events = [...new Set(input.events.filter(Boolean))];
	if (!events.length) throw new Error("subscribe to at least one event");

	const secret = `whsec_${randomBytes(24).toString("base64url")}`;
	const id = `whe_${randomUUID().replace(/-/g, "").slice(0, 20)}`;

	const { rows } = await getPool().query<WebhookEndpoint>(
		`INSERT INTO ownauth.webhook_endpoint (id, url, secret, events, description)
		 VALUES ($1, $2, $3, $4, $5)
		 RETURNING id, url, secret, events, description, active, created_at, last_status, last_attempt_at`,
		[id, url, secret, events, input.description?.trim() || null],
	);
	return rows[0];
}

export async function deleteEndpoint(id: string): Promise<boolean> {
	const { rowCount } = await getPool().query(
		"DELETE FROM ownauth.webhook_endpoint WHERE id = $1",
		[id],
	);
	return (rowCount ?? 0) > 0;
}

export async function setEndpointActive(
	id: string,
	active: boolean,
): Promise<boolean> {
	const { rowCount } = await getPool().query(
		"UPDATE ownauth.webhook_endpoint SET active = $2 WHERE id = $1",
		[id, active],
	);
	return (rowCount ?? 0) > 0;
}

export async function listDeliveries(limit = 100): Promise<WebhookDelivery[]> {
	const { rows } = await getPool().query<WebhookDelivery>(
		`SELECT d.id::text, d.endpoint_id, e.url, d.event, d.status, d.attempts,
		        d.response_status, d.error, d.created_at, d.next_attempt_at, d.delivered_at
		 FROM ownauth.webhook_delivery d
		 JOIN ownauth.webhook_endpoint e ON e.id = d.endpoint_id
		 ORDER BY d.created_at DESC
		 LIMIT $1`,
		[Math.min(Math.max(limit, 1), 500)],
	);
	return rows;
}

/**
 * Records one delivery row per subscribed, active endpoint and wakes the worker.
 * Never throws: a webhook problem must not fail the auth request that caused it.
 */
export async function emit(
	event: WebhookEvent,
	data: Record<string, unknown>,
): Promise<void> {
	try {
		const payload = {
			id: `evt_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
			type: event,
			createdAt: new Date().toISOString(),
			data,
		};

		const { rows } = await getPool().query<{ id: string }>(
			`SELECT id FROM ownauth.webhook_endpoint
			 WHERE active = true AND (events = '{}' OR $1 = ANY(events))`,
			[event],
		);
		if (!rows.length) return;

		for (const endpoint of rows) {
			await getPool().query(
				`INSERT INTO ownauth.webhook_delivery (endpoint_id, event, payload)
				 VALUES ($1, $2, $3)`,
				[endpoint.id, event, payload],
			);
		}
		scheduleFlush(250);
	} catch (error) {
		console.error(
			"webhook emit failed:",
			error instanceof Error ? error.message : error,
		);
	}
}

export function signPayload(
	secret: string,
	timestamp: number,
	body: string,
): string {
	return createHmac("sha256", secret)
		.update(`${timestamp}.${body}`)
		.digest("hex");
}

async function attempt(delivery: {
	id: string;
	endpoint_id: string;
	payload: unknown;
	attempts: number;
}): Promise<void> {
	const pool = getPool();
	const { rows } = await pool.query<{ url: string; secret: string }>(
		"SELECT url, secret FROM ownauth.webhook_endpoint WHERE id = $1",
		[delivery.endpoint_id],
	);
	const endpoint = rows[0];
	if (!endpoint) {
		await pool.query(
			`UPDATE ownauth.webhook_delivery SET status = 'failed', error = 'endpoint removed'
			 WHERE id = $1`,
			[delivery.id],
		);
		return;
	}

	const body = JSON.stringify(delivery.payload);
	const timestamp = Math.floor(Date.now() / 1000);
	const signature = signPayload(endpoint.secret, timestamp, body);
	const attempts = delivery.attempts + 1;

	let responseStatus: number | null = null;
	let error: string | null = null;

	try {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
		const response = await fetch(endpoint.url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"user-agent": "ownauth-webhooks/1",
				"x-ownauth-event": String(
					(delivery.payload as { type?: string }).type ?? "",
				),
				"x-ownauth-delivery": String(delivery.id),
				"x-ownauth-timestamp": String(timestamp),
				"x-ownauth-signature": `t=${timestamp},v1=${signature}`,
			},
			body,
			redirect: "manual",
			signal: controller.signal,
		});
		clearTimeout(timer);
		responseStatus = response.status;
	} catch (cause) {
		error = cause instanceof Error ? cause.message : String(cause);
	}

	const ok =
		responseStatus !== null && responseStatus >= 200 && responseStatus < 300;
	const delay = BACKOFF[attempts - 1];
	const exhausted = !ok && (!delay || attempts >= MAX_ATTEMPTS);

	await pool.query(
		`UPDATE ownauth.webhook_delivery
		 SET attempts = $2,
		     response_status = $3,
		     error = $4,
		     status = $5,
		     next_attempt_at = $6,
		     delivered_at = $7
		 WHERE id = $1`,
		[
			delivery.id,
			attempts,
			responseStatus,
			error ?? (ok ? null : `HTTP ${responseStatus}`),
			ok ? "delivered" : exhausted ? "failed" : "pending",
			new Date(Date.now() + (ok || exhausted ? 0 : (delay ?? 0) * 1000)),
			ok ? new Date() : null,
		],
	);

	await pool.query(
		"UPDATE ownauth.webhook_endpoint SET last_status = $2, last_attempt_at = now() WHERE id = $1",
		[delivery.endpoint_id, responseStatus],
	);
}

let flushing = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleFlush(delayMs: number): void {
	if (flushTimer) return;
	flushTimer = setTimeout(() => {
		flushTimer = null;
		void flush();
	}, delayMs);
}

/** Sends every delivery that is due. Safe to call concurrently: one flush at a time. */
export async function flush(): Promise<void> {
	if (flushing) return;
	flushing = true;
	try {
		const { rows } = await getPool().query<{
			id: string;
			endpoint_id: string;
			payload: unknown;
			attempts: number;
		}>(
			`SELECT id::text, endpoint_id, payload, attempts
			 FROM ownauth.webhook_delivery
			 WHERE status = 'pending' AND next_attempt_at <= now()
			 ORDER BY created_at
			 LIMIT 20`,
		);

		// claim rows so a second process cannot send them twice
		for (const row of rows) {
			await attempt(row);
		}
	} catch (error) {
		console.error(
			"webhook flush failed:",
			error instanceof Error ? error.message : error,
		);
	} finally {
		flushing = false;
	}
}

export async function replayDelivery(id: string): Promise<boolean> {
	const { rowCount } = await getPool().query(
		`UPDATE ownauth.webhook_delivery
		 SET status = 'pending', attempts = 0, next_attempt_at = now(), error = null
		 WHERE id = $1`,
		[id],
	);
	if (!rowCount) return false;
	scheduleFlush(50);
	return true;
}

export async function sendTestEvent(endpointId: string): Promise<boolean> {
	const { rows } = await getPool().query<{ id: string }>(
		"SELECT id FROM ownauth.webhook_endpoint WHERE id = $1",
		[endpointId],
	);
	if (!rows.length) return false;

	await getPool().query(
		`INSERT INTO ownauth.webhook_delivery (endpoint_id, event, payload)
		 VALUES ($1, $2, $3)`,
		[
			endpointId,
			"webhook.test",
			{
				id: `evt_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
				type: "webhook.test",
				createdAt: new Date().toISOString(),
				data: { message: "ownauth test delivery" },
			},
		],
	);
	await flush();
	return true;
}

let started = false;

/** Starts the retry loop. Called once after migrations. */
export function startWebhookWorker(): void {
	if (started) return;
	started = true;
	const tick = () => {
		void flush().finally(() => {
			setTimeout(tick, 5000).unref?.();
		});
	};
	setTimeout(tick, 5000).unref?.();
}
