import { getAuth } from "./auth";
import { type MigrationReport, migrate } from "./migrations";
import { state } from "./state";
import { startWebhookWorker } from "./webhooks";

type Ready = Promise<{ report: MigrationReport }>;

/**
 * One-time boot: migrate, then hand back a usable auth instance.
 * Shared through globalThis so every route chunk joins the same promise,
 * otherwise concurrent first requests each run migrations (the advisory lock
 * keeps that safe, but it is wasted work and noisy logs).
 */
export function ensureReady(): Ready {
	const shared = state();
	const existing = shared.ready as Ready | undefined;
	if (existing) return existing;

	const started = (async () => {
		const report = await migrate();
		startWebhookWorker();
		getAuth();
		return { report };
	})().catch((error) => {
		shared.ready = undefined; // allow a retry on the next request
		throw error;
	});

	shared.ready = started;
	return started;
}
