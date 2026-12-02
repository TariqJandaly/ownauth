import { createServerFn } from "@tanstack/react-start";

/**
 * Guard for the setup route. Imports the database layer inside the handler so
 * this module stays importable from the router without pulling `pg` into the
 * browser bundle.
 */
export const readSetupState = createServerFn({ method: "GET" }).handler(
	async () => {
		const [{ ensureReady }, { needsSetup }] = await Promise.all([
			import("@/lib/bootstrap"),
			import("@/lib/setup"),
		]);
		await ensureReady();
		return { needsSetup: await needsSetup() };
	},
);
