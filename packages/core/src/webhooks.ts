import { createHmac } from "node:crypto";

/**
 * Webhook primitives shared by the service and its tests.
 *
 * Kept in `core` rather than the service so they can be exercised without a
 * database or a running server: the signature is the part a receiver verifies,
 * and a wrong one is silent until an integrator notices nothing works.
 */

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

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/** Retry schedule in seconds. Six attempts in total, the last one six hours later. */
export const RETRY_SCHEDULE = [60, 300, 1800, 7200, 21600] as const;

export const MAX_ATTEMPTS = RETRY_SCHEDULE.length + 1;

/**
 * HMAC-SHA256 over `<timestamp>.<body>`, hex encoded.
 *
 * The timestamp is inside the signed payload on purpose: a receiver can reject
 * anything older than a few minutes, which makes a captured request useless.
 */
export function signPayload(secret: string, timestamp: number, body: string): string {
	return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/** `t=<unix>,v1=<hex>`, the shape the x-ownauth-signature header carries. */
export function signatureHeader(secret: string, timestamp: number, body: string): string {
	return `t=${timestamp},v1=${signPayload(secret, timestamp, body)}`;
}

/** True when the header matches the body and the timestamp is inside the window. */
export function verifySignature(input: {
	secret: string;
	header: string;
	body: string;
	nowSeconds?: number;
	toleranceSeconds?: number;
}): boolean {
	const parts = Object.fromEntries(
		input.header.split(",").map((part) => part.split("=") as [string, string]),
	);
	const timestamp = Number(parts.t);
	const provided = parts.v1;
	if (!Number.isFinite(timestamp) || !provided) return false;

	const tolerance = input.toleranceSeconds ?? 300;
	const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
	if (Math.abs(now - timestamp) > tolerance) return false;

	const expected = signPayload(input.secret, timestamp, input.body);
	if (expected.length !== provided.length) return false;

	// constant time comparison, the lengths are already equal
	let difference = 0;
	for (let index = 0; index < expected.length; index += 1) {
		difference |= expected.charCodeAt(index) ^ provided.charCodeAt(index);
	}
	return difference === 0;
}

export type DeliveryOutcome =
	| { status: "delivered"; nextAttemptAt: Date | null }
	| { status: "pending"; nextAttemptAt: Date }
	| { status: "failed"; nextAttemptAt: Date | null };

/**
 * What to do after one delivery attempt. Pure, so the schedule is testable
 * without waiting six hours or standing up a database.
 */
export function nextDelivery(input: {
	attempts: number;
	ok: boolean;
	now?: Date;
}): DeliveryOutcome {
	const now = input.now ?? new Date();

	if (input.ok) return { status: "delivered", nextAttemptAt: null };
	if (input.attempts >= MAX_ATTEMPTS) return { status: "failed", nextAttemptAt: null };

	const delay = RETRY_SCHEDULE[input.attempts - 1] ?? RETRY_SCHEDULE.at(-1) ?? 300;
	return { status: "pending", nextAttemptAt: new Date(now.getTime() + delay * 1000) };
}
