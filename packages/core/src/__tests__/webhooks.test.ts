import { describe, expect, it } from "vitest";
import {
	MAX_ATTEMPTS,
	RETRY_SCHEDULE,
	nextDelivery,
	signPayload,
	signatureHeader,
	verifySignature,
} from "../webhooks.js";

const SECRET = "whsec_test_key";
const BODY = '{"id":"evt_1","type":"user.created","data":{"userId":"usr_1"}}';
const TIMESTAMP = 1_796_436_506;
// computed independently with openssl and Python's hmac, not by this module
const SIGNATURE = "3fda4215c31600775399900a00411fb42895d1bbb85208c78bd6fb1fb73bde80";

describe("signPayload", () => {
	it("matches a known vector", () => {
		expect(signPayload(SECRET, TIMESTAMP, BODY)).toBe(SIGNATURE);
	});

	it("changes when the body changes", () => {
		const tampered = BODY.replace("usr_1", "usr_2");
		expect(signPayload(SECRET, TIMESTAMP, tampered)).not.toBe(SIGNATURE);
	});

	it("changes when the secret changes", () => {
		expect(signPayload("whsec_other", TIMESTAMP, BODY)).not.toBe(SIGNATURE);
	});

	it("changes when the timestamp changes", () => {
		expect(signPayload(SECRET, TIMESTAMP + 1, BODY)).not.toBe(SIGNATURE);
	});
});

describe("signatureHeader", () => {
	it("carries the timestamp and the signature", () => {
		expect(signatureHeader(SECRET, TIMESTAMP, BODY)).toBe(`t=${TIMESTAMP},v1=${SIGNATURE}`);
	});
});

describe("verifySignature", () => {
	const header = `t=${TIMESTAMP},v1=${SIGNATURE}`;

	it("accepts a matching header inside the window", () => {
		expect(
			verifySignature({ secret: SECRET, header, body: BODY, nowSeconds: TIMESTAMP + 10 }),
		).toBe(true);
	});

	it("rejects a tampered body", () => {
		expect(
			verifySignature({
				secret: SECRET,
				header,
				body: BODY.replace("usr_1", "usr_2"),
				nowSeconds: TIMESTAMP + 10,
			}),
		).toBe(false);
	});

	it("rejects an old timestamp", () => {
		expect(
			verifySignature({ secret: SECRET, header, body: BODY, nowSeconds: TIMESTAMP + 301 }),
		).toBe(false);
	});

	it("rejects a malformed header", () => {
		expect(verifySignature({ secret: SECRET, header: "v1=abc", body: BODY })).toBe(false);
		expect(verifySignature({ secret: SECRET, header: "", body: BODY })).toBe(false);
	});

	it("rejects a signature of the wrong length without throwing", () => {
		expect(
			verifySignature({
				secret: SECRET,
				header: `t=${TIMESTAMP},v1=deadbeef`,
				body: BODY,
				nowSeconds: TIMESTAMP,
			}),
		).toBe(false);
	});
});

describe("nextDelivery", () => {
	const at = new Date("2026-12-05T00:00:00.000Z");

	it("stops on success", () => {
		expect(nextDelivery({ attempts: 1, ok: true, now: at })).toEqual({
			status: "delivered",
			nextAttemptAt: null,
		});
	});

	it("schedules the first retry one minute later", () => {
		const outcome = nextDelivery({ attempts: 1, ok: false, now: at });
		expect(outcome.status).toBe("pending");
		expect(outcome.nextAttemptAt?.toISOString()).toBe("2026-12-05T00:01:00.000Z");
	});

	it("walks the whole schedule", () => {
		const expected = [60, 300, 1800, 7200, 21600];
		for (let attempt = 1; attempt <= expected.length; attempt += 1) {
			const outcome = nextDelivery({ attempts: attempt, ok: false, now: at });
			expect(outcome.status).toBe("pending");
			expect((outcome.nextAttemptAt!.getTime() - at.getTime()) / 1000).toBe(expected[attempt - 1]);
		}
		expect(RETRY_SCHEDULE).toEqual(expected);
	});

	it("gives up after the last attempt", () => {
		expect(nextDelivery({ attempts: MAX_ATTEMPTS, ok: false, now: at })).toEqual({
			status: "failed",
			nextAttemptAt: null,
		});
	});

	it("never schedules a seventh attempt", () => {
		expect(nextDelivery({ attempts: MAX_ATTEMPTS + 3, ok: false, now: at }).status).toBe("failed");
	});
});
