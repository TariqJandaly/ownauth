import { createServerFn } from "@tanstack/react-start";

/**
 * The permission vocabulary and role list, read from the server so the role
 * editor offers exactly what the instance will accept. Imported lazily inside
 * the handler: this module is reachable from a component, and a static import
 * of the config loader would drag server-only code into the browser bundle.
 */
export const readOrgConfig = createServerFn({ method: "GET" }).handler(
	async () => {
		const [{ getConfig }, { ensureReady }] = await Promise.all([
			import("@/lib/config"),
			import("@/lib/bootstrap"),
		]);
		await ensureReady();
		const { config } = getConfig();
		const organization = config.plugins.organization ?? {};
		return {
			preview: config.ui.preview,
			enabled: Boolean(config.plugins.organization),
			teams: Boolean(organization.teams),
			accessControl: (organization.accessControl ?? {}) as Record<
				string,
				string[]
			>,
			customRoles: Object.keys(organization.roles ?? {}),
			allowUserToCreateOrganization:
				organization.allowUserToCreateOrganization ?? true,
		};
	},
);
